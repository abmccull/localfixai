# LocalFix.ai Analytics System

## Overview

The LocalFix.ai Analytics System provides comprehensive tracking, monitoring, and reporting capabilities for the platform. It tracks key performance indicators (KPIs), calculates metrics, and provides actionable insights to providers and platform administrators.

## Architecture

The analytics system consists of the following components:

### 1. Event Tracking Layer
- **Events Service** (`services/events.service.ts`) - Captures all platform events
- **Monitoring Middleware** (`middleware/monitoring.middleware.ts`) - Tracks API performance
- **Telemetry Service** (`services/telemetry.service.ts`) - Monitors external APIs and MCP tools

### 2. Metrics Calculation Layer
- **Metrics Service** (`services/metrics.service.ts`) - Calculates KPIs and performance metrics
- **Analytics Service** (`services/analytics.service.ts`) - Aggregates data and provides insights
- **Reporting Service** (`services/reporting.service.ts`) - Generates reports

### 3. Storage Layer
- **PostgreSQL** - Stores events, aggregated metrics, and telemetry data
- **Redis** - Caches frequently accessed analytics data (5-min TTL)

### 4. Monitoring Layer
- **CloudWatch Service** (`integrations/aws/cloudwatch.service.ts`) - AWS monitoring integration
- Custom dashboards and alarms for real-time alerting

---

## Key Features

### Provider Analytics
- **Overview Dashboard** - KPIs with period-over-period comparison
- **Impression Trends** - Track visibility over time
- **Conversion Funnel** - Analyze booking pipeline
- **Revenue Analytics** - Monitor earnings and performance
- **SLA Compliance** - Track response times

### System Analytics (Admin)
- **Platform Metrics** - Aggregate performance across all providers
- **System Health** - Real-time monitoring
- **API Performance** - Track endpoint latencies
- **External API Usage** - Monitor third-party integrations

### Reporting
- **Automated Reports** - Daily, weekly, monthly
- **Custom Exports** - JSON and CSV formats
- **Multi-granularity** - Day, week, month views

---

## Key Performance Indicators (KPIs)

### Discovery Metrics
- **Precision**: ≥90% (relevant providers / total shown)
- **Recall**: ≥70% (relevant shown / all available)

### Engagement Metrics
- **Card CTR**: ≥40% (clicks / impressions)
- **Booking Success**: ≥85% (bookings / slots selected)

### Performance Metrics
- **API Latency**: <200ms average
- **Slot Render**: <500ms p95
- **Error Rate**: <1%

### SLA Metrics
- **Emergency Response**: ≤15 minutes
- **Standard Response**: ≤120 minutes

---

## Installation

### 1. Install Dependencies

```bash
cd backend
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

### 2. Run Database Migration

```bash
npm run migrate
# Or manually:
psql $DATABASE_URL -f migrations/003_analytics_schema.sql
```

### 3. Configure Environment

Add to `.env`:

```bash
# Analytics Configuration
ANALYTICS_ENABLED=true
ANALYTICS_CACHE_TTL=300

# CloudWatch (optional)
CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=LocalFix.ai
CLOUDWATCH_LOG_GROUP=/localfix/analytics

# AWS
AWS_REGION=us-east-1
```

---

## Usage

### Tracking Events

```typescript
import eventsService, { EventType } from './services/events.service';

// Track provider impression
await eventsService.trackProviderImpression(
  providerId,
  sessionId,
  { category: 'plumbing', zip: '84101' }
);

// Track card click
await eventsService.trackCardClick(
  providerId,
  sessionId,
  leadId
);

// Track booking
await eventsService.trackBookingCreated(
  providerId,
  leadId,
  sessionId
);
```

### Calculating Metrics

```typescript
import metricsService from './services/metrics.service';

// Calculate CTR
const ctr = await metricsService.calculateCTR(
  providerId,
  startDate,
  endDate
);
console.log(`CTR: ${ctr.ctr}%`); // e.g., "CTR: 43.5%"

