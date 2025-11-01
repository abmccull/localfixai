# Analytics Warehouse API - New Dashboard Endpoints

## Overview

This document describes the 5 new analytics REST API endpoints built for the LocalFix.ai dashboard. These endpoints query the analytics data warehouse (dimensional model) with materialized views for optimal performance.

**Implementation Files:**
- Service: `/src/services/analyticsService.ts` (677 lines)
- Controller: `/src/controllers/analyticsController.ts` (314 lines)
- Routes: `/src/routes/analytics.ts` (225 lines)

**Key Features:**
- Account-level RBAC enforcement
- Redis caching (60-120 second TTL)
- Rate limiting (30 req/min per user)
- Query materialized views for performance
- Comprehensive error handling

---

## Authentication & Security

All endpoints require:
- **JWT Token**: `Authorization: Bearer <token>` header
- **Account Access**: Users can only query their own `account_id`
- **Rate Limiting**: 30 requests per minute

---

## Endpoints

### 1. GET /api/v1/analytics/scorecard

**Purpose**: Returns 6 key metrics for the dashboard scorecard

**Query Parameters:**
```
account_id (required)  - UUID of provider account
from_date (optional)   - Start date (YYYY-MM-DD)
to_date (optional)     - End date (YYYY-MM-DD)
```

**Request:**
```bash
curl "http://localhost:3000/api/v1/analytics/scorecard?account_id=550e8400-e29b-41d4-a716-446655440000&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "booked_job_revenue": 45000.00,
    "cpbj": 125.50,
    "lead_to_booked_pct": 18.75,
    "speed_to_lead_p50": 4.2,
    "contact_rate": 82.50,
    "win_rate": 65.30
  }
}
```

**Metrics:**
- `booked_job_revenue` - Total revenue from won jobs (sum of f_jobs_daily.total_revenue)
- `cpbj` - Cost Per Booked Job (attributed_cost / appointments_booked)
- `lead_to_booked_pct` - Lead → Appointment conversion rate
- `speed_to_lead_p50` - Median response time in minutes
- `contact_rate` - Qualified leads → Contacted rate
- `win_rate` - Appointments → Won jobs rate

**Database Tables Used:**
- `dim_account`, `dim_date`
- `f_leads_daily`, `f_contact_daily`, `f_appointments_daily`, `f_jobs_daily`, `f_attribution`

**Cache TTL:** 90 seconds

---

### 2. GET /api/v1/analytics/funnel

**Purpose**: Returns funnel metrics with conversion rates between stages

**Query Parameters:**
```
account_id (required)  - UUID of provider account
from_date (optional)   - Start date (YYYY-MM-DD)
to_date (optional)     - End date (YYYY-MM-DD)
group_by (optional)    - Grouping: "day", "geo", or "service"
```

**Request (Aggregated):**
```bash
curl "http://localhost:3000/api/v1/analytics/funnel?account_id=550e8400-e29b-41d4-a716-446655440000&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response (Aggregated):**
```json
{
  "status": "success",
  "data": {
    "qualified_leads": 500,
    "contacted_leads": 412,
    "booked_count": 95,
    "won_jobs": 62,
    "qualified_to_contacted_rate": 82.40,
    "contacted_to_booked_rate": 23.06,
    "booked_to_won_rate": 65.26,
    "overall_conversion_rate": 12.40
  }
}
```

**Request (Grouped by Day):**
```bash
curl "http://localhost:3000/api/v1/analytics/funnel?account_id=550e8400-e29b-41d4-a716-446655440000&group_by=day&from_date=2025-10-01&to_date=2025-10-07" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response (Grouped):**
```json
{
  "status": "success",
  "data": [
    {
      "date_actual": "2025-10-01",
      "qualified_leads": 18,
      "contacted_leads": 15,
      "booked_count": 3,
      "won_jobs": 2,
      "qualified_to_contacted_rate": 83.33,
      "contacted_to_booked_rate": 20.00,
      "booked_to_won_rate": 66.67,
      "overall_conversion_rate": 11.11
    }
  ]
}
```

**Database Tables Used:**
- `mv_funnel_by_day_account` (materialized view)
- `dim_geo` (when `group_by=geo`)
- `dim_service` (when `group_by=service`)

**Cache TTL:** 90 seconds

---

### 3. GET /api/v1/analytics/sources

**Purpose**: Returns metrics by marketing channel/campaign with trend analysis

**Query Parameters:**
```
account_id (required)  - UUID of provider account
from_date (optional)   - Start date (YYYY-MM-DD)
to_date (optional)     - End date (YYYY-MM-DD)
```

**Request:**
```bash
curl "http://localhost:3000/api/v1/analytics/sources?account_id=550e8400-e29b-41d4-a716-446655440000&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "status": "success",
  "data": [
    {
      "channel": "google_ads",
      "campaign": "plumbing_emergency",
      "cpql": 45.50,
      "cpbj": 195.00,
      "revenue": 12500.00,
      "jobs_won": 28,
      "trend": 15.2
    },
    {
      "channel": "organic",
      "campaign": null,
      "cpql": 0.00,
      "cpbj": 0.00,
      "revenue": 8200.00,
      "jobs_won": 19,
      "trend": -5.3
    }
  ],
  "pagination": {
    "total": 2,
    "limit": 50
  }
}
```

