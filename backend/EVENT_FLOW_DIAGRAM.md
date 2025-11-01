# Event Ingestion System - Flow Diagram

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT APPLICATION                          │
│                    (Web, Mobile, API Consumer)                      │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ HTTP POST
                             │ /api/v1/ingest/events
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      EVENT INGESTION API                            │
├─────────────────────────────────────────────────────────────────────┤
│  1. Validate event_type                                             │
│  2. Validate payload against JSON schema                            │
│  3. Sanitize and strip unknown fields                               │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ Validated Event
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   EVENT INGESTION SERVICE                           │
├─────────────────────────────────────────────────────────────────────┤
│  1. Check idempotency (event_id exists?)                            │
│     ├── YES → Return 200 OK (is_duplicate: true)                    │
│     └── NO  → Continue to step 2                                    │
│  2. Write to events_log table                                       │
│  3. Return 200 OK (is_duplicate: false)                             │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ Event Stored
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        EVENTS_LOG TABLE                             │
├─────────────────────────────────────────────────────────────────────┤
│  Columns:                                                           │
│  - id (serial)                                                      │
│  - event_id (uuid, unique)    ◄── Idempotency key                  │
│  - event_type (varchar)                                             │
│  - event_timestamp (timestamptz)                                    │
│  - source_system (varchar)                                          │
│  - payload (jsonb)            ◄── Full event data                   │
│  - processed (boolean)        ◄── Processing flag                   │
│  - processed_at (timestamptz)                                       │
│  - created_at (timestamptz)                                         │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ Background Processing
                             │ (Manual trigger or scheduled worker)
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  EVENT PROCESSING SERVICE                           │
├─────────────────────────────────────────────────────────────────────┤
│  1. Fetch unprocessed events (processed = FALSE)                    │
│  2. For each event:                                                 │
│     - Start transaction                                             │
│     - Route to type-specific processor                              │
│     - Extract data to domain table                                  │
│     - Update related records                                        │
│     - Mark event as processed                                       │
│     - Commit transaction                                            │
│  3. Return processing results                                       │
└────────────────────┬────────────────────────────────────────────────┘
                     │
                     │ Route by event_type
                     │
        ┌────────────┼────────────┬──────────────┬───────────────┐
        │            │            │              │               │
        ▼            ▼            ▼              ▼               ▼
   ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐   ┌─────────┐
   │  LEADS  │  │  LEADS  │  │ CONTACT │  │APPOINT- │   │  JOBS   │
   │  TABLE  │  │  TABLE  │  │ATTEMPTS │  │ MENTS   │   │  TABLE  │
   │         │  │         │  │  TABLE  │  │  TABLE  │   │         │
   │(insert) │  │(update) │  │(insert) │  │(insert) │   │(insert) │
   └─────────┘  └─────────┘  └─────────┘  └─────────┘   └─────────┘
  lead_submitted  lead_qualified contact_attempt appointment  job_won
                                                 _booked
```

## Detailed Event Flow

### 1. Lead Submitted Flow

```
Client
  │
  │ POST /api/v1/ingest/events
  │ { event_type: "lead_submitted", data: { lead_id, category, zip, ... } }
  ▼
Validation Middleware
  │ ✓ event_type is valid
  │ ✓ lead_id is UUID
  │ ✓ category is string
  │ ✓ zip matches pattern
  ▼
Ingestion Service
  │ Query: SELECT event_id FROM events_log WHERE event_id = ?
  │ ├─ Found? → Return 200 OK (duplicate)
  │ └─ Not found? → Continue
  │
  │ INSERT INTO events_log (event_id, event_type, payload, ...)
  ▼
Response: 200 OK
  { success: true, is_duplicate: false, stored_at: "..." }

--- Later, during processing ---

Processing Service
  │ SELECT * FROM events_log WHERE processed = FALSE
  │
  │ For lead_submitted event:
  │   BEGIN TRANSACTION
  │   │
  │   │ INSERT INTO leads (
  │   │   lead_id, user_name, category, zip, utm_source, ...
  │   │   status = 'new'
  │   │ )
  │   │
  │   │ UPDATE events_log SET processed = TRUE
  │   │
  │   COMMIT
  ▼
Lead is now in 'leads' table with status='new'
```

### 2. Lead Qualified Flow

```
Client
  │
  │ POST /api/v1/ingest/events
  │ { event_type: "lead_qualified", data: { lead_id, is_qualified, ... } }
  ▼
[Validation & Ingestion - same as above]
  ▼