// Calculate booking success rate
const bookingSuccess = await metricsService.calculateBookingSuccessRate(
  providerId,
  startDate,
  endDate
);
console.log(`Success Rate: ${bookingSuccess.successRate}%`);

// Calculate discovery metrics
const discovery = await metricsService.calculateDiscoveryMetrics(
  sessionId,
  category,
  zip
);
console.log(`Precision: ${discovery.precision}%, Recall: ${discovery.recall}%`);
```

### Generating Reports

```typescript
import reportingService, { ReportFormat } from './services/reporting.service';

// Generate provider performance report (JSON)
const report = await reportingService.generateProviderPerformanceReport(
  providerId,
  startDate,
  endDate,
  ReportFormat.JSON
);

// Generate CSV export
const csvReport = await reportingService.generateProviderPerformanceReport(
  providerId,
  startDate,
  endDate,
  ReportFormat.CSV
);
```

### Publishing CloudWatch Metrics

```typescript
import cloudwatch from './integrations/aws/cloudwatch.service';

// Publish API latency
await cloudwatch.publishAPILatency('/api/v1/slots', 180);

// Publish CTR
await cloudwatch.publishCTR(42.5, providerId);

// Publish booking success rate
await cloudwatch.publishBookingSuccessRate(87.3, providerId);

// Publish discovery metrics
await cloudwatch.publishDiscoveryPrecision(92.5, 'plumbing');
await cloudwatch.publishDiscoveryRecall(75.0, 'plumbing');
```

---

## API Endpoints

### Provider Analytics

```bash
# Get provider overview
GET /api/v1/analytics/provider/:providerId/overview
  ?startDate=2025-01-01&endDate=2025-01-31

# Get impression trends
GET /api/v1/analytics/provider/:providerId/impressions
  ?startDate=2025-01-01&endDate=2025-01-31&granularity=day

# Get conversion funnel
GET /api/v1/analytics/provider/:providerId/conversions
  ?startDate=2025-01-01&endDate=2025-01-31

# Get revenue analytics
GET /api/v1/analytics/provider/:providerId/revenue
  ?startDate=2025-01-01&endDate=2025-01-31&granularity=week

# Get SLA performance
GET /api/v1/analytics/provider/:providerId/performance
  ?startDate=2025-01-01&endDate=2025-01-31
```

### System Analytics (Admin)

```bash
# Get system health
GET /api/v1/analytics/system/health

# Get platform metrics
GET /api/v1/analytics/system/metrics
  ?startDate=2025-01-01&endDate=2025-01-31
```

### Reporting

```bash
# Generate provider report
GET /api/v1/analytics/reports/provider/:providerId
  ?startDate=2025-01-01&endDate=2025-01-31&format=json

# Generate territory report
GET /api/v1/analytics/reports/territory/:territoryId
  ?startDate=2025-01-01&endDate=2025-01-31&format=csv
```

See [ANALYTICS_API.md](./ANALYTICS_API.md) for complete API documentation.

---

## Database Schema

### Core Tables

#### analytics_events
Captures all platform events with flexible metadata.

```sql
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY,
  event_type TEXT NOT NULL,
  provider_id UUID,
  lead_id UUID,
  user_id UUID,
  session_id TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### provider_metrics
Pre-aggregated daily metrics per provider.

```sql
CREATE TABLE provider_metrics (
  id UUID PRIMARY KEY,
  provider_id UUID NOT NULL,
  date DATE NOT NULL,
  impressions INT DEFAULT 0,
  clicks INT DEFAULT 0,
  bookings INT DEFAULT 0,
  completed INT DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0,
  avg_response_time_mins INT,
  UNIQUE(provider_id, date)
);
```

See [migrations/003_analytics_schema.sql](../migrations/003_analytics_schema.sql) for complete schema.

---

## Testing

### Run Unit Tests

```bash
npm run test:unit
```

### Run Integration Tests