**Metrics:**
- `cpql` - Cost Per Qualified Lead
- `cpbj` - Cost Per Booked Job
- `trend` - Revenue trend % (vs previous 30 days)

**Database Tables Used:**
- `mv_unit_economics_by_source` (materialized view)

**Cache TTL:** 90 seconds
**Limit:** Top 50 sources by revenue

---

### 4. GET /api/v1/analytics/exceptions

**Purpose**: Returns actionable items requiring immediate attention

**Query Parameters:**
```
account_id (required)  - UUID of provider account
```

**Request:**
```bash
curl "http://localhost:3000/api/v1/analytics/exceptions?account_id=550e8400-e29b-41d4-a716-446655440000" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "status": "success",
  "data": [
    {
      "type": "slow_response",
      "severity": "critical",
      "message": "12 leads waiting over 15 minutes for contact",
      "count": 12,
      "metadata": {
        "threshold_minutes": 15
      }
    },
    {
      "type": "win_rate_drop",
      "severity": "high",
      "message": "Win rate dropped by 15.3% compared to previous week",
      "count": 1,
      "metadata": {
        "current_win_rate": 52.4,
        "previous_win_rate": 67.7,
        "change_pct": -15.3
      }
    },
    {
      "type": "high_spam",
      "severity": "medium",
      "message": "25.5% spam rate in last 7 days",
      "count": 45,
      "metadata": {
        "spam_count": 45,
        "total_count": 176,
        "spam_rate": 25.5
      }
    }
  ],
  "meta": {
    "count": 3,
    "critical_count": 1,
    "high_count": 1,
    "medium_count": 1
  }
}
```

**Exception Types:**

| Type | Severity | Trigger | Data Source |
|------|----------|---------|-------------|
| `slow_response` | Critical if >5, High otherwise | Leads >15min without contact | OLTP `lead` table |
| `win_rate_drop` | Critical if >20%, High if >10% | Win rate drop week-over-week | `mv_funnel_by_day_account` |
| `high_spam` | Critical if >40%, Medium if >20% | Spam rate last 7 days | `f_leads_daily` |

**Database Tables Used:**
- `lead` (OLTP) - for slow_response check
- `mv_funnel_by_day_account` - for win_rate_drop
- `f_leads_daily` - for high_spam

**Cache TTL:** 60 seconds (shorter for real-time alerts)

---

### 5. GET /api/v1/analytics/distribution/speed-to-lead

**Purpose**: Returns histogram of speed-to-lead distribution

**Query Parameters:**
```
account_id (required)  - UUID of provider account
from_date (optional)   - Start date (YYYY-MM-DD)
to_date (optional)     - End date (YYYY-MM-DD)
```

**Request:**
```bash
curl "http://localhost:3000/api/v1/analytics/distribution/speed-to-lead?account_id=550e8400-e29b-41d4-a716-446655440000&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "status": "success",
  "data": [
    {
      "bin_label": "0-2 min",
      "min_minutes": 0,
      "max_minutes": 2,
      "count": 145,
      "percentage": 32.22
    },
    {
      "bin_label": "2-5 min",
      "min_minutes": 2,
      "max_minutes": 5,
      "count": 198,
      "percentage": 44.00
    },
    {
      "bin_label": "5-10 min",
      "min_minutes": 5,
      "max_minutes": 10,
      "count": 67,
      "percentage": 14.89
    },
    {
      "bin_label": "10-15 min",
      "min_minutes": 10,
      "max_minutes": 15,
      "count": 28,
      "percentage": 6.22
    },
    {
      "bin_label": "15-30 min",
      "min_minutes": 15,
      "max_minutes": 30,
      "count": 8,
      "percentage": 1.78
    },
    {
      "bin_label": "30-60 min",
      "min_minutes": 30,
      "max_minutes": 60,
      "count": 3,
      "percentage": 0.67
    },
    {
      "bin_label": "60+ min",
      "min_minutes": 60,
      "max_minutes": null,
      "count": 1,
      "percentage": 0.22
    }
  ],
  "meta": {
    "total_bins": 7,
    "total_count": 450
  }
}
```

**Bins Defined:**
- 0-2 minutes
- 2-5 minutes
- 5-10 minutes
- 10-15 minutes
- 15-30 minutes
- 30-60 minutes
- 60+ minutes

**Database Tables Used:**
- `f_contact_daily` - aggregated speed-to-lead metrics
- `dim_account`, `dim_date`

**Cache TTL:** 90 seconds

---

## Bonus: Cache Management

### POST /api/v1/analytics/cache/clear

**Purpose**: Clear cached analytics for an account (Owner/Admin only)

