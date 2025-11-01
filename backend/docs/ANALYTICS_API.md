# LocalFix.ai Analytics API Documentation

## Overview

The LocalFix.ai Analytics API provides comprehensive tracking, monitoring, and reporting capabilities for the platform. This document covers all analytics endpoints, metrics calculations, and integration patterns.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Provider Analytics Endpoints](#provider-analytics-endpoints)
3. [System Analytics Endpoints](#system-analytics-endpoints)
4. [Reporting Endpoints](#reporting-endpoints)
5. [Telemetry Endpoints](#telemetry-endpoints)
6. [Metrics Reference](#metrics-reference)
7. [Error Handling](#error-handling)
8. [Examples](#examples)

---

## Getting Started

### Base URL

```
https://api.localfix.ai/api/v1/analytics
```

### Authentication

All analytics endpoints require authentication via Bearer token (to be implemented):

```http
Authorization: Bearer <your_access_token>
```

### Common Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `startDate` | ISO 8601 DateTime | Start of the date range |
| `endDate` | ISO 8601 DateTime | End of the date range |
| `granularity` | String | Time grouping: `day`, `week`, or `month` |
| `format` | String | Response format: `json` or `csv` |

---

## Provider Analytics Endpoints

### Get Provider Overview

Retrieve comprehensive KPI summary for a provider with period-over-period comparison.

**Endpoint:** `GET /provider/:providerId/overview`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "providerName": "Acme Plumbing",
    "period": {
      "startDate": "2025-01-01T00:00:00Z",
      "endDate": "2025-01-31T23:59:59Z"
    },
    "metrics": {
      "impressions": 1500,
      "clicks": 650,
      "bookings": 580,
      "completed": 550,
      "ctr": 43.33,
      "conversionRate": 89.23,
      "revenue": 58000.00,
      "avgRevenuePerLead": 100.00
    },
    "sla": {
      "avgResponseTime": 25,
      "emergencyResponseTime": 12,
      "standardResponseTime": 95,
      "slaCompliance": 100
    },
    "comparison": {
      "previousPeriod": {
        "impressions": 1200,
        "clicks": 480,
        "bookings": 420,
        "ctr": 40.00
      },
      "percentageChange": {
        "impressions": 25.00,
        "clicks": 35.42,
        "bookings": 38.10,
        "ctr": 8.33
      }
    }
  }
}
```

**Success Criteria:**
- CTR ≥ 40%
- SLA Compliance = 100%

---

### Get Impression Trends

Track impression and click trends over time with configurable granularity.

**Endpoint:** `GET /provider/:providerId/impressions`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date
- `granularity` (query) - `day`, `week`, or `month` (default: `day`)

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "granularity": "day",
    "data": [
      {
        "date": "2025-01-01",
        "impressions": 50,
        "clicks": 22,
        "ctr": 44.00
      },
      {
        "date": "2025-01-02",
        "impressions": 48,
        "clicks": 19,
        "ctr": 39.58
      }
    ]
  }
}
```

---

### Get Conversion Funnel

Analyze the complete booking funnel from impressions to completed jobs.

**Endpoint:** `GET /provider/:providerId/conversions`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "period": {
      "startDate": "2025-01-01T00:00:00Z",
      "endDate": "2025-01-31T23:59:59Z"
    },
    "funnel": {
      "impressions": 1500,
      "clicks": 650,
      "slotsSelected": 620,
      "bookings": 580,
      "completed": 550
    },
    "conversionRates": {
      "impressionToClick": 43.33,
      "clickToSlot": 95.38,
      "slotToBooking": 93.55,
      "bookingToComplete": 94.83,
      "overallConversion": 36.67
    }
  }
}
```

**Success Criteria:**
- slotToBooking ≥ 85% (Booking Success Rate target)

---

### Get Revenue Analytics

Track revenue performance with time-series data.

**Endpoint:** `GET /provider/:providerId/revenue`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date
- `granularity` (query) - `day`, `week`, or `month` (default: `day`)

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "granularity": "day",
    "data": [
      {
        "date": "2025-01-01",
        "revenue": 2100.00,
        "bookings": 21,
        "avgRevenuePerLead": 100.00
      },
      {
        "date": "2025-01-02",
        "revenue": 1900.00,
        "bookings": 19,
        "avgRevenuePerLead": 100.00
      }
    ]
  }
}
```

---

### Get SLA Performance

Monitor SLA compliance and response times.

**Endpoint:** `GET /provider/:providerId/performance`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "period": {
      "startDate": "2025-01-01T00:00:00Z",
      "endDate": "2025-01-31T23:59:59Z"
    },
    "data": [
      {
        "date": "2025-01-01",
        "emergencyResponseTime": 12,
        "standardResponseTime": 85,
        "avgResponseTime": 48,
        "emergencyCompliance": "compliant",
        "standardCompliance": "compliant"
      }
    ]
  }
}
```

**SLA Targets:**
- Emergency Response: ≤ 15 minutes
- Standard Response: ≤ 120 minutes (2 hours)

---

## System Analytics Endpoints

### Get System Health

Retrieve real-time platform health metrics (Admin only).

**Endpoint:** `GET /system/health`

**Response:**
```json
{
  "success": true,
  "data": {
    "timestamp": "2025-01-20T10:30:00Z",
    "platform": {
      "totalImpressions": 50000,
      "totalClicks": 21000,
      "totalBookings": 18500,
      "totalCompleted": 17000,
      "totalRevenue": 1850000.00,
      "avgResponseTime": 35,
      "activeProviders": 150,
      "platformCTR": 42.00,
      "bookingSuccessRate": 88.10,
      "avgPrecision": 92.50,
      "avgRecall": 75.30,
      "totalSearches": 25000
    },
    "apiPerformance": [
      {
        "endpoint": "/api/v1/slots",
        "totalRequests": 15000,
        "avgResponseTime": 180,
        "p95ResponseTime": 350,
        "p99ResponseTime": 480,
        "errors": 15
      }
    ],
    "externalAPIs": [
      {
        "provider": "openai",
        "totalCalls": 5000,
        "successfulCalls": 4985,
        "successRate": 99.70,
        "avgResponseTime": 850
      }
    ]
  }
}
```

**Performance Targets:**
- API Response Time: < 200ms (average)
- Slot Render Latency: < 500ms (p95)
- Discovery Precision: ≥ 90%
- Discovery Recall: ≥ 70%

---

### Get Platform Metrics

Retrieve platform-wide aggregated metrics (Admin only).

**Endpoint:** `GET /system/metrics`

**Parameters:**
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": {
    "totalImpressions": 50000,
    "totalClicks": 21000,
    "totalBookings": 18500,
    "totalCompleted": 17000,
    "totalRevenue": 1850000.00,
    "avgResponseTime": 35,
    "activeProviders": 150,
    "platformCTR": 42.00,
    "bookingSuccessRate": 88.10
  }
}
```

---

## Reporting Endpoints

### Generate Provider Report

Generate comprehensive performance reports in JSON or CSV format.

**Endpoint:** `GET /reports/provider/:providerId`

**Parameters:**
- `providerId` (path) - UUID of the provider
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date
- `format` (query) - `json` or `csv` (default: `json`)

**JSON Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "providerName": "Acme Plumbing",
    "reportPeriod": {
      "startDate": "2025-01-01T00:00:00Z",
      "endDate": "2025-01-31T23:59:59Z"
    },
    "summary": {
      "totalImpressions": 1500,
      "totalClicks": 650,
      "totalBookings": 580,
      "totalCompleted": 550,
      "totalRevenue": 58000.00,
      "averageCTR": 43.33,
      "averageConversionRate": 89.23
    },
    "dailyMetrics": [...],
    "slaCompliance": {
      "avgResponseTime": 25,
      "emergencyResponseTime": 12,
      "standardResponseTime": 95,
      "complianceRate": 100
    }
  }
}
```

**CSV Response:**
```csv
Provider Performance Report: Acme Plumbing
Period: 2025-01-01 to 2025-01-31

