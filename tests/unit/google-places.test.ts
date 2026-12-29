import { GooglePlacesService } from '../../src/integrations/google/places.service';

jest.mock('@google/maps', () => ({
  Client: jest.fn().mockImplementation(() => ({
    placesNearby: jest.fn(),
    textSearch: jest.fn(),
    placeDetails: jest.fn(),
    findPlace: jest.fn(),
  })),
}));
jest.mock('../../src/config', () => ({
  __esModule: true,
  default: {
    google: {
      places: {
        apiKey: 'test-api-key',
      },
    },
    app: {
      minGoogleRating: 4.0,
      minReviewCount: 30,
    },
  },
}));

describe('GooglePlacesService', () => {
  let service: GooglePlacesService;

  beforeEach(() => {
    service = new GooglePlacesService();
  });

  describe('checkCompliance', () => {
    it('should return compliant for valid ratings and reviews', async () => {
      const googleData = {
        rating: 4.5,
        review_count: 50,
      };

      const result = await service.checkCompliance(googleData);

      expect(result.compliant).toBe(true);
      expect(result.reasons).toHaveLength(0);
    });

    it('should return non-compliant for low rating', async () => {
      const googleData = {
        rating: 3.5,
        review_count: 50,
      };

      const result = await service.checkCompliance(googleData);

      expect(result.compliant).toBe(false);
      expect(result.reasons).toContain('Rating 3.5 is below minimum 4');
    });

    it('should return non-compliant for insufficient reviews', async () => {
      const googleData = {
        rating: 4.5,
        review_count: 20,
      };

      const result = await service.checkCompliance(googleData);

      expect(result.compliant).toBe(false);
      expect(result.reasons).toContain('Review count 20 is below minimum 30');
    });

    it('should return multiple reasons when both rating and reviews are low', async () => {
      const googleData = {
        rating: 3.5,
        review_count: 20,
      };

      const result = await service.checkCompliance(googleData);

      expect(result.compliant).toBe(false);
      expect(result.reasons).toHaveLength(2);
    });
  });

  describe('extractReviewSnippets', () => {
    it('should extract and sort review snippets by rating', () => {
      const reviews = [
        { rating: 4, text: 'Good service', author_name: 'John', time: 123 },
        { rating: 5, text: 'Excellent work!', author_name: 'Jane', time: 124 },
        { rating: 3, text: 'Average', author_name: 'Bob', time: 125 },
      ];

      const snippets = service.extractReviewSnippets(reviews, 2);

      expect(snippets).toHaveLength(2);
      expect(snippets[0]).toBe('Excellent work!');
      expect(snippets[1]).toBe('Good service');
    });

    it('should truncate long reviews to 150 characters', () => {
      const longText = 'A'.repeat(200);
      const reviews = [
        { rating: 5, text: longText, author_name: 'John', time: 123 },
      ];

      const snippets = service.extractReviewSnippets(reviews, 1);

      expect(snippets[0].length).toBe(150);
      expect(snippets[0].endsWith('...')).toBe(true);
    });

    it('should return empty array for empty reviews', () => {
      const snippets = service.extractReviewSnippets([], 3);

      expect(snippets).toHaveLength(0);
    });
  });

  describe('getCircuitBreakerState', () => {
    it('should return circuit breaker state', () => {
      const state = service.getCircuitBreakerState();

      expect(state).toBeDefined();
      expect(['CLOSED', 'OPEN', 'HALF_OPEN']).toContain(state);
    });
  });
});
