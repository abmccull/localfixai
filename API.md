# LocalFix.ai MCP Server API Documentation

## Base URL
```
http://localhost:3000/api/v1
```

Production: `https://api.localfix.ai/v1`

## Authentication
Currently, the API is open for testing. In production, add JWT Bearer token:
```
Authorization: Bearer <token>
```

## Rate Limiting
- 100 requests per 15 minutes per IP address
- Returns `429 Too Many Requests` when exceeded

---

## Endpoints

### 1. Find Providers (find_pros)

Find top 2 vetted providers by category and ZIP code.

**Endpoint:** `GET /tools/find_pros`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| category | string | Yes | Service category: `plumbing`, `roofing`, `electrical`, `hvac`, `flooring` |
| zip | string | Yes | 5-digit ZIP code |

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/tools/find_pros?category=plumbing&zip=84101"
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "providers": [
      {
        "providerId": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Best Plumbing Co",
        "rating": 4.8,
        "reviewCount": 125,
        "snippet": "Professional plumbing services with 20+ years experience",
        "serviceAreas": ["84101", "84102", "84103"],
        "licenses": [
          {
            "type": "Master Plumber",
            "state": "UT"
          }
        ],
        "insuranceBadges": ["General Liability", "Workers Comp"],
        "categories": ["plumbing"]
      },
      {
        "providerId": "660e8400-e29b-41d4-a716-446655440001",
        "name": "Quick Fix Plumbing",
        "rating": 4.5,
        "reviewCount": 75,
        "snippet": "Fast, reliable plumbing repairs",
        "serviceAreas": ["84101", "84104"],
        "licenses": [
          {
            "type": "Plumber",
            "state": "UT"
          }
        ],
        "insuranceBadges": ["General Liability"],
        "categories": ["plumbing"]
      }
    ],
    "matchedCategory": "plumbing",
    "territory": "Salt Lake City Metro - Plumbing"
  }
}
```

**Error Responses:**
```json
// 400 Bad Request - Invalid category
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Category \"landscaping\" is not supported. Supported categories: plumbing, roofing, electrical, hvac, flooring"
  }
}

// 404 Not Found - No providers available
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "No service available for plumbing in ZIP 99999. Please try a nearby ZIP code or check back later."
  }
}
```

---

### 2. Fetch Time Slots (fetch_timeslots)

Get available appointment slots for a provider.

**Endpoint:** `GET /tools/fetch_timeslots`

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| providerId | UUID | Yes | Provider's unique identifier |
| startDate | ISO date | Yes | Start date (YYYY-MM-DD) |
| days | integer | Yes | Number of days (7-14) |
| visitType | string | Yes | `OnSite` or `Virtual` |
| zip | string | Yes | 5-digit ZIP code |

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/tools/fetch_timeslots?providerId=550e8400-e29b-41d4-a716-446655440000&startDate=2025-01-20&days=7&visitType=OnSite&zip=84101"
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "providerId": "550e8400-e29b-41d4-a716-446655440000",
    "providerName": "Best Plumbing Co",
    "timeZone": "America/Denver",
    "slots": [
      {
        "slotId": "slot_20250120_1",
        "startTime": "2025-01-20T10:00:00Z",
        "endTime": "2025-01-20T10:30:00Z",
        "durationMins": 30,
        "available": true
      },
      {
        "slotId": "slot_20250120_2",
        "startTime": "2025-01-20T11:00:00Z",
        "endTime": "2025-01-20T12:00:00Z",
        "durationMins": 60,
        "available": true
      },
      {
        "slotId": "slot_20250120_3",
        "startTime": "2025-01-20T14:00:00Z",
        "endTime": "2025-01-20T14:30:00Z",
        "durationMins": 30,
        "available": true
      }
    ]
  }
}
```

**Error Responses:**
```json
// 400 Bad Request - Invalid date range
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Days must be between 7 and 14"
  }
}

// 404 Not Found - Provider not found
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Provider not found"
  }
}
```

