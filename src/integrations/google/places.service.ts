import { Client } from '@google/maps';
import config from '../../config';
import logger from '../../utils/logger';
import { GoogleData } from '../../types';
import { withRetry, CircuitBreaker } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';

interface PlaceSearchParams {
  query: string;
  location?: {
    lat: number;
    lng: number;
  };
  radius?: number;
  type?: string;
}

interface PlaceDetails {
  place_id: string;
  name: string;
  rating: number;
  user_ratings_total: number;
  reviews?: Array<{
    author_name: string;
    rating: number;
    text: string;
    time: number;
  }>;
  formatted_address: string;
  formatted_phone_number?: string;
  opening_hours?: {
    open_now: boolean;
    periods: Array<any>;
    weekday_text: string[];
  };
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
}

export class GooglePlacesService {
  private client: Client;
  private circuitBreaker: CircuitBreaker;
  private requestCount = 0;
  private requestWindow = Date.now();
  private readonly MAX_REQUESTS_PER_MINUTE = 60;

  constructor() {
    if (!config.google.places.apiKey) {
      throw new Error('Google Places API key is not configured');
    }

    this.client = new Client({});
    this.circuitBreaker = new CircuitBreaker(5, 60000, 30000);

    logger.info('Google Places Service initialized');
  }

  async searchProviders(params: PlaceSearchParams): Promise<PlaceDetails[]> {
    this.checkRateLimit();

    const logContext = {
      service: 'GooglePlaces',
      method: 'searchProviders',
      query: params.query
    };

    logger.info({ ...logContext, msg: 'Searching for providers' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const response = await this.client.placesNearby({
            params: {
              location: params.location || { lat: 40.7608, lng: -111.8910 },
              radius: params.radius || 25000,
              type: params.type || 'general_contractor',
              keyword: params.query,
              key: config.google.places.apiKey,
            },
          });

          if (response.data.status !== 'OK' && response.data.status !== 'ZERO_RESULTS') {
            throw new ExternalServiceError(
              'GooglePlaces',
              `Search failed with status: ${response.data.status}`
            );
          }

          const results = response.data.results || [];
          logger.info({
            ...logContext,
            msg: 'Search completed',
            resultCount: results.length
          });

          return results.map(place => this.mapPlaceResult(place));
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
          onRetry: (error, attempt) => {
            logger.warn({
              ...logContext,
              msg: 'Retrying search',
              attempt,
              error: error.message
            });
          }
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async getPlaceDetails(placeId: string): Promise<PlaceDetails> {
    this.checkRateLimit();

    if (!placeId) {
      throw new ValidationError('Place ID is required');
    }

    const logContext = {
      service: 'GooglePlaces',
      method: 'getPlaceDetails',
      placeId
    };

    logger.info({ ...logContext, msg: 'Fetching place details' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const response = await this.client.placeDetails({
            params: {
              place_id: placeId,
              fields: [
                'place_id',
                'name',
                'rating',
                'user_ratings_total',
                'reviews',
                'formatted_address',
                'formatted_phone_number',
                'opening_hours',
                'geometry'
              ],
              key: config.google.places.apiKey,
            },
          });

          if (response.data.status !== 'OK') {
            throw new ExternalServiceError(
              'GooglePlaces',
              `Failed to fetch place details: ${response.data.status}`
            );
          }

          const place = response.data.result;
          if (!place) {
            throw new ExternalServiceError('GooglePlaces', 'Place details response was empty');
          }
          logger.info({
            ...logContext,
            msg: 'Place details fetched',
            rating: place.rating,
            reviewCount: place.user_ratings_total
          });

          return this.mapPlaceResult(place);
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async checkCompliance(googleData: Partial<GoogleData>): Promise<{
    compliant: boolean;
    reasons: string[];
  }> {
    const reasons: string[] = [];
    const minRating = config.app.minGoogleRating;
    const minReviews = config.app.minReviewCount;

    const rating = googleData.rating || 0;
    const reviewCount = googleData.review_count || 0;

    if (rating < minRating) {
      reasons.push(`Rating ${rating} is below minimum ${minRating}`);
    }

    if (reviewCount < minReviews) {
      reasons.push(`Review count ${reviewCount} is below minimum ${minReviews}`);
    }

    return {
      compliant: reasons.length === 0,
      reasons,
    };
  }

  extractReviewSnippets(reviews: any[], count: number = 3): string[] {
    if (!reviews || reviews.length === 0) {
      return [];
    }

    return reviews
      .sort((a, b) => b.rating - a.rating)
      .slice(0, count)
      .map(review => {
        const text = review.text || '';
        return text.length > 150 ? text.substring(0, 147) + '...' : text;
      });
  }

  async syncProviderData(placeId: string): Promise<GoogleData> {
    const details = await this.getPlaceDetails(placeId);

    const googleData: GoogleData = {
      place_id: details.place_id,
      rating: details.rating,
      review_count: details.user_ratings_total,
      last_sync: new Date(),
      snippets: this.extractReviewSnippets(details.reviews || []),
      address: details.formatted_address,
      phone: details.formatted_phone_number || '',
    };

    logger.info({
      service: 'GooglePlaces',
      method: 'syncProviderData',
      placeId,
      rating: googleData.rating,
      reviewCount: googleData.review_count,
    });

    return googleData;
  }

  private checkRateLimit(): void {
    const now = Date.now();
    const windowMs = 60000;

    if (now - this.requestWindow > windowMs) {
      this.requestCount = 0;
      this.requestWindow = now;
    }

    this.requestCount++;

    if (this.requestCount > this.MAX_REQUESTS_PER_MINUTE) {
      throw new ExternalServiceError(
        'GooglePlaces',
        'Rate limit exceeded (60 requests per minute)'
      );
    }
  }

  private mapPlaceResult(place: any): PlaceDetails {
    return {
      place_id: place.place_id,
      name: place.name,
      rating: place.rating || 0,
      user_ratings_total: place.user_ratings_total || 0,
      reviews: place.reviews,
      formatted_address: place.formatted_address || place.vicinity || '',
      formatted_phone_number: place.formatted_phone_number,
      opening_hours: place.opening_hours,
      geometry: {
        location: {
          lat: place.geometry?.location?.lat || 0,
          lng: place.geometry?.location?.lng || 0,
        },
      },
    };
  }

  getCircuitBreakerState(): string {
    return this.circuitBreaker.getState();
  }
}

export const googlePlacesService = new GooglePlacesService();
