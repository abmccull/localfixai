# Analytics System - Quick Start Guide

## 5-Minute Setup

### 1. Install Dependencies (30 seconds)
```bash
cd backend
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

### 2. Run Migration (30 seconds)
```bash
npm run migrate
# Or: psql $DATABASE_URL -f migrations/003_analytics_schema.sql
```

### 3. Configure Environment (1 minute)
Add to `.env`:
```bash
ANALYTICS_ENABLED=true
CLOUDWATCH_ENABLED=false  # Set to true for production
```

### 4. Start Application (10 seconds)
```bash
npm run dev
```

### 5. Verify (30 seconds)
```bash
curl http://localhost:3000/api/v1/analytics/system/health
```

✅ **You're ready!**

---

## Common Tasks

### Track an Event
```typescript
import eventsService from './services/events.service';

// Track provider impression
await eventsService.trackProviderImpression(providerId, sessionId);

// Track booking
await eventsService.trackBookingCreated(providerId, leadId, sessionId);
```

### Calculate Metrics
```typescript
import metricsService from './services/metrics.service';

// Get CTR
const ctr = await metricsService.calculateCTR(
  providerId,
  new Date('2025-01-01'),
  new Date('2025-01-31')
);
console.log(`CTR: ${ctr.ctr}%`);
```

### Get Provider Analytics
```bash
# Via API
curl "http://localhost:3000/api/v1/analytics/provider/{id}/overview?startDate=2025-01-01&endDate=2025-01-31"
```

### Generate Report
```bash
# JSON format
curl "http://localhost:3000/api/v1/analytics/reports/provider/{id}?startDate=2025-01-01&endDate=2025-01-31&format=json"

# CSV format
curl "http://localhost:3000/api/v1/analytics/reports/provider/{id}?startDate=2025-01-01&endDate=2025-01-31&format=csv" > report.csv
```

---

## Key Metrics Cheat Sheet

| Metric | Formula | Target |
|--------|---------|--------|
| CTR | (clicks / impressions) × 100 | ≥40% |
| Booking Success | (bookings / slots) × 100 | ≥85% |
| Precision | (relevant / retrieved) × 100 | ≥90% |
| Recall | (relevant / available) × 100 | ≥70% |

---

## API Endpoints

```
Provider Analytics:
  GET /api/v1/analytics/provider/:id/overview
  GET /api/v1/analytics/provider/:id/impressions
  GET /api/v1/analytics/provider/:id/conversions
  GET /api/v1/analytics/provider/:id/revenue
  GET /api/v1/analytics/provider/:id/performance

System (Admin):
  GET /api/v1/analytics/system/health
  GET /api/v1/analytics/system/metrics

Reports:
  GET /api/v1/analytics/reports/provider/:id
  GET /api/v1/analytics/reports/territory/:id
```

---

## Troubleshooting

### Events not tracking?
1. Check database: `SELECT COUNT(*) FROM analytics_events;`
2. Check logs: `grep -i analytics logs/app.log`
3. Verify env: `echo $ANALYTICS_ENABLED`

### Metrics calculation errors?
1. Verify date range has data
2. Check provider exists in database
3. Run tests: `npm test`

### CloudWatch not working?
1. Check env: `echo $CLOUDWATCH_ENABLED`
2. Verify AWS credentials: `aws sts get-caller-identity`
3. Check IAM permissions

---

## Full Documentation

- **Complete Guide**: [ANALYTICS_README.md](./ANALYTICS_README.md)
- **API Reference**: [ANALYTICS_API.md](./ANALYTICS_API.md)
- **Installation**: [../ANALYTICS_INSTALLATION.md](../ANALYTICS_INSTALLATION.md)
- **CloudWatch**: [CLOUDWATCH_SETUP.md](./CLOUDWATCH_SETUP.md)

---

## Support
- Email: dev@localfix.ai
- Docs: https://docs.localfix.ai