---

### 3. Capture Lead (capture_lead)

Create a lead with soft-hold on provider.

**Endpoint:** `POST /leads/capture`

**Request Body:**
```json
{
  "userName": "John Doe",
  "userEmail": "john@example.com",
  "userPhone": "+1234567890",
  "category": "plumbing",
  "zip": "84101",
  "projectSummary": "Kitchen faucet is leaking, needs repair ASAP",
  "consent": true,
  "selectedProviderId": "550e8400-e29b-41d4-a716-446655440000"
}
```

**Field Descriptions:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| userName | string | Yes | 2-100 characters |
| userEmail | string | Yes | Valid email format |
| userPhone | string | Yes | E.164 format (e.g., +1234567890) |
| category | string | Yes | One of: plumbing, roofing, electrical, hvac, flooring |
| zip | string | Yes | 5-digit ZIP code |
| projectSummary | string | No | Max 1000 characters |
| consent | boolean | Yes | Must be `true` |
| selectedProviderId | UUID | Yes | Valid provider UUID |

**Example Request:**
```bash
curl -X POST http://localhost:3000/api/v1/leads/capture \
  -H "Content-Type: application/json" \
  -d '{
    "userName": "John Doe",
    "userEmail": "john@example.com",
    "userPhone": "+1234567890",
    "category": "plumbing",
    "zip": "84101",
    "projectSummary": "Kitchen faucet leaking",
    "consent": true,
    "selectedProviderId": "550e8400-e29b-41d4-a716-446655440000"
  }'
```

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "leadId": "770e8400-e29b-41d4-a716-446655440002",
    "status": "HeldA",
    "softHoldExpiry": "2025-01-20T10:30:00.000Z",
    "providerName": "Best Plumbing Co",
    "message": "Your request has been received! We've reserved a spot with Best Plumbing Co. Please complete booking within 30 minutes to secure your appointment."
  }
}
```

**Error Responses:**
```json
// 400 Bad Request - Invalid email
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid email format"
  }
}

// 400 Bad Request - Consent not given
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "User consent is required to capture lead information"
  }
}

// 404 Not Found - Provider not found
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Selected provider not found"
  }
}
```

---

### 4. Create Appointment (create_appointment)

Convert soft-hold to hard booking.

**Endpoint:** `POST /appointments/create`

**Request Body:**
```json
{
  "leadId": "770e8400-e29b-41d4-a716-446655440002",
  "slotId": "slot_20250120_1",
  "visitType": "OnSite",
  "address": "123 Main St, Salt Lake City, UT 84101",
  "sourceSelection": "primary"
}
```

**Field Descriptions:**
| Field | Type | Required | Validation |
|-------|------|----------|------------|
| leadId | UUID | Yes | Valid lead UUID |
| slotId | string | Yes | Valid slot ID from fetch_timeslots |
| visitType | string | Yes | `OnSite` or `Virtual` |
| address | string | Conditional | Required if visitType is `OnSite` |
| sourceSelection | string | Yes | `primary` or `backup` |

**Example Request:**
```bash
curl -X POST http://localhost:3000/api/v1/appointments/create \
  -H "Content-Type: application/json" \
  -d '{
    "leadId": "770e8400-e29b-41d4-a716-446655440002",
    "slotId": "slot_20250120_1",
    "visitType": "OnSite",
    "address": "123 Main St, Salt Lake City, UT 84101",
    "sourceSelection": "primary"
  }'
```

**Success Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "appointmentId": "880e8400-e29b-41d4-a716-446655440003",
    "confirmationDetails": {
      "providerName": "Best Plumbing Co",
      "startTime": "2025-01-20T10:00:00.000Z",
      "endTime": "2025-01-20T10:30:00.000Z",
      "visitType": "OnSite",
      "address": "123 Main St, Salt Lake City, UT 84101",
      "slaDeadline": "2025-01-20T12:00:00.000Z"
    },
    "icsUrl": "data:text/calendar;base64,QkVHSU46VkNBTEVOREFSLi4u",
    "message": "Your appointment with Best Plumbing Co has been booked! You'll receive a confirmation email shortly. The provider must confirm within 120 minutes.",
    "backupOffered": false
  }
}
```

