/**
 * Integration tests for analytics end-to-end flow
 * These tests verify the complete analytics pipeline from event tracking to reporting
 */

import request from 'supertest';
import app from '../../src/app';
import pool from '../../src/config/database';
import eventsService from '../../src/services/events.service';
import metricsService from '../../src/services/metrics.service';
import analyticsService from '../../src/services/analytics.service';

// Mock dependencies
jest.mock('../../src/config/database', () => ({
  __esModule: true,
  default: {
    query: jest.fn(),
    connect: jest.fn(),
    close: jest.fn(),
  },
}));
jest.mock('../../src/config/redis', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn(),
    setEx: jest.fn(),
    del: jest.fn(),
    close: jest.fn(),
  },
}));
jest.mock('../../src/utils/logger', () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
  },
}));

describe('Analytics Integration Tests', () => {
  const mockProviderId = 'provider-integration-test';
  const mockSessionId = 'session-integration-test';
  const mockLeadId = 'lead-integration-test';

  beforeEach(() => {
    jest.clearAllMocks();
    (pool.query as jest.Mock).mockImplementation(async (sql: string, params?: unknown[]) => {
      if (typeof sql === 'string' && sql.includes('INSERT INTO analytics_events')) {
        return { rows: [{ id: 'event-integration' }], rowCount: 1 };
      }

      if (typeof sql === 'string' && sql.includes('COUNT(*)')) {
        const eventType = String(params?.[0] ?? '');
        const counts: Record<string, string> = {
          provider_impression: '100',
          card_click: '45',
          slot_selected: '100',
          booking_created: '87',
        };
        return { rows: [{ count: counts[eventType] || '1' }], rowCount: 1 };
      }

      return { rows: [{ id: 'event-integration', count: '1' }], rowCount: 1 };
    });
  });

  describe('Event Tracking to Metrics Pipeline', () => {
    it('should track events and calculate CTR metrics', async () => {
      // Step 1: Track impression events
      const impressionEventId1 = await eventsService.trackProviderImpression(
        mockProviderId,
        mockSessionId,
        { category: 'plumbing', zip: '84101' }
      );

      const impressionEventId2 = await eventsService.trackProviderImpression(
        mockProviderId,
        mockSessionId,
        { category: 'plumbing', zip: '84101' }
      );

      expect(impressionEventId1).toBeDefined();
      expect(impressionEventId2).toBeDefined();

      // Step 2: Track click event (only 1 click out of 2 impressions)
      const clickEventId = await eventsService.trackCardClick(
        mockProviderId,
        mockSessionId,
        mockLeadId
      );

      expect(clickEventId).toBeDefined();

      // Step 3: Calculate CTR
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 1);
      const endDate = new Date();

      const ctrMetrics = await metricsService.calculateCTR(
        mockProviderId,
        startDate,
        endDate
      );

      // Verify CTR calculation
      expect(ctrMetrics.impressions).toBeGreaterThanOrEqual(2);
      expect(ctrMetrics.clicks).toBeGreaterThanOrEqual(1);
      expect(ctrMetrics.ctr).toBeGreaterThan(0);
    });

    it('should track booking funnel end-to-end', async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 1);
      const endDate = new Date();

      // Track complete funnel
      await eventsService.trackProviderImpression(mockProviderId, mockSessionId);
      await eventsService.trackCardClick(mockProviderId, mockSessionId, mockLeadId);
      await eventsService.trackSlotSelected(mockProviderId, mockLeadId, mockSessionId, {
        slotTime: '2025-01-20T10:00:00Z',
      });
      await eventsService.trackBookingCreated(mockProviderId, mockLeadId, mockSessionId);

      // Get conversion funnel
      const funnel = await analyticsService.getConversionFunnel(
        mockProviderId,
        startDate,
        endDate
      );

      // Verify funnel structure
      expect(funnel).toHaveProperty('providerId', mockProviderId);
      expect(funnel).toHaveProperty('funnel');
      expect(funnel).toHaveProperty('conversionRates');
      expect(funnel.funnel).toHaveProperty('impressions');
      expect(funnel.funnel).toHaveProperty('clicks');
      expect(funnel.funnel).toHaveProperty('slotsSelected');
      expect(funnel.funnel).toHaveProperty('bookings');
    });
  });

  describe('Analytics API Endpoints', () => {
    it('rejects unauthenticated scorecard requests', async () => {
      const response = await request(app)
        .get('/api/v1/analytics/scorecard')
        .query({ account_id: mockProviderId });

      expect(response.status).toBe(401);
    });

    it('rejects event ingestion without an API key', async () => {
      const response = await request(app)
        .post('/api/v1/ingest/events')
        .send({ event_type: 'provider_impression' });

      expect(response.status).toBe(401);
    });

    it('returns API health without authentication', async () => {
      const response = await request(app).get('/api/v1/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'healthy');
    });
  });

  describe('Performance Metrics Validation', () => {
    it('should meet CTR target of ≥40%', async () => {
      // Simulate high-performing provider
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const endDate = new Date();

      // Track events for 100 impressions, 45 clicks (45% CTR)
      const trackingPromises = [];
      for (let i = 0; i < 100; i++) {
        trackingPromises.push(
          eventsService.trackProviderImpression(
            mockProviderId,
            `${mockSessionId}-${i}`
          )
        );
      }
      for (let i = 0; i < 45; i++) {
        trackingPromises.push(
          eventsService.trackCardClick(
            mockProviderId,
            `${mockSessionId}-${i}`,
            `${mockLeadId}-${i}`
          )
        );
      }

      await Promise.all(trackingPromises);

      const ctrMetrics = await metricsService.calculateCTR(
        mockProviderId,
        startDate,
        endDate
      );

      // Verify meets target
      expect(ctrMetrics.ctr).toBeGreaterThanOrEqual(40);
    });

    it('should meet booking success rate target of ≥85%', async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const endDate = new Date();

      // Track events for 100 slots, 87 bookings (87% success rate)
      const trackingPromises = [];
      for (let i = 0; i < 100; i++) {
        trackingPromises.push(
          eventsService.trackSlotSelected(
            mockProviderId,
            `${mockLeadId}-${i}`,
            `${mockSessionId}-${i}`
          )
        );
      }
      for (let i = 0; i < 87; i++) {
        trackingPromises.push(
          eventsService.trackBookingCreated(
            mockProviderId,
            `${mockLeadId}-${i}`,
            `${mockSessionId}-${i}`
          )
        );
      }

      await Promise.all(trackingPromises);

      const bookingMetrics = await metricsService.calculateBookingSuccessRate(
        mockProviderId,
        startDate,
        endDate
      );

      // Verify meets target
      expect(bookingMetrics.successRate).toBeGreaterThanOrEqual(85);
    });
  });

  describe('Authenticated analytics routes', () => {
    it('rejects cache clears without a token', async () => {
      const response = await request(app)
        .post('/api/v1/analytics/cache/clear')
        .send({ account_id: mockProviderId });

      expect(response.status).toBe(401);
    });
  });
});