Date,Impressions,Clicks,Bookings,Revenue,CTR (%)
2025-01-01,50,22,20,2000.00,44.00
2025-01-02,48,19,18,1800.00,39.58
...
```

---

### Generate Territory Report

Generate territory-wide analytics reports.

**Endpoint:** `GET /reports/territory/:territoryId`

**Parameters:**
- `territoryId` (path) - UUID of the territory
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date
- `format` (query) - `json` or `csv`

---

## Telemetry Endpoints

### Get External API Stats

Monitor third-party API usage and performance (Admin only).

**Endpoint:** `GET /telemetry/external-api`

**Parameters:**
- `provider` (query) - API provider: `openai`, `google_places`, `stripe`, etc.
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "endpoint": "/v1/chat/completions",
      "totalCalls": 5000,
      "successfulCalls": 4985,
      "successRate": 99.70,
      "avgResponseTime": 850,
      "maxResponseTime": 3500,
      "minResponseTime": 200,
      "p95ResponseTime": 1800,
      "totalTokens": 2500000,
      "totalCost": 125.00
    }
  ]
}
```

---

### Get MCP Tool Stats

Monitor MCP tool invocations and performance (Admin only).

**Endpoint:** `GET /telemetry/mcp-tools`

**Parameters:**
- `startDate` (query) - ISO 8601 date
- `endDate` (query) - ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "toolName": "find_pros",
      "totalCalls": 8000,
      "successfulCalls": 7950,
      "successRate": 99.38,
      "avgDuration": 180,
      "maxDuration": 800,
      "minDuration": 50,
      "p95Duration": 350
    }
  ]
}
```

---

## Metrics Reference

### Key Performance Indicators (KPIs)

| Metric | Formula | Target | Description |
|--------|---------|--------|-------------|
| **CTR (Click-Through Rate)** | `(clicks / impressions) × 100` | ≥ 40% | Percentage of impressions that result in clicks |
| **Booking Success Rate** | `(bookings / slotsSelected) × 100` | ≥ 85% | Percentage of slot selections that convert to bookings |
| **Discovery Precision** | `(relevantRetrieved / totalRetrieved) × 100` | ≥ 90% | Accuracy of provider recommendations |
| **Discovery Recall** | `(relevantRetrieved / totalRelevant) × 100` | ≥ 70% | Coverage of relevant providers in results |
| **Emergency SLA** | Response time in minutes | ≤ 15 min | Time to respond to emergency leads |
| **Standard SLA** | Response time in minutes | ≤ 120 min | Time to respond to standard leads |

### Performance Metrics

| Metric | Target | Description |
|--------|--------|-------------|
| **API Latency** | < 200ms | Average API response time |
| **Slot Render Latency** | < 500ms | Time to render available slots |
| **Error Rate** | < 1% | Percentage of failed requests |

---

## Error Handling

### Error Response Format

```json
{
  "success": false,
  "error": "Error message describing what went wrong"
}
```

### Common HTTP Status Codes

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | Request succeeded |
| 400 | Bad Request | Invalid parameters or missing required fields |
| 401 | Unauthorized | Authentication required |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 500 | Internal Server Error | Server-side error occurred |

---

## Examples

### Example 1: Track Provider Performance

```bash
curl -X GET "https://api.localfix.ai/api/v1/analytics/provider/uuid-123/overview?startDate=2025-01-01T00:00:00Z&endDate=2025-01-31T23:59:59Z" \
  -H "Authorization: Bearer <token>"
