# LocalFix.ai Analytics System - Visual Diagrams

**Version:** 1.0
**Date:** 2025-10-28
**Author:** Winston (System Architect)

---

## Table of Contents
1. [System Architecture](#system-architecture)
2. [Data Flow](#data-flow)
3. [Star Schema ERD](#star-schema-erd)
4. [Event Processing Pipeline](#event-processing-pipeline)
5. [Funnel Visualization](#funnel-visualization)
6. [PII Security Layers](#pii-security-layers)
7. [ETL Pipeline](#etl-pipeline)

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         APPLICATION LAYER                                │
│                                                                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌─────────────┐ │
│  │   Next.js    │  │  API Routes  │  │   Workers    │  │  Dashboard  │ │
│  │   Frontend   │  │              │  │              │  │             │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └─────────────┘ │
│         │                 │                 │                           │
│         └─────────────────┴─────────────────┘                           │
└─────────────────────────────┬───────────────────────────────────────────┘
                              │
                              │ Events (JSON)
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       EVENT INGESTION LAYER                              │
│                                                                           │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │           analytics_event_stream (Idempotent Log)               │   │
│  │  • event_id (unique) • event_type • event_timestamp             │   │
│  │  • lead_id • provider_id • event_data (JSONB)                   │   │
│  │  • processed (boolean) • processing_error                       │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────┬───────────────────────────────────────────┘
                              │
                              │ Background Processing
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           OLTP LAYER                                     │
│                                                                           │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  ┌──────────────┐ │
│  │    lead     │  │lead_quali-   │  │  contact_   │  │ appointments │ │
│  │             │  │  fication    │  │  attempts   │  │              │ │
│  └─────────────┘  └──────────────┘  └─────────────┘  └──────────────┘ │
│                                                                           │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐                    │
│  │    jobs     │  │ cost_ledger  │  │provider_org │                    │
│  │             │  │              │  │             │                    │
│  └─────────────┘  └──────────────┘  └─────────────┘                    │
└─────────────────────────────┬───────────────────────────────────────────┘
                              │
                              │ ETL (Daily 1 AM)
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     DATA WAREHOUSE LAYER                                 │
│                                                                           │
│  DIMENSIONS (Slowly Changing)                                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐     │
│  │   dim_   │ │   dim_   │ │   dim_   │ │   dim_   │ │   dim_   │     │
│  │ account  │ │   geo    │ │ service  │ │ channel  │ │   date   │     │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘     │
│                                                                           │
│  FACTS (Daily Grain)                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐     │
│  │f_leads_  │ │f_contact_│ │ f_appts_ │ │ f_jobs_  │ │ f_costs_ │     │
│  │  daily   │ │  daily   │ │  daily   │ │  daily   │ │  daily   │     │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘     │
│                                                                           │
│  ┌──────────────────────────────────────┐                               │
│  │       f_attribution (Bridge)         │                               │
│  │  Connects Costs → Outcomes → ROI     │                               │
│  └──────────────────────────────────────┘                               │
└─────────────────────────────┬───────────────────────────────────────────┘
                              │
                              │ Refresh (Daily 2 AM)
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   MATERIALIZED VIEWS LAYER                               │
│                                                                           │
│  ┌─────────────────────────────┐  ┌─────────────────────────────┐      │
│  │ mv_funnel_by_day_account    │  │ mv_unit_economics_by_source │      │
│  │  • Conversion funnel        │  │  • CPQL, CPBJ, ROAS, ROI    │      │
│  │  • Daily by account         │  │  • By marketing channel     │      │
│  └─────────────────────────────┘  └─────────────────────────────┘      │
│                                                                           │
│  ┌─────────────────────────────┐  ┌─────────────────────────────┐      │
│  │ mv_speed_to_lead_dist       │  │ mv_service_performance_geo  │      │
│  │  • P50, P90 percentiles     │  │  • Service × Metro matrix   │      │
│  │  • SLA compliance           │  │  • Win rates, revenue       │      │
│  └─────────────────────────────┘  └─────────────────────────────┘      │
│                                                                           │
│  ┌─────────────────────────────┐  ┌─────────────────────────────┐      │
│  │ mv_account_performance      │  │ mv_lead_quality_metrics     │      │
│  │  • Lifetime + L30D metrics  │  │  • Daily quality trends     │      │
│  │  • Account health           │  │  • Spam detection           │      │
│  └─────────────────────────────┘  └─────────────────────────────┘      │
│                                                                           │
│  ┌─────────────────────────────┐  ┌─────────────────────────────┐      │
│  │ mv_contact_performance      │  │ mv_revenue_attribution      │      │
│  │  • Method effectiveness     │  │  • Monthly channel ROI      │      │
│  │  • Connection rates         │  │  • Full funnel metrics      │      │
│  └─────────────────────────────┘  └─────────────────────────────┘      │
└─────────────────────────────┬───────────────────────────────────────────┘
                              │
                              │ Fast Queries (<100ms)
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       ANALYTICS DASHBOARD                                │
│                                                                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐   │
│  │   Funnel    │  │    Unit     │  │   Speed     │  │  Account    │   │
│  │  Analysis   │  │  Economics  │  │  to Lead    │  │   Health    │   │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

```
STAGE 1: EVENT EMISSION
──────────────────────────────────────────────────
User Action              Event Emitted
──────────────────────────────────────────────────
Form Submit       →      lead_submitted
Qualification     →      lead_qualified
Contact Attempt   →      contact_attempt
Appt Booked      →      appointment_booked
Job Won/Lost     →      job_won / job_lost


STAGE 2: EVENT INGESTION (Real-time)
──────────────────────────────────────────────────
analytics_event_stream
├── INSERT with event_id (ON CONFLICT DO NOTHING)
├── Idempotency guaranteed
└── processed = false


STAGE 3: EVENT PROCESSING (Background Worker)
──────────────────────────────────────────────────
WHERE processed = false
├── lead_submitted      → INSERT/UPDATE lead + lead_qualification
├── contact_attempt     → INSERT contact_attempts
├── appointment_booked  → INSERT/UPDATE appointment
├── job_won/lost       → INSERT/UPDATE jobs
└── SET processed = true


STAGE 4: OLTP TABLES (Real-time)
──────────────────────────────────────────────────
Transactional Data
├── lead (with PII encryption)
├── lead_qualification (UTM, spam, scoring)
├── contact_attempts (timing, outcomes)
├── appointments (scheduling)
├── jobs (won/lost tracking)
└── cost_ledger (marketing spend)


STAGE 5: ETL TO WAREHOUSE (Daily 1 AM)
──────────────────────────────────────────────────
Dimension Sync (Hourly)
├── dim_account  ← provider_org
├── dim_geo      ← lead.zip (with geocoding)
├── dim_channel  ← lead_qualification.utm_*
└── dim_date     ← pre-populated

Fact Aggregation (Daily)
├── f_leads_daily       ← GROUP BY date, account, geo, service, channel
├── f_contact_daily     ← GROUP BY date, account, geo, service
├── f_appointments_daily ← GROUP BY date, account, geo, service
├── f_jobs_daily        ← GROUP BY date, account, geo, service
├── f_costs_daily       ← GROUP BY date, account, channel
└── f_attribution       ← JOIN leads + jobs + costs


STAGE 6: MATERIALIZED VIEWS (Daily 2 AM)
──────────────────────────────────────────────────
REFRESH MATERIALIZED VIEW CONCURRENTLY
├── mv_funnel_by_day_account
├── mv_unit_economics_by_source
├── mv_speed_to_lead_distribution
├── mv_service_performance_by_geo
├── mv_account_performance_summary
├── mv_lead_quality_metrics
├── mv_contact_performance
└── mv_revenue_attribution_by_channel


STAGE 7: DASHBOARD QUERIES (Real-time)
──────────────────────────────────────────────────
SELECT * FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
→ Response time: <100ms
```

---

## Star Schema ERD

```
                         DIMENSION TABLES
                    ┌───────────────────────┐
                    │     dim_account       │
                    ├───────────────────────┤
                    │ account_key (PK)      │
                    │ account_id (UK)       │
                    │ account_name          │
                    │ account_type          │
                    │ categories[]          │
                    │ service_areas[]       │
                    └───────────┬───────────┘
                                │
           ┌────────────────────┼────────────────────┐
           │                    │                    │
┌──────────▼─────────┐ ┌───────▼────────┐ ┌────────▼─────────┐
│     dim_geo        │ │  dim_service   │ │   dim_channel    │
├────────────────────┤ ├────────────────┤ ├──────────────────┤
│ geo_key (PK)       │ │ service_key(PK)│ │ channel_key (PK) │
│ zip_code (UK)      │ │ service_cat(UK)│ │ channel_name     │
│ city               │ │ display_name   │ │ channel_type     │
│ state              │ │ service_group  │ │ campaign_name    │
│ metro_area         │ │ is_emergency   │ │ utm_source       │
│ region             │ │ avg_job_value  │ │ utm_medium       │
└────────────────────┘ └────────────────┘ └──────────────────┘
           │                    │                    │
           └────────────────────┼────────────────────┘
                                │
                    ┌───────────▼───────────┐
                    │      dim_date         │
                    ├───────────────────────┤
                    │ date_key (PK)         │
                    │ date_actual (UK)      │
                    │ day_of_week           │
                    │ week_of_year          │
                    │ month, quarter, year  │
                    │ is_weekend, is_holiday│
                    └───────────┬───────────┘
                                │
      ┌─────────────────────────┼─────────────────────────┐
      │                         │                         │
      │         FACT TABLES (Daily Grain)                 │
      │                                                    │
┌─────▼──────────────┐  ┌────────────────────┐  ┌────────▼──────────┐
│  f_leads_daily     │  │ f_contact_daily    │  │f_appointments_daily│
├────────────────────┤  ├────────────────────┤  ├────────────────────┤
│ id (PK)            │  │ id (PK)            │  │ id (PK)            │
│ date_key (FK)      │  │ date_key (FK)      │  │ date_key (FK)      │
│ account_key (FK)   │  │ account_key (FK)   │  │ account_key (FK)   │
│ geo_key (FK)       │  │ geo_key (FK)       │  │ geo_key (FK)       │
│ service_key (FK)   │  │ service_key (FK)   │  │ service_key (FK)   │
│ channel_key (FK)   │  │                    │  │                    │
│──────────────────  │  │──────────────────  │  │──────────────────  │
│ leads_submitted    │  │ total_attempts     │  │ appts_booked       │
│ leads_qualified    │  │ first_attempts     │  │ appts_confirmed    │
│ leads_spam         │  │ connected          │  │ appts_completed    │
│ avg_lead_score     │  │ speed_to_lead_p50  │  │ appts_cancelled    │
│                    │  │ speed_to_lead_p90  │  │ no_show_rate       │
└────────────────────┘  └────────────────────┘  └────────────────────┘

┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐
│   f_jobs_daily     │  │  f_costs_daily     │  │   f_attribution    │
├────────────────────┤  ├────────────────────┤  ├────────────────────┤
│ id (PK)            │  │ id (PK)            │  │ id (PK)            │
│ date_key (FK)      │  │ date_key (FK)      │  │ date_key (FK)      │
│ account_key (FK)   │  │ account_key (FK)   │  │ account_key (FK)   │
│ geo_key (FK)       │  │ channel_key (FK)   │  │ channel_key (FK)   │
│ service_key (FK)   │  │                    │  │ geo_key (FK)       │
│──────────────────  │  │──────────────────  │  │ service_key (FK)   │
│ jobs_won           │  │ total_cost         │  │──────────────────  │
│ jobs_lost          │  │ impressions        │  │ attributed_leads   │
│ total_revenue      │  │ clicks             │  │ attributed_revenue │
│ win_rate           │  │ cpc, cpm, ctr      │  │ attributed_cost    │
│ avg_job_value      │  │                    │  │ cpql, cpbj         │
│ lost_reason_counts │  │                    │  │ roas, roi          │
└────────────────────┘  └────────────────────┘  └────────────────────┘

              UNIQUE CONSTRAINT: (date_key, dimensions...)
```

---

## Event Processing Pipeline

```
┌─────────────────────────────────────────────────────────────────────┐
│                       EVENT LIFECYCLE                                │
└─────────────────────────────────────────────────────────────────────┘

1. EMISSION (Application Code)
   ┌──────────────────────────────────────────┐
   │ const event = {                          │
   │   event_id: uuidv4(),                    │
   │   event_type: 'lead_submitted',          │
   │   event_timestamp: new Date(),           │
   │   lead_id: lead.id,                      │
   │   event_data: {...}                      │
   │ }                                        │
   │ await emitEvent(event)                   │
   └──────────────┬───────────────────────────┘
                  │
                  ▼
2. INGESTION (Idempotent Insert)
   ┌──────────────────────────────────────────┐
   │ INSERT INTO analytics_event_stream       │
   │   (event_id, event_type, ...)            │
   │ VALUES ($1, $2, ...)                     │
   │ ON CONFLICT (event_id) DO NOTHING        │
   │                                          │
   │ Result: Duplicate events ignored         │
   └──────────────┬───────────────────────────┘
                  │
                  ▼
3. PROCESSING (Background Worker)
   ┌──────────────────────────────────────────┐
   │ SELECT * FROM analytics_event_stream     │
   │ WHERE processed = false                  │
   │ LIMIT 100                                │
   │                                          │
   │ FOR EACH event:                          │
   │   ├─ lead_submitted                      │
   │   │   └─ UPSERT lead, lead_qualification │
   │   │                                      │
   │   ├─ contact_attempt                     │
   │   │   └─ INSERT contact_attempts         │
   │   │                                      │
   │   ├─ appointment_booked                  │
   │   │   └─ UPSERT appointment              │
   │   │                                      │
   │   └─ job_won/lost                        │
   │       └─ UPSERT jobs                     │
   │                                          │
   │ UPDATE analytics_event_stream            │
   │ SET processed = true                     │
   │ WHERE event_id IN (...)                  │
   └──────────────┬───────────────────────────┘
                  │
                  ▼
4. OLTP TABLES UPDATED
   ┌──────────────────────────────────────────┐
   │ Tables now reflect event:                │
   │  • lead                                  │
   │  • lead_qualification                    │
   │  • contact_attempts                      │
   │  • appointments                          │
   │  • jobs                                  │
   └──────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                    ERROR HANDLING                                    │
└─────────────────────────────────────────────────────────────────────┘

Processing Error
   ├─ Catch exception
   ├─ UPDATE analytics_event_stream
   │    SET processing_error = $error_message
   │    WHERE event_id = $event_id
   │
   └─ Alert engineering team (Slack/PagerDuty)


Retry Logic
   ├─ Unprocessed events with errors
   ├─ Retry after 5 minutes
   └─ Max 3 retries, then alert
```

---

## Funnel Visualization

```
┌─────────────────────────────────────────────────────────────────────┐
│                      LEAD LIFECYCLE FUNNEL                           │
└─────────────────────────────────────────────────────────────────────┘

STAGE 1: LEAD SUBMITTED
──────────────────────────────────────────────────────
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│  1000 leads
│ Event: lead_submitted           │
│ Table: lead                     │
└─────────────────────────────────┘
         │
         │ Qualification
         ▼
STAGE 2: LEAD QUALIFIED (80% conversion)
──────────────────────────────────────────────────────
│░░░░░░░░░░░░░░░░░░░░░░░░│  800 qualified
│ Event: lead_qualified   │  200 spam/invalid
│ Table: lead_qualification│
└─────────────────────────┘
         │
         │ Contact Attempt
         ▼
STAGE 3: LEAD CONTACTED (70% conversion)
──────────────────────────────────────────────────────
│░░░░░░░░░░░░░░░░░│  560 contacted
│ Event: contact_attempt │  240 no response
│ Table: contact_attempts│
└────────────────┘
         │
         │ Appointment Booking
         ▼
STAGE 4: APPOINTMENT BOOKED (60% conversion)
──────────────────────────────────────────────────────
│░░░░░░░░░░│  336 appointments
│ Event: appointment_booked │  224 not interested
│ Table: appointments       │
└──────────┘
         │
         │ Job Completion
         ▼
STAGE 5: JOB WON (50% conversion)
──────────────────────────────────────────────────────
│░░░░░│  168 jobs won
│ Event: job_won │  168 jobs lost
│ Table: jobs    │
└─────┘

OVERALL CONVERSION: 168 / 1000 = 16.8%

KEY METRICS:
├─ Qualification Rate: 80%
├─ Contact Rate: 70%
├─ Booking Rate: 60%
├─ Win Rate: 50%
└─ Lead-to-Job: 16.8%

CALCULATED FROM:
mv_funnel_by_day_account
```

---

## PII Security Layers

```
┌─────────────────────────────────────────────────────────────────────┐
│                    PII DEFENSE IN DEPTH                              │
└─────────────────────────────────────────────────────────────────────┘

LAYER 1: HASHING (For Lookups)
──────────────────────────────────────────────────────
Phone Number: +1-415-555-1234
         ↓
hash_pii('+14155551234')
         ↓
SHA-256 + Salt ('localfix_salt_2025')
         ↓
phone_hash: a3f8b9c2d1e4...  (64 chars)
         ↓
INDEXED for fast lookup
         ↓
SELECT * FROM lead WHERE phone_hash = hash_pii($phone)


LAYER 2: ENCRYPTION (For Storage)
──────────────────────────────────────────────────────
Phone Number: +1-415-555-1234
         ↓
encrypt_pii('+14155551234', secret_key)
         ↓
AES-256 Symmetric Encryption (pgcrypto)
         ↓
phone_encrypted: U2FsdGVkX1+... (base64)
         ↓
STORED in database
         ↓
decrypt_pii(phone_encrypted, secret_key)
         ↓
+1-415-555-1234 (only when authorized)


LAYER 3: ACCESS CONTROL
──────────────────────────────────────────────────────
Database Roles:
├─ analytics_readonly  → SELECT only (no decrypt)
├─ analytics_writer    → INSERT/UPDATE (no decrypt)
└─ analytics_admin     → Full access + decrypt

Row-Level Security (RLS):
CREATE POLICY lead_isolation ON lead
  FOR SELECT
  USING (selected_provider = current_user_account_id())


LAYER 4: AUDIT LOGGING
──────────────────────────────────────────────────────
CREATE TABLE pii_access_log (
  user_id UUID,
  lead_id UUID,
  action TEXT,  -- 'decrypt_phone', 'decrypt_email'
  accessed_at TIMESTAMPTZ DEFAULT NOW(),
  reason TEXT
)

Logged on every decrypt_pii() call


COMPLETE PII FLOW
──────────────────────────────────────────────────────
Lead Form Submit
         ↓
user_phone: "+14155551234" (plaintext)
         ↓
INSERT INTO lead (
  user_phone,                          -- Legacy (consider deprecating)
  phone_hash = hash_pii(user_phone),   -- For lookups
  phone_encrypted = encrypt_pii(user_phone, key)  -- For storage
)
         ↓
Database Storage:
├─ user_phone: "+14155551234" (plaintext - RLS restricted)
├─ phone_hash: "a3f8b9c2d1e4..." (indexed, searchable)
└─ phone_encrypted: "U2FsdGVkX1+..." (secure storage)
         ▲
         │
Authorized Access:
SELECT
  id,
  user_name,
  decrypt_pii(phone_encrypted) AS phone  -- Audit logged
FROM lead
WHERE phone_hash = hash_pii('+14155551234')

└─> PII Access Log Entry Created
```

---

## ETL Pipeline

```
┌─────────────────────────────────────────────────────────────────────┐
│                      DAILY ETL SCHEDULE                              │
└─────────────────────────────────────────────────────────────────────┘

12:00 AM
│
├─ 12:00 AM - Hourly Dimension Sync (Every hour)
│     ├─ sync_dim_account   (2 min)
│     ├─ sync_dim_geo        (1 min)
│     └─ sync_dim_channel    (1 min)
│
├─ 1:00 AM - Daily Fact ETL (Start)
│     │
│     ├─ 1:00 AM - f_leads_daily (3 min)
│     │     SELECT ... FROM lead
│     │     WHERE DATE(created_at) = yesterday
│     │     GROUP BY date, account, geo, service, channel
│     │
│     ├─ 1:03 AM - f_contact_daily (2 min)
│     │     SELECT ... FROM contact_attempts
│     │     WHERE DATE(contact_timestamp) = yesterday
│     │     GROUP BY date, account, geo, service
│     │
│     ├─ 1:05 AM - f_appointments_daily (2 min)
│     │     SELECT ... FROM appointment
│     │     WHERE DATE(created_at) = yesterday
│     │     GROUP BY date, account, geo, service
│     │
│     ├─ 1:07 AM - f_jobs_daily (2 min)
│     │     SELECT ... FROM jobs
│     │     WHERE DATE(created_at) = yesterday
│     │     GROUP BY date, account, geo, service
│     │
│     ├─ 1:09 AM - f_costs_daily (1 min)
│     │     SELECT ... FROM cost_ledger
│     │     WHERE cost_date = yesterday
│     │     GROUP BY date, account, channel
│     │
│     └─ 1:10 AM - f_attribution (3 min)
│           JOIN leads + jobs + costs
│           Calculate CPQL, CPBJ, ROAS, ROI
│
├─ 2:00 AM - Materialized View Refresh (Start)
│     │
│     ├─ 2:00 AM - mv_funnel_by_day_account (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:01 AM - mv_unit_economics_by_source (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:02 AM - mv_speed_to_lead_distribution (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:03 AM - mv_service_performance_by_geo (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:04 AM - mv_account_performance_summary (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:05 AM - mv_lead_quality_metrics (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     ├─ 2:06 AM - mv_contact_performance (30 sec)
│     │     REFRESH MATERIALIZED VIEW CONCURRENTLY
│     │
│     └─ 2:07 AM - mv_revenue_attribution_by_channel (30 sec)
│           REFRESH MATERIALIZED VIEW CONCURRENTLY
│
└─ 2:10 AM - ETL Complete
      │
      └─ Send Success Notification (Slack)


ERROR HANDLING
──────────────────────────────────────────────────────
ETL Job Fails
      ├─ Log error to system_metrics table
      ├─ Send alert to Slack (#engineering-alerts)
      ├─ Retry after 15 minutes
      └─ If retry fails, page on-call engineer


MONITORING QUERIES
──────────────────────────────────────────────────────
-- Check last ETL run time
SELECT
  'f_leads_daily' AS table_name,
  MAX(aggregated_at) AS last_run,
  NOW() - MAX(aggregated_at) AS age
FROM f_leads_daily;

-- Check materialized view freshness
SELECT
  matviewname,
  last_refresh,
  NOW() - last_refresh AS age
FROM pg_matviews
WHERE schemaname = 'public';
```

---

## Appendix: Query Performance Comparison

```
QUERY: Get funnel metrics for last 30 days by account

┌─────────────────────────────────────────────────────────────────────┐
│                    WITHOUT MATERIALIZED VIEW                         │
└─────────────────────────────────────────────────────────────────────┘

SELECT
  l.selected_provider,
  COUNT(DISTINCT l.id) AS leads,
  COUNT(DISTINCT CASE WHEN lq.is_qualified THEN l.id END) AS qualified,
  COUNT(DISTINCT a.id) AS appointments,
  COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END) AS won
FROM lead l
LEFT JOIN lead_qualification lq ON lq.lead_id = l.id
LEFT JOIN appointment a ON a.lead_id = l.id
LEFT JOIN jobs j ON j.lead_id = l.id
WHERE l.created_at >= NOW() - INTERVAL '30 days'
GROUP BY l.selected_provider

Performance:
├─ Full table scan on lead (100K rows)
├─ Multiple LEFT JOINs
├─ Aggregation on the fly
└─ Response Time: ~3-5 seconds ❌


┌─────────────────────────────────────────────────────────────────────┐
│                     WITH MATERIALIZED VIEW                           │
└─────────────────────────────────────────────────────────────────────┘

SELECT
  account_id,
  account_name,
  SUM(leads_submitted) AS leads,
  SUM(leads_qualified) AS qualified,
  SUM(appointments_booked) AS appointments,
  SUM(jobs_won) AS won
FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY account_id, account_name

Performance:
├─ Index scan on date_actual (30 rows)
├─ Pre-aggregated data
├─ Simple SUM aggregation
└─ Response Time: ~50-100ms ✅

SPEEDUP: 30-60x faster!
```

---

**End of Diagrams**

---

**System Architect:** Winston 🏗️
**Date:** 2025-10-28