Processing Service
  │
  │ For lead_qualified event:
  │   BEGIN TRANSACTION
  │   │
  │   │ UPDATE leads SET
  │   │   is_qualified = ?,
  │   │   qualification_timestamp = ?,
  │   │   is_spam = ?,
  │   │   spam_score = ?,
  │   │   geo_validated = ?,
  │   │   service_validated = ?,
  │   │   lead_score = ?,
  │   │   lead_priority = ?,
  │   │   status = CASE WHEN is_qualified THEN 'qualified' ELSE 'disqualified' END
  │   │ WHERE lead_id = ?
  │   │
  │   │ UPDATE events_log SET processed = TRUE
  │   │
  │   COMMIT
  ▼
Lead is updated with qualification data
```

### 3. Contact Attempt Flow

```
Client
  │
  │ POST /api/v1/ingest/events
  │ { event_type: "contact_attempt", data: { lead_id, provider_id, ... } }
  ▼
[Validation & Ingestion - same as above]
  ▼
Processing Service
  │
  │ For contact_attempt event:
  │   BEGIN TRANSACTION
  │   │
  │   │ INSERT INTO contact_attempts (
  │   │   lead_id, provider_id, contact_method, contact_status, ...
  │   │ )
  │   │
  │   │ IF contact_status = 'connected' THEN
  │   │   UPDATE leads SET status = 'contacted' WHERE lead_id = ?
  │   │ END IF
  │   │
  │   │ UPDATE events_log SET processed = TRUE
  │   │
  │   COMMIT
  ▼
Contact attempt recorded, lead status updated if connected
```

### 4. Appointment Booked Flow

```
Client
  │
  │ POST /api/v1/ingest/events
  │ { event_type: "appointment_booked", data: { appointment_id, lead_id, ... } }
  ▼
[Validation & Ingestion - same as above]
  ▼
Processing Service
  │
  │ For appointment_booked event:
  │   BEGIN TRANSACTION
  │   │
  │   │ INSERT INTO appointments (
  │   │   appointment_id, lead_id, provider_id,
  │   │   start_time, end_time, visit_type,
  │   │   status = 'scheduled', ...
  │   │ )
  │   │
  │   │ UPDATE leads SET
  │   │   status = 'appointment_booked'
  │   │ WHERE lead_id = ?
  │   │
  │   │ UPDATE events_log SET processed = TRUE
  │   │
  │   COMMIT
  ▼
Appointment created, lead status updated
```

### 5. Job Won Flow

```
Client
  │
  │ POST /api/v1/ingest/events
  │ { event_type: "job_won", data: { job_id, lead_id, appointment_id, ... } }
  ▼
[Validation & Ingestion - same as above]
  ▼
Processing Service
  │
  │ For job_won event:
  │   BEGIN TRANSACTION
  │   │
  │   │ INSERT INTO jobs (
  │   │   job_id, lead_id, appointment_id, provider_id,
  │   │   job_type, estimated_value, actual_value,
  │   │   customer_rating, status = 'won', ...
  │   │ )
  │   │
  │   │ UPDATE leads SET status = 'won' WHERE lead_id = ?
  │   │
  │   │ IF appointment_id IS NOT NULL THEN
  │   │   UPDATE appointments SET status = 'completed'
  │   │   WHERE appointment_id = ?
  │   │ END IF
  │   │
  │   │ UPDATE events_log SET processed = TRUE
  │   │
  │   COMMIT
  ▼
Job created, lead and appointment statuses updated
```

## Idempotency Flow

```
First Request:
  Client → API → Ingestion Service
                   │
                   ├─ Check: event_id exists?
                   │  └─ NO
                   │
                   ├─ INSERT INTO events_log
                   │
                   └─ Return: { is_duplicate: false }

Second Request (Same event_id):
  Client → API → Ingestion Service
                   │
                   ├─ Check: event_id exists?
                   │  └─ YES ✓
                   │
                   └─ Return: { is_duplicate: true }
                      (No database write, idempotent response)