```

### Example 2: Generate Monthly Report

```bash
curl -X GET "https://api.localfix.ai/api/v1/analytics/reports/provider/uuid-123?startDate=2025-01-01T00:00:00Z&endDate=2025-01-31T23:59:59Z&format=csv" \
  -H "Authorization: Bearer <token>" \
  -o provider-report-jan-2025.csv
```

### Example 3: Monitor System Health

```bash
curl -X GET "https://api.localfix.ai/api/v1/analytics/system/health" \
  -H "Authorization: Bearer <admin_token>"
```

### Example 4: Clear Provider Cache

```bash
curl -X POST "https://api.localfix.ai/api/v1/analytics/cache/clear/uuid-123" \
  -H "Authorization: Bearer <token>"
```

---

## Data Retention

- **Analytics Events**: Retained for 90 days
- **Provider Metrics**: Retained indefinitely (aggregated daily)
- **API Metrics**: Retained for 30 days
- **Telemetry Data**: Retained for 30 days

---

## Rate Limiting

- **Provider Endpoints**: 100 requests per 15 minutes per IP
- **System Endpoints**: 50 requests per 15 minutes per IP
- **Reporting Endpoints**: 20 requests per 15 minutes per user

---

## Support

For questions or issues with the Analytics API:
- Email: support@localfix.ai
- Documentation: https://docs.localfix.ai
- Status: https://status.localfix.ai
