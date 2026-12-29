import {
  FetchTimeslotsInput,
  FetchTimeslotsOutput,
  TimeSlot,
  ValidationError,
  NotFoundError,
} from '../../types';
import { ProviderRepository } from '../../repositories/ProviderRepository';
import { GoogleCalendarService } from '../GoogleCalendarService';
import { cache } from '../../cache/redis';
import { logger } from '../../utils/logger';
import { config } from '../../config';
import { addDays, startOfDay, endOfDay, parseISO } from 'date-fns';

export class FetchTimeslotsService {
  private providerRepo: ProviderRepository;
  private calendarService: GoogleCalendarService;

  constructor() {
    this.providerRepo = new ProviderRepository();
    this.calendarService = new GoogleCalendarService();
  }

  /**
   * MCP Tool: fetch_timeslots
   * Query Google Calendar FreeBusy API for provider availability
   * Respects buffers and existing holds
   * Returns array of available 30/60-min slots
   */
  async execute(input: FetchTimeslotsInput): Promise<FetchTimeslotsOutput> {
    const startTime = Date.now();

    try {
      // Validate input
      this.validateInput(input);

      const { providerId, startDate, days } = input;

      // Check if provider exists and is eligible
      const provider = await this.providerRepo.findById(providerId);
      if (!provider) {
        throw new NotFoundError('Provider not found', { providerId });
      }

      const eligibility = await this.providerRepo.checkEligibility(providerId);
      if (!eligibility.eligible) {
        throw new ValidationError(
          `Provider is not eligible: ${eligibility.reason}`,
          { providerId }
        );
      }

      // Check cache first
      const cached = await cache.getTimeslots(providerId, startDate);
      if (cached) {
        logger.info('Returning cached timeslots', {
          providerId,
          slotCount: cached.length,
        });

        return {
          providerId,
          providerName: provider.name,
          slots: this.convertCachedSlots(cached),
          timeZone: provider.availability.timeZone,
        };
      }

      // Get provider's availability configuration
      const availConfig = await this.providerRepo.getAvailabilityConfig(
        providerId
      );

      if (!availConfig) {
        throw new NotFoundError('Provider availability config not found', {
          providerId,
        });
      }

      // Calculate date range
      const start = startOfDay(parseISO(startDate));
      const end = endOfDay(addDays(start, days));

      // Fetch FreeBusy data from Google Calendar
      const busySlots = await this.fetchProviderBusySlots(
        provider,
        start,
        end
      );

      // Get existing slot holds from Redis
      const heldSlots = await cache.getProviderHeldSlots(providerId);

      // Merge busy slots with held slots
      const allBusySlots = [
        ...busySlots,
        ...heldSlots.map((hold) => ({
          start: hold.startTime,
          end: hold.endTime,
        })),
      ];

      // Generate available slots
      const slots = this.calendarService.generateAvailableSlots(
        start,
        end,
        allBusySlots,
        availConfig.capacity.slotLengthMins || [30, 60],
        { start: 8, end: 18 }, // Default working hours
        availConfig.capacity.buffers?.beforeMins || 15
      );

      // Apply slot render timeout constraint (<500ms target)
      const duration = Date.now() - startTime;
      if (duration > config.app.slotRenderTimeoutMs) {
        logger.warn('Slot render exceeded target latency', {
          providerId,
          durationMs: duration,
          targetMs: config.app.slotRenderTimeoutMs,
        });
      }

      // Cache the results (5 minutes TTL)
      await cache.cacheTimeslots(
        providerId,
        startDate,
        slots
          .filter((s) => s.slotId && s.startTime && s.endTime)
          .map((s) => ({
            slotId: s.slotId as string,
            providerId,
            startTime: s.startTime as string,
            endTime: s.endTime as string,
          }))
      );

      logger.info('fetch_timeslots completed successfully', {
        providerId,
        slotCount: slots.length,
        durationMs: duration,
      });

      return {
        providerId,
        providerName: provider.name,
        slots,
        timeZone: provider.availability.timeZone,
      };
    } catch (error) {
      logger.error('fetch_timeslots failed', {
        input,
        error,
      });
      throw error;
    }
  }

  /**
   * Fetch busy slots from Google Calendar
   */
  private async fetchProviderBusySlots(
    provider: any,
    start: Date,
    end: Date
  ): Promise<Array<{ start: string; end: string }>> {
    const { availability } = provider;

    if (availability.integration !== 'google_calendar') {
      logger.warn('Provider does not use Google Calendar integration', {
        providerId: provider.id,
      });
      return [];
    }

    if (!availability.resourceId) {
      logger.warn('Provider missing Google Calendar resourceId', {
        providerId: provider.id,
      });
      return [];
    }

    try {
      // Note: In production, you'd need to store and retrieve OAuth tokens
      // For now, we'll use a placeholder
      const tokens = {}; // TODO: Retrieve from secure storage

      const busySlots = await this.calendarService.getFreeBusy(
        availability.resourceId,
        start.toISOString(),
        end.toISOString(),
        tokens
      );

      return busySlots;
    } catch (error) {
      logger.error('Error fetching FreeBusy from Google Calendar', {
        providerId: provider.id,
        error,
      });
      // Return empty array to gracefully handle calendar API errors
      return [];
    }
  }

  /**
   * Convert cached slots to TimeSlot format
   */
  private convertCachedSlots(cached: any[]): TimeSlot[] {
    return cached.map((slot) => ({
      slotId: slot.slotId,
      startTime: slot.startTime,
      endTime: slot.endTime,
      durationMins: this.calculateDuration(slot.startTime, slot.endTime),
      available: !slot.holdExpiry || new Date(slot.holdExpiry) < new Date(),
    }));
  }

  /**
   * Calculate duration in minutes between two ISO timestamps
   */
  private calculateDuration(start: string, end: string): number {
    const startDate = parseISO(start);
    const endDate = parseISO(end);
    return Math.floor((endDate.getTime() - startDate.getTime()) / 60000);
  }

  /**
   * Validate input parameters
   */
  private validateInput(input: FetchTimeslotsInput): void {
    if (!input.providerId || input.providerId.trim() === '') {
      throw new ValidationError('Provider ID is required');
    }

    if (!input.startDate || input.startDate.trim() === '') {
      throw new ValidationError('Start date is required');
    }

    // Validate ISO date format
    try {
      const date = parseISO(input.startDate);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date');
      }

      // Date must be in the future
      if (date < startOfDay(new Date())) {
        throw new ValidationError('Start date must be in the future');
      }
    } catch (error) {
      throw new ValidationError(
        'Invalid start date format. Must be ISO date (YYYY-MM-DD)'
      );
    }

    // Validate days range (7-14)
    if (input.days < 7 || input.days > 14) {
      throw new ValidationError('Days must be between 7 and 14');
    }

    // Validate visit type
    if (input.visitType !== 'OnSite' && input.visitType !== 'Virtual') {
      throw new ValidationError(
        'Visit type must be either "OnSite" or "Virtual"'
      );
    }

    // Validate ZIP code
    const zipPattern = /^\d{5}$/;
    if (!zipPattern.test(input.zip)) {
      throw new ValidationError('Invalid ZIP code format. Must be 5 digits.');
    }
  }
}
