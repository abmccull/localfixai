import eventsService, { EventType, AnalyticsEvent } from '../../../src/services/events.service';
import pool from '../../../src/config/database';

// Mock the database pool
jest.mock('../../../src/config/database', () => ({
  query: jest.fn(),
  connect: jest.fn(),
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
}));

describe('EventsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('trackEvent', () => {
    it('should track a provider impression event successfully', async () => {
      const mockEvent: AnalyticsEvent = {
        eventType: EventType.PROVIDER_IMPRESSION,
        providerId: 'provider-123',
        sessionId: 'session-456',
        metadata: { category: 'plumbing', zip: '84101' },
      };

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'event-123' }],
      });

      const eventId = await eventsService.trackEvent(mockEvent);

      expect(eventId).toBe('event-123');
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO analytics_events'),
        expect.arrayContaining([
          expect.any(String), // event ID
          EventType.PROVIDER_IMPRESSION,
          'provider-123',
          null,
          null,
          'session-456',
          JSON.stringify(mockEvent.metadata),
        ])
      );
    });

    it('should track a booking created event with lead ID', async () => {
      const mockEvent: AnalyticsEvent = {
        eventType: EventType.BOOKING_CREATED,
        providerId: 'provider-123',
        leadId: 'lead-789',
        sessionId: 'session-456',
      };

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'event-456' }],
      });

      const eventId = await eventsService.trackEvent(mockEvent);

      expect(eventId).toBe('event-456');
      expect(pool.query).toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      const mockEvent: AnalyticsEvent = {
        eventType: EventType.CARD_CLICK,
        providerId: 'provider-123',
        sessionId: 'session-456',
      };

      (pool.query as jest.Mock).mockRejectedValueOnce(new Error('Database error'));

      await expect(eventsService.trackEvent(mockEvent)).rejects.toThrow('Database error');
    });
  });

  describe('trackEventsBatch', () => {
    it('should track multiple events in a batch', async () => {
      const mockEvents: AnalyticsEvent[] = [
        {
          eventType: EventType.PROVIDER_IMPRESSION,
          providerId: 'provider-1',
          sessionId: 'session-1',
        },
        {
          eventType: EventType.CARD_CLICK,
          providerId: 'provider-2',
          sessionId: 'session-2',
        },
      ];

      const mockClient = {
        query: jest.fn().mockResolvedValue({}),
        release: jest.fn(),
      };

      (pool.connect as jest.Mock).mockResolvedValueOnce(mockClient);

      const eventIds = await eventsService.trackEventsBatch(mockEvents);

      expect(eventIds).toHaveLength(2);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should rollback on error', async () => {
      const mockEvents: AnalyticsEvent[] = [
        {
          eventType: EventType.PROVIDER_IMPRESSION,
          providerId: 'provider-1',
          sessionId: 'session-1',
        },
      ];

      const mockClient = {
        query: jest.fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockRejectedValueOnce(new Error('Insert failed')), // INSERT
        release: jest.fn(),
      };

      (pool.connect as jest.Mock).mockResolvedValueOnce(mockClient);

      await expect(eventsService.trackEventsBatch(mockEvents)).rejects.toThrow('Insert failed');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('should return empty array for empty input', async () => {
      const eventIds = await eventsService.trackEventsBatch([]);
      expect(eventIds).toEqual([]);
      expect(pool.connect).not.toHaveBeenCalled();
    });
  });

  describe('Helper methods', () => {
    it('should track provider impression correctly', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'event-123' }],
      });

      const eventId = await eventsService.trackProviderImpression(
        'provider-123',
        'session-456',
        { category: 'plumbing' }
      );

      expect(eventId).toBe('event-123');
    });

    it('should track card click correctly', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'event-234' }],
      });

      const eventId = await eventsService.trackCardClick(
        'provider-123',
        'session-456',
        'lead-789'
      );

      expect(eventId).toBe('event-234');
    });

    it('should track booking created correctly', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'event-345' }],
      });

      const eventId = await eventsService.trackBookingCreated(
        'provider-123',
        'lead-789',
        'session-456'
      );

      expect(eventId).toBe('event-345');
    });
  });

  describe('getEventsByType', () => {
    it('should retrieve events by type within date range', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      const mockEvents = [
        { id: 'event-1', event_type: EventType.PROVIDER_IMPRESSION },
        { id: 'event-2', event_type: EventType.PROVIDER_IMPRESSION },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: mockEvents,
      });

      const events = await eventsService.getEventsByType(
        EventType.PROVIDER_IMPRESSION,
        startDate,
        endDate
      );

      expect(events).toEqual(mockEvents);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE event_type = $1'),
        [EventType.PROVIDER_IMPRESSION, startDate, endDate]
      );
    });
  });

  describe('getProviderEvents', () => {
    it('should retrieve all events for a provider', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      const mockEvents = [
        { id: 'event-1', provider_id: providerId },
        { id: 'event-2', provider_id: providerId },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: mockEvents,
      });

      const events = await eventsService.getProviderEvents(providerId, startDate, endDate);

      expect(events).toEqual(mockEvents);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE provider_id = $1'),
        [providerId, startDate, endDate]
      );
    });
  });

  describe('getEventCountByType', () => {
    it('should return event counts grouped by type', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      const mockCounts = [
        { event_type: EventType.PROVIDER_IMPRESSION, count: '100' },
        { event_type: EventType.CARD_CLICK, count: '50' },
      ];

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: mockCounts,
      });

      const counts = await eventsService.getEventCountByType(startDate, endDate);

      expect(counts).toEqual({
        [EventType.PROVIDER_IMPRESSION]: 100,
        [EventType.CARD_CLICK]: 50,
      });
    });
  });

  describe('deleteOldEvents', () => {
    it('should delete events older than specified days', async () => {
      (pool.query as jest.Mock).mockResolvedValueOnce({
        rowCount: 150,
      });

      const deletedCount = await eventsService.deleteOldEvents(90);

      expect(deletedCount).toBe(150);
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('DELETE FROM analytics_events')
      );
    });
  });
});