Both requests return 200 OK - Safe to retry!
```

## Error Handling Flow

```
                      Client Request
                           │
                           ▼
                   ┌───────────────┐
                   │  Validation   │
                   │   Middleware  │
                   └───────┬───────┘
                           │
                    ┌──────┴──────┐
                    │             │
              ✓ Valid          ✗ Invalid
                    │             │
                    │             ▼
                    │      ┌─────────────┐
                    │      │ 400 Bad     │
                    │      │ Request     │
                    │      │ + Details   │
                    │      └─────────────┘
                    │
                    ▼
            ┌───────────────┐
            │  Ingestion    │
            │   Service     │
            └───────┬───────┘
                    │
             ┌──────┴──────┐
             │             │
        ✓ Success      ✗ Error
             │             │
             │             ▼
             │      ┌─────────────┐
             │      │ 500 Server  │
             │      │ Error       │
             │      │ + Log       │
             │      └─────────────┘
             │
             ▼
      ┌─────────────┐
      │ 200 OK      │
      │ + Data      │
      └─────────────┘
```

## Database Relationships

```
┌──────────────┐
│    LEADS     │◄────────┐
│              │         │
│ lead_id (PK) │         │
│ status       │         │
│ ...          │         │
└──────┬───────┘         │
       │                 │
       │ 1:N             │ References
       │                 │
       ▼                 │
┌──────────────────┐     │
│ CONTACT_ATTEMPTS │     │
│                  │     │
│ lead_id (FK)     │─────┘
│ provider_id (FK) │
│ contact_status   │
│ ...              │
└──────────────────┘

┌──────────────┐
│    LEADS     │◄────────┐
│              │         │
│ lead_id (PK) │         │
└──────┬───────┘         │
       │                 │
       │ 1:N             │ References
       │                 │
       ▼                 │
┌──────────────────┐     │
│  APPOINTMENTS    │     │
│                  │     │
│ appointment_id(PK)│    │
│ lead_id (FK)     │─────┘
│ provider_id (FK) │
│ status           │
└──────┬───────────┘
       │
       │ 1:1 (optional)
       │
       ▼
┌──────────────────┐
│      JOBS        │
│                  │
│ job_id (PK)      │
│ lead_id (FK)     │────────► References LEADS
│ appointment_id(FK)│───────► References APPOINTMENTS (optional)
│ provider_id (FK) │
│ status           │
└──────────────────┘
```

## Lead Lifecycle Journey

```
┌─────────────┐
│   LEAD      │  event: lead_submitted
│  SUBMITTED  │  → creates lead record
└──────┬──────┘    status: 'new'
       │
       │ event: lead_qualified
       │ → updates qualification data
       ▼
┌─────────────┐
│    LEAD     │  is_qualified: true
│  QUALIFIED  │  status: 'qualified'
└──────┬──────┘
       │
       │ event: contact_attempt (connected)
       │ → creates contact_attempt record
       ▼
┌─────────────┐
│    LEAD     │  status: 'contacted'
│  CONTACTED  │
└──────┬──────┘
       │
       │ event: appointment_booked
       │ → creates appointment record
       ▼
┌─────────────┐
│ APPOINTMENT │  status: 'appointment_booked'
│   BOOKED    │
└──────┬──────┘
       │
       │ event: job_won
       │ → creates job record
       ▼
┌─────────────┐
│   JOB WON   │  status: 'won'
│             │  appointment status: 'completed'
└─────────────┘
```

## Processing Queue Visualization

```
events_log table:
┌────┬──────────┬────────────┬───────────┬──────────────┐
│ id │ event_id │ event_type │ processed │ created_at   │
├────┼──────────┼────────────┼───────────┼──────────────┤
│ 1  │ uuid-001 │ lead_sub.. │ FALSE     │ 10:30:00     │ ◄── Unprocessed
│ 2  │ uuid-002 │ lead_qual..│ FALSE     │ 10:31:00     │ ◄── Unprocessed
│ 3  │ uuid-003 │ contact_..│ FALSE     │ 10:35:00     │ ◄── Unprocessed
│ 4  │ uuid-004 │ appt_book..│ TRUE      │ 10:40:00     │     Processed ✓
│ 5  │ uuid-005 │ job_won    │ TRUE      │ 11:30:00     │     Processed ✓
└────┴──────────┴────────────┴───────────┴──────────────┘

Processing Worker calls:
POST /api/v1/ingest/events/process?limit=100

Result:
- Processes rows 1, 2, 3
- Extracts to domain tables
- Marks processed = TRUE
```

## Summary

This event ingestion system provides:

1. **Reliable ingestion** with idempotency
2. **Schema validation** at the API boundary
3. **Asynchronous processing** for scalability
4. **Complete audit trail** in events_log
5. **Atomic operations** with transactions
6. **Clear data flow** from event to domain tables

All events flow through the same pipeline but are processed differently based on their type, extracting relevant data into the appropriate domain tables while maintaining referential integrity and tracking the lead lifecycle.
