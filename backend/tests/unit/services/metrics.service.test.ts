import metricsService from '../../../src/services/metrics.service';
import pool from '../../../src/config/database';
import eventsService, { EventType } from '../../../src/services/events.service';

// Mock dependencies
jest.mock('../../../src/config/database', () => ({
  query: jest.fn(),
}));

jest.mock('../../../src/services/events.service');
jest.mock('../../../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
}));

describe('MetricsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateCTR', () => {
    it('should calculate CTR correctly with impressions and clicks', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '100' }] }) // impressions
        .mockResolvedValueOnce({ rows: [{ count: '40' }] }); // clicks

      const ctr = await metricsService.calculateCTR(providerId, startDate, endDate);

      expect(ctr.impressions).toBe(100);
      expect(ctr.clicks).toBe(40);
      expect(ctr.ctr).toBe(40); // 40/100 * 100 = 40%
    });

    it('should return 0% CTR when impressions are 0', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '0' }] }) // impressions
        .mockResolvedValueOnce({ rows: [{ count: '0' }] }); // clicks

      const ctr = await metricsService.calculateCTR(providerId, startDate, endDate);

      expect(ctr.impressions).toBe(0);
      expect(ctr.clicks).toBe(0);
      expect(ctr.ctr).toBe(0);
    });

    it('should handle high precision CTR calculations', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '137' }] }) // impressions
        .mockResolvedValueOnce({ rows: [{ count: '57' }] }); // clicks

      const ctr = await metricsService.calculateCTR(providerId, startDate, endDate);

      expect(ctr.ctr).toBe(41.61); // 57/137 * 100 ≈ 41.61%
    });
  });

  describe('calculateBookingSuccessRate', () => {
    it('should calculate booking success rate correctly', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '50' }] }) // slots selected
        .mockResolvedValueOnce({ rows: [{ count: '45' }] }); // bookings created

      const successRate = await metricsService.calculateBookingSuccessRate(
        providerId,
        startDate,
        endDate
      );

      expect(successRate.slotsSelected).toBe(50);
      expect(successRate.bookingsCreated).toBe(45);
      expect(successRate.successRate).toBe(90); // 45/50 * 100 = 90%
    });

    it('should meet target booking success rate of 85%', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '100' }] }) // slots
        .mockResolvedValueOnce({ rows: [{ count: '87' }] }); // bookings

      const successRate = await metricsService.calculateBookingSuccessRate(
        providerId,
        startDate,
        endDate
      );

      expect(successRate.successRate).toBe(87);
      expect(successRate.successRate).toBeGreaterThanOrEqual(85); // Meets target
    });

    it('should return 0% when no slots selected', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock)
        .mockResolvedValueOnce({ rows: [{ count: '0' }] })
        .mockResolvedValueOnce({ rows: [{ count: '0' }] });

      const successRate = await metricsService.calculateBookingSuccessRate(
        providerId,
        startDate,
        endDate
      );

      expect(successRate.successRate).toBe(0);
    });
  });

  describe('calculateDiscoveryMetrics', () => {
    it('should calculate precision and recall correctly', async () => {
      const sessionId = 'session-123';
      const category = 'plumbing';
      const zip = '84101';

      // Mock impression events (2 providers shown)
      (eventsService.getEventsByType as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'event-1', session_id: sessionId },
          { id: 'event-2', session_id: sessionId },
        ])
        // Mock click events (1 provider clicked - relevant)
        .mockResolvedValueOnce([
          { id: 'event-3', session_id: sessionId },
        ]);

      // Mock total available providers in territory (5 providers)
      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ total: '5' }],
      });

      const metrics = await metricsService.calculateDiscoveryMetrics(
        sessionId,
        category,
        zip
      );

      expect(metrics.totalRetrieved).toBe(2);
      expect(metrics.totalRelevant).toBe(1);
      expect(metrics.totalAvailable).toBe(5);
      expect(metrics.precision).toBe(50); // 1/2 * 100 = 50%
      expect(metrics.recall).toBe(20); // 1/5 * 100 = 20%
    });

    it('should achieve target precision of ≥90%', async () => {
      const sessionId = 'session-456';
      const category = 'electrical';
      const zip = '84102';

      (eventsService.getEventsByType as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'event-1', session_id: sessionId },
          { id: 'event-2', session_id: sessionId },
        ])
        .mockResolvedValueOnce([
          { id: 'event-3', session_id: sessionId },
          { id: 'event-4', session_id: sessionId },
        ]);

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ total: '10' }],
      });

      const metrics = await metricsService.calculateDiscoveryMetrics(
        sessionId,
        category,
        zip
      );

      expect(metrics.precision).toBe(100); // 2/2 * 100 = 100%
      expect(metrics.precision).toBeGreaterThanOrEqual(90); // Meets target
    });

    it('should achieve target recall of ≥70%', async () => {
      const sessionId = 'session-789';
      const category = 'hvac';
      const zip = '84103';

      (eventsService.getEventsByType as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'event-1', session_id: sessionId },
          { id: 'event-2', session_id: sessionId },
        ])
        .mockResolvedValueOnce([
          { id: 'event-3', session_id: sessionId },
          { id: 'event-4', session_id: sessionId },
        ]);

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ total: '2' }], // Only 2 available, retrieved and clicked both
      });

      const metrics = await metricsService.calculateDiscoveryMetrics(
        sessionId,
        category,
        zip
      );

      expect(metrics.recall).toBe(100); // 2/2 * 100 = 100%
      expect(metrics.recall).toBeGreaterThanOrEqual(70); // Meets target
    });
  });

  describe('calculateRevenueMetrics', () => {
    it('should calculate revenue metrics correctly', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ total_revenue: '5000.00', total_leads: '50' }],
      });

      const revenue = await metricsService.calculateRevenueMetrics(
        providerId,
        startDate,
        endDate
      );

      expect(revenue.totalRevenue).toBe(5000);
      expect(revenue.totalLeads).toBe(50);
      expect(revenue.paidLeads).toBe(50);
      expect(revenue.averagePerLead).toBe(100); // 5000/50 = 100
    });

    it('should handle zero revenue correctly', async () => {
      const providerId = 'provider-123';
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ total_revenue: '0', total_leads: '0' }],
      });

      const revenue = await metricsService.calculateRevenueMetrics(
        providerId,
        startDate,
        endDate
      );

      expect(revenue.totalRevenue).toBe(0);
      expect(revenue.averagePerLead).toBe(0);
    });
  });

  describe('getPlatformMetrics', () => {
    it('should calculate platform-wide metrics', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-31');

      (pool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{
          total_impressions: '10000',
          total_clicks: '4200',
          total_bookings: '3500',
          total_completed: '3000',
          total_revenue: '350000.00',
          avg_response_time: '45',
          active_providers: '50',
        }],
      });

      const metrics = await metricsService.getPlatformMetrics(startDate, endDate);

      expect(metrics.totalImpressions).toBe(10000);
      expect(metrics.totalClicks).toBe(4200);
      expect(metrics.platformCTR).toBe(42); // 4200/10000 * 100 = 42%
      expect(metrics.platformCTR).toBeGreaterThanOrEqual(40); // Meets target CTR ≥40%
      expect(metrics.bookingSuccessRate).toBe(83.33); // 3500/4200 * 100 ≈ 83.33%
      expect(metrics.activeProviders).toBe(50);
    });
  });

  describe('aggregateDailyProviderMetrics', () => {
    it('should aggregate and store daily metrics', async () => {
      const providerId = 'provider-123';
      const date = new Date('2025-01-15');

      // Mock calculateProviderPerformance
      const mockPerformance = {
        impressions: 100,
        clicks: 45,
        bookings: 40,
        completed: 35,
        cancelled: 2,
        revenue: 4000,
        avgResponseTimeMin: 30,
        emergencyResponseTimeMin: 12,
        standardResponseTimeMin: 90,
        disputeCount: 0,
        ctr: 45,
        conversionRate: 88.89,
      };

      // Mock the service methods
      jest.spyOn(metricsService, 'calculateProviderPerformance')
        .mockResolvedValueOnce(mockPerformance);

      (pool.query as jest.Mock).mockResolvedValueOnce({});

      await metricsService.aggregateDailyProviderMetrics(providerId, date);

      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO provider_metrics'),
        expect.arrayContaining([
          providerId,
          expect.any(Date),
          100, // impressions
          45,  // clicks
          40,  // bookings
          35,  // completed
          2,   // cancelled
          4000, // revenue
          30,  // avg_response_time_mins
          12,  // emergency_response_time_mins
          90,  // standard_response_time_mins
          0,   // dispute_count
        ])
      );
    });
  });
});