```bash
npm run test:integration
```

### Run Specific Test Suite

```bash
# Events service tests
npm test -- tests/unit/services/events.service.test.ts

# Metrics service tests
npm test -- tests/unit/services/metrics.service.test.ts

# Integration tests
npm test -- tests/integration/analytics.integration.test.ts
```

---

## Monitoring & Alerting

### CloudWatch Integration

The system integrates with AWS CloudWatch for real-time monitoring:

1. **Custom Metrics** - Automatic publishing of KPIs
2. **Dashboards** - Pre-configured visualization
3. **Alarms** - Threshold-based alerting

See [CLOUDWATCH_SETUP.md](./CLOUDWATCH_SETUP.md) for setup instructions.

### Critical Alarms

- **API Latency > 200ms** - Critical
- **Slot Render > 500ms** - Critical
- **Booking Success < 85%** - Warning
- **Error Rate > 1%** - Critical

---

## Performance Optimization

### Caching Strategy

- **Redis Cache**: 5-minute TTL for frequently accessed metrics
- **Cache Keys**: `analytics:provider:{id}:{metric}:{dates}`
- **Cache Invalidation**: Automatic on new data, manual via API

### Database Optimization

- **Indexes**: All query columns are indexed
- **Partitioning**: Consider partitioning analytics_events by created_at
- **Aggregation**: Daily cron job pre-aggregates metrics

### Query Optimization

```typescript
// Good - Uses cached result
const overview = await analyticsService.getProviderOverview(
  providerId,
  startDate,
  endDate
);

// Good - Batch events
await eventsService.trackEventsBatch(events);

// Avoid - Multiple individual queries
for (const event of events) {
  await eventsService.trackEvent(event); // Slow!
}
```

---

## Data Retention

| Data Type | Retention Period | Rationale |
|-----------|-----------------|-----------|
| Analytics Events | 90 days | GDPR compliance, operational needs |
| Provider Metrics | Indefinite | Business intelligence |
| API Metrics | 30 days | Performance monitoring |
| Telemetry Data | 30 days | Debugging, optimization |

### Cleanup Cron Job

```typescript
import eventsService from './services/events.service';
import telemetryService from './services/telemetry.service';

// Run daily at 2 AM
cron.schedule('0 2 * * *', async () => {
  await eventsService.deleteOldEvents(90);
  await telemetryService.deleteOldTelemetryData(30);
});
```

---

## Troubleshooting

### Events Not Being Tracked

1. Check database connection
2. Verify table exists: `\dt analytics_events` in psql
3. Check application logs for errors
4. Ensure event types are valid

### Metrics Calculation Errors

1. Verify event data exists for date range
2. Check for null/undefined values in calculations
3. Ensure provider exists in database
4. Review query performance

### Cache Issues

1. Check Redis connection
2. Verify cache TTL setting
3. Manually clear cache if stale: `POST /api/v1/analytics/cache/clear/:providerId`

### CloudWatch Not Receiving Metrics

1. Verify `CLOUDWATCH_ENABLED=true`
2. Check AWS credentials
3. Ensure IAM permissions for CloudWatch
4. Review application logs for CloudWatch errors

---

## Contributing

### Adding New Metrics

1. **Define Event Type** in `services/events.service.ts`
2. **Add Calculation** in `services/metrics.service.ts`
3. **Create API Endpoint** in `controllers/analytics.controller.ts`
4. **Add Tests** in `tests/unit/services/`
5. **Update Documentation** in `docs/ANALYTICS_API.md`

### Code Style

- Use TypeScript strict mode
- Follow existing naming conventions
- Add JSDoc comments for public methods
- Write comprehensive tests (>80% coverage)

---

## License

MIT License - See LICENSE file for details

---

## Support

- **Documentation**: [docs.localfix.ai](https://docs.localfix.ai)
- **Issues**: [GitHub Issues](https://github.com/localfix/backend/issues)
- **Email**: dev@localfix.ai