**Body:**
```json
{
  "account_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Request:**
```bash
curl -X POST "http://localhost:3000/api/v1/analytics/cache/clear" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"account_id":"550e8400-e29b-41d4-a716-446655440000"}'
```

**Response:**
```json
{
  "status": "success",
  "message": "Analytics cache cleared successfully"
}
```

**Permissions:** Requires `Owner` or `Admin` role

---

## Error Responses

### 400 Bad Request
```json
{
  "status": "error",
  "message": "account_id query parameter is required",
  "statusCode": 400
}
```

### 401 Unauthorized
```json
{
  "status": "error",
  "message": "No token provided",
  "statusCode": 401
}
```

### 403 Forbidden
```json
{
  "status": "error",
  "message": "You do not have access to this account",
  "statusCode": 403
}
```

### 500 Internal Server Error
```json
{
  "status": "error",
  "message": "Internal server error",
  "statusCode": 500
}
```

---

## Performance Optimization

### Caching Strategy
- **Redis TTL**: 60-90 seconds for most endpoints
- **Cache Keys**: `analytics:<endpoint>:<account_id>:<params>`
- **Clear Cache**: Via `/cache/clear` endpoint or automatic expiry

### Query Optimization
- Uses **materialized views** (`mv_*` tables) for pre-aggregated data
- All fact tables indexed on foreign keys (`account_key`, `date_key`, etc.)
- Date range filtering reduces data scanned
- Limit clauses prevent excessive result sets

### Rate Limiting
- 30 requests per minute per user
- Prevents cache thrashing
- Protects database from excessive queries

---

## Testing

### Test Script

```bash
#!/bin/bash

TOKEN="your_jwt_token"
ACCOUNT_ID="550e8400-e29b-41d4-a716-446655440000"
BASE_URL="http://localhost:3000/api/v1/analytics"

# Test all endpoints
echo "=== Testing Scorecard ==="
curl "${BASE_URL}/scorecard?account_id=${ACCOUNT_ID}&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer ${TOKEN}" | jq

echo "\n=== Testing Funnel ==="
curl "${BASE_URL}/funnel?account_id=${ACCOUNT_ID}&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer ${TOKEN}" | jq

echo "\n=== Testing Sources ==="
curl "${BASE_URL}/sources?account_id=${ACCOUNT_ID}&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer ${TOKEN}" | jq

echo "\n=== Testing Exceptions ==="
curl "${BASE_URL}/exceptions?account_id=${ACCOUNT_ID}" \
  -H "Authorization: Bearer ${TOKEN}" | jq

echo "\n=== Testing Speed-to-Lead Distribution ==="
curl "${BASE_URL}/distribution/speed-to-lead?account_id=${ACCOUNT_ID}&from_date=2025-10-01&to_date=2025-10-28" \
  -H "Authorization: Bearer ${TOKEN}" | jq
```

---

## Next Steps

### 1. Data Population
Populate the warehouse with ETL processes:
```bash
# Run ETL to aggregate OLTP data into fact tables
npm run etl:daily
```

### 2. Refresh Materialized Views
Schedule periodic refreshes:
```sql
-- Refresh all materialized views (run daily)
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account;
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_unit_economics_by_source;
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_speed_to_lead_distribution;
```

### 3. Monitor Performance
- Track query execution times in CloudWatch
- Monitor Redis cache hit rates
- Alert on slow queries (>500ms)

### 4. Frontend Integration
Connect dashboard components:
- Scorecard cards → `/scorecard`
- Funnel chart → `/funnel?group_by=day`
- Sources table → `/sources`
- Alert banner → `/exceptions`
- Speed-to-lead histogram → `/distribution/speed-to-lead`

---

## Architecture

### Data Flow
```
OLTP Database (leads, appointments, jobs)
         ↓
    ETL Process (nightly)
         ↓
Data Warehouse (fact & dimension tables)
         ↓
Materialized Views (pre-aggregated)
         ↓
   Analytics API (this implementation)
         ↓
     Redis Cache (60-90s TTL)
         ↓
  Dashboard Frontend
```

### Database Schema
- **Dimension Tables**: `dim_account`, `dim_date`, `dim_geo`, `dim_service`, `dim_channel`
- **Fact Tables**: `f_leads_daily`, `f_contact_daily`, `f_appointments_daily`, `f_jobs_daily`, `f_attribution`
- **Materialized Views**: `mv_funnel_by_day_account`, `mv_unit_economics_by_source`, `mv_speed_to_lead_distribution`

---

## Files Reference

| File | Lines | Purpose |
|------|-------|---------|
| `/src/services/analyticsService.ts` | 677 | Business logic, database queries, caching |
| `/src/controllers/analyticsController.ts` | 314 | HTTP handlers, validation, RBAC |
| `/src/routes/analytics.ts` | 225 | Route definitions, authentication, rate limiting |
| `/src/routes/index.ts` | 53 | Route registration (modified) |

---

## Support & Documentation

- **Main Analytics Docs**: `/docs/ANALYTICS_API.md`
- **Architecture Guide**: `/docs/ANALYTICS_ARCHITECTURE.md`
- **Database Migrations**: `/migrations/009_analytics_warehouse_schema.sql`
- **Quick Start**: `/docs/ANALYTICS_QUICK_START.md`
