# Event Ingestion System

A complete event ingestion API for LocalFix.ai analytics that accepts, validates, and processes 5 event types with built-in idempotency and database persistence.

## Overview

The event ingestion system is designed to:
- Accept events via REST API
- Validate events against JSON schemas
- Ensure idempotency using event_id
- Write events to `events_log` table
- Process events asynchronously to extract data into appropriate tables

## Architecture

```
┌─────────────┐
│   Client    │
└─────┬───────┘
      │ POST /v1/ingest/events
      ▼
┌─────────────────────────────┐
│  Event Validation Middleware │
│  - Validate event_type       │
│  - Validate payload schema   │
└─────────┬───────────────────┘
          ▼
┌─────────────────────────────┐
│  Event Ingestion Service     │
│  - Check idempotency         │
│  - Write to events_log       │
└─────────┬───────────────────┘
          │
          ▼
┌─────────────────────────────┐
│      events_log table        │
│  - event_id (unique)         │
│  - event_type                │
│  - payload (JSONB)           │
│  - processed (boolean)       │
└─────────┬───────────────────┘
          │
          ▼
┌─────────────────────────────┐
│  Event Processing Service    │
│  - Extract data              │
│  - Write to domain tables    │
│  - Update relationships      │
└─────────────────────────────┘
```

## Supported Event Types

1. **lead_submitted** - New lead submitted
2. **lead_qualified** - Lead qualification completed
3. **contact_attempt** - Provider attempted to contact lead
4. **appointment_booked** - Appointment scheduled
5. **job_won** - Job successfully completed

## API Endpoints

### POST /api/v1/ingest/events

Ingest a single event with validation and idempotency.

**Request Body:**
```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "event_type": "lead_submitted",
  "event_timestamp": "2025-01-15T10:30:00.000Z",
  "source_system": "api",
  "data": {
    "lead_id": "650e8400-e29b-41d4-a716-446655440001",
    "category": "plumbing",
    "zip": "94102",
    ...
  }
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Event ingested successfully",
  "data": {
    "event_id": "550e8400-e29b-41d4-a716-446655440000",
    "is_duplicate": false,
    "stored_at": "2025-01-15T10:30:01.234Z"
  }
}
```

**Validation Error Response (400 Bad Request):**
```json
{
  "error": "Validation failed",
  "message": "Event payload validation failed",
  "details": [
    {
      "field": "data.lead_id",
      "message": "\"data.lead_id\" is required",
      "type": "any.required"
    }
  ]
}
```

**Idempotent Response (200 OK):**
```json
{
  "success": true,
  "message": "Event already exists (idempotent)",
  "data": {
    "event_id": "550e8400-e29b-41d4-a716-446655440000",
    "is_duplicate": true
  }
}
```

### POST /api/v1/ingest/events/batch

Ingest multiple events in a single transaction.

**Request Body:**
```json
{
  "events": [
    { "event_id": "...", "event_type": "lead_submitted", ... },
    { "event_id": "...", "event_type": "lead_qualified", ... }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "message": "Batch ingestion completed",
  "data": {
    "total": 2,
    "new_events": 2,
    "duplicates": 0,
    "results": [...]
  }
}
```

### POST /api/v1/ingest/events/process

Manually trigger processing of unprocessed events. Typically runs on a schedule.

**Query Parameters:**
- `limit` (optional): Number of events to process (default: 100, max: 1000)

**Response:**
```json
{
  "success": true,
  "message": "Event processing completed",
  "data": {
    "total": 5,
    "success": 5,
    "failed": 0,
    "results": [...]
  }
}
```

### GET /api/v1/ingest/events/:event_id