**Error Responses:**
```json
// 409 Conflict - Soft hold expired
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Soft hold has expired. Please select a new time slot."
  }
}

// 409 Conflict - Slot no longer available
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "This time slot is no longer available. Please select a different slot."
  }
}

// 400 Bad Request - Address required
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Address is required for on-site visits"
  }
}
```

---

### 5. Health Check

Check API server health.

**Endpoint:** `GET /health`

**Example Request:**
```bash
curl http://localhost:3000/api/v1/health
```

**Success Response (200 OK):**
```json
{
  "status": "healthy",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "uptime": 3600
}
```

---

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| VALIDATION_ERROR | 400 | Input validation failed |
| UNAUTHORIZED | 401 | Authentication required or failed |
| NOT_FOUND | 404 | Resource not found |
| CONFLICT | 409 | Resource conflict (e.g., slot taken, hold expired) |
| INTERNAL_ERROR | 500 | Server error |

---

## Common Workflows

### Complete Booking Flow

1. **Find Providers**
```bash
GET /tools/find_pros?category=plumbing&zip=84101
# Returns 2 provider cards
```

2. **Fetch Available Slots for Selected Provider**
```bash
GET /tools/fetch_timeslots?providerId=<UUID>&startDate=2025-01-20&days=7&visitType=OnSite&zip=84101
# Returns available time slots
```

3. **Capture Lead (Creates 30-min Soft Hold)**
```bash
POST /leads/capture
{
  "userName": "John Doe",
  "userEmail": "john@example.com",
  "userPhone": "+1234567890",
  "category": "plumbing",
  "zip": "84101",
  "projectSummary": "Fix leaky faucet",
  "consent": true,
  "selectedProviderId": "<UUID>"
}
# Returns leadId and soft hold expiry
```

4. **Create Appointment (Within 30 Minutes)**
```bash
POST /appointments/create
{
  "leadId": "<UUID>",
  "slotId": "slot_20250120_1",
  "visitType": "OnSite",
  "address": "123 Main St, Salt Lake City, UT 84101",
  "sourceSelection": "primary"
}
# Returns appointmentId, ICS link, and SLA deadline
```

### Emergency Booking (15-min SLA)

If project summary contains emergency keywords ("leak", "flood", "emergency"), the system automatically:
- Sets SLA to 15 minutes instead of 2 hours
- Applies emergency pricing uplift
- Prioritizes provider notification

### Backup Provider Workflow

If primary provider doesn't confirm within SLA:
1. System detects SLA deadline exceeded
2. Original appointment cancelled
3. Lead status updated to "OfferB"
4. Second provider automatically offered
5. User notified with backup option
6. New SLA timer starts

---

## Rate Limiting Headers

All responses include rate limit information:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642694400
```

---

## Webhooks (Provider Dashboard)

Providers can configure webhooks to receive real-time notifications:

**Events:**
- `lead.created` - New lead assigned
- `appointment.created` - Appointment booked
- `appointment.confirmed` - Provider confirmed
- `appointment.cancelled` - Appointment cancelled
- `sla.warning` - SLA deadline approaching

**Webhook Payload Example:**
```json
{
  "event": "lead.created",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "data": {
    "leadId": "770e8400-e29b-41d4-a716-446655440002",
    "providerId": "550e8400-e29b-41d4-a716-446655440000",
    "category": "plumbing",
    "urgency": "standard",
    "slaDeadline": "2025-01-20T12:00:00.000Z"
  }
}
```

---

## Support

For API issues or questions:
- Email: api-support@localfix.ai
- Documentation: https://docs.localfix.ai
- Status page: https://status.localfix.ai