Retrieve a specific event by event_id.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 123,
    "event_id": "550e8400-e29b-41d4-a716-446655440000",
    "event_type": "lead_submitted",
    "payload": { ... },
    "processed": true,
    "processed_at": "2025-01-15T10:30:02.345Z",
    "created_at": "2025-01-15T10:30:01.234Z"
  }
}
```

### GET /api/v1/ingest/health

Health check for the event ingestion system.

**Response:**
```json
{
  "success": true,
  "status": "healthy",
  "message": "Event ingestion system operational",
  "data": {
    "unprocessed_events_exist": false
  }
}
```

## Event Schemas

### 1. Lead Submitted Event

```json
{
  "event_id": "uuid",
  "event_type": "lead_submitted",
  "event_timestamp": "ISO 8601 timestamp",
  "source_system": "api|worker|migration",
  "data": {
    "lead_id": "uuid (required)",
    "user_name": "string",
    "user_email": "email",
    "user_phone": "E.164 format",
    "category": "string (required)",
    "zip": "5-digit or 9-digit ZIP (required)",
    "project_summary": "string",
    "utm_source": "string",
    "utm_medium": "string",
    "utm_campaign": "string",
    "utm_term": "string",
    "utm_content": "string",
    "referrer": "URL",
    "landing_page": "URL",
    "device_type": "desktop|mobile|tablet|unknown",
    "browser": "string",
    "ip_address": "IPv4 or IPv6"
  }
}
```

### 2. Lead Qualified Event

```json
{
  "event_id": "uuid",
  "event_type": "lead_qualified",
  "event_timestamp": "ISO 8601 timestamp",
  "source_system": "api|worker|migration",
  "data": {
    "lead_id": "uuid (required)",
    "is_qualified": "boolean (required)",
    "qualification_timestamp": "ISO 8601 timestamp (required)",
    "is_spam": "boolean (required)",
    "spam_score": "0.00 to 1.00",
    "spam_reason": "string",
    "geo_validated": "boolean (required)",
    "geo_validation_message": "string",
    "service_validated": "boolean (required)",
    "service_validation_message": "string",
    "lead_score": "0-100",
    "lead_priority": "low|medium|high|urgent"
  }
}
```

### 3. Contact Attempt Event

```json
{
  "event_id": "uuid",
  "event_type": "contact_attempt",
  "event_timestamp": "ISO 8601 timestamp",
  "source_system": "api|worker|migration",
  "data": {
    "lead_id": "uuid (required)",
    "provider_id": "uuid (required)",
    "contact_method": "phone|sms|email|automated_call (required)",
    "contact_timestamp": "ISO 8601 timestamp (required)",
    "contact_status": "attempted|connected|voicemail|no_answer|bounced|failed (required)",
    "contact_duration_seconds": "number",
    "is_first_contact": "boolean",
    "time_since_lead_submitted_minutes": "number",
    "lead_responded": "boolean",
    "response_timestamp": "ISO 8601 timestamp",
    "response_method": "string",
    "notes": "string (max 2000 chars)"
  }
}
```

### 4. Appointment Booked Event

```json
{
  "event_id": "uuid",
  "event_type": "appointment_booked",
  "event_timestamp": "ISO 8601 timestamp",
  "source_system": "api|worker|migration",
  "data": {
    "lead_id": "uuid (required)",
    "appointment_id": "uuid (required)",
    "provider_id": "uuid (required)",
    "start_time": "ISO 8601 timestamp (required)",
    "end_time": "ISO 8601 timestamp (required, must be after start_time)",
    "visit_type": "OnSite|Virtual (required)",
    "booked_timestamp": "ISO 8601 timestamp (required)",
    "estimated_value": "number (dollars)"
  }
}
```

### 5. Job Won Event

```json
{
  "event_id": "uuid",
  "event_type": "job_won",
  "event_timestamp": "ISO 8601 timestamp",
  "source_system": "api|worker|migration",
  "data": {
    "lead_id": "uuid (required)",
    "job_id": "uuid (required)",
    "appointment_id": "uuid",
    "provider_id": "uuid (required)",
    "job_type": "emergency|standard|consultation (required)",
    "won_timestamp": "ISO 8601 timestamp (required)",
    "estimated_value": "number (dollars)",
    "actual_value": "number (dollars)",
    "deposit_amount": "number (dollars)",
    "customer_rating": "1-5",
    "customer_feedback": "string (max 2000 chars)"
  }
}
```

## Idempotency

The system uses `event_id` (UUID v4) to ensure idempotency:

1. Each event must have a unique `event_id`
2. Before inserting, the system checks if an event with that `event_id` exists
3. If the event exists, the system returns success (200 OK) with `is_duplicate: true`
4. This ensures that retrying the same event is safe and won't create duplicates

## Event Processing

Events are processed asynchronously:

1. Events are written to `events_log` table with `processed = false`
2. A background worker (or manual trigger) processes unprocessed events
3. Processing extracts data and writes to domain tables:
   - `lead_submitted` → `leads` table
   - `lead_qualified` → updates `leads` table
   - `contact_attempt` → `contact_attempts` table
   - `appointment_booked` → `appointments` table
   - `job_won` → `jobs` table
4. After processing, events are marked with `processed = true`

## Database Tables

### events_log

```sql
CREATE TABLE events_log (
  id SERIAL PRIMARY KEY,
  event_id UUID UNIQUE NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  event_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  source_system VARCHAR(50),
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT FALSE,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_events_log_event_id ON events_log(event_id);
CREATE INDEX idx_events_log_processed ON events_log(processed) WHERE processed = FALSE;
CREATE INDEX idx_events_log_event_type ON events_log(event_type);
CREATE INDEX idx_events_log_created_at ON events_log(created_at);
```

## Testing

### Using the Test Script

```bash
# Make the script executable
chmod +x test-events.sh

# Run all tests
./test-events.sh

# Or set custom API URL
API_BASE_URL=http://localhost:3000/api/v1 ./test-events.sh
```

### Using curl

```bash
# Test lead_submitted event
curl -X POST http://localhost:3000/api/v1/ingest/events \
  -H "Content-Type: application/json" \
  -d @test-events.json | jq '.events.lead_submitted'

# Check health
curl http://localhost:3000/api/v1/ingest/health | jq '.'
```

### Sample Test Data

See `test-events.json` for complete sample payloads for all 5 event types.

## Error Handling

The system provides detailed error messages:

- **400 Bad Request**: Validation errors with field-level details
- **404 Not Found**: Event not found by event_id
- **500 Internal Server Error**: Database or processing errors
- **503 Service Unavailable**: Health check failed

## Files Created

```
src/
├── schemas/
│   └── events/
│       ├── leadSubmitted.schema.ts
│       ├── leadQualified.schema.ts
│       ├── contactAttempt.schema.ts
│       ├── appointmentBooked.schema.ts
│       ├── jobWon.schema.ts
│       └── index.ts
├── middleware/
│   └── eventValidation.ts
├── services/
│   ├── eventIngestionService.ts
│   └── eventProcessingService.ts
├── controllers/
│   └── eventController.ts
└── routes/
    └── events.ts

test-events.json
test-events.sh
EVENT_INGESTION_README.md
```

## Best Practices

1. **Always use UUID v4 for event_id**: Ensures global uniqueness
2. **Use ISO 8601 timestamps**: Ensures consistent time handling
3. **Include source_system**: Helps track event origins
4. **Process events asynchronously**: Decouples ingestion from processing
5. **Monitor unprocessed events**: Set up alerts if processing falls behind
6. **Retry failed events**: Implement retry logic with exponential backoff
7. **Archive old events**: Implement data retention policies

## Performance Considerations

- Ingestion endpoint is optimized for low latency (< 100ms)
- Validation uses compiled Joi schemas for fast validation
- Database writes use connection pooling
- Batch endpoint processes multiple events in a single transaction
- Processing can be parallelized across multiple workers

## Next Steps

1. Set up a scheduled worker to process events automatically
2. Add monitoring and alerting for event processing delays
3. Implement retry logic for failed event processing
4. Add event replay functionality for reprocessing
5. Create analytics dashboards based on processed events
6. Implement event versioning for schema evolution
