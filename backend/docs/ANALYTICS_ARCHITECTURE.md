# LocalFix.ai Analytics Architecture

**Version:** 1.0
**Last Updated:** 2025-10-28
**Author:** Winston (System Architect)

---

## Executive Summary

This document describes the complete analytics architecture for LocalFix.ai, including OLTP event tracking, data warehouse design, and PII security strategy. The system enables comprehensive funnel analysis, unit economics tracking, and ROI attribution across the entire lead-to-job lifecycle.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Principles](#architecture-principles)
3. [OLTP Schema Design](#oltp-schema-design)
4. [Analytics Warehouse (Star Schema)](#analytics-warehouse-star-schema)
5. [PII Security Strategy](#pii-security-strategy)
6. [Event Schema & Ingestion](#event-schema--ingestion)
7. [Materialized Views](#materialized-views)
8. [Data Flow & ETL](#data-flow--etl)
9. [Query Patterns](#query-patterns)
10. [Performance Considerations](#performance-considerations)
11. [Security & Compliance](#security--compliance)
12. [Operational Procedures](#operational-procedures)

---

## System Overview

### Purpose

The LocalFix.ai analytics system tracks the complete lead lifecycle from submission through job completion, enabling:

- **Funnel Analysis**: Conversion rates at each stage (Lead → Qualified → Contact → Appointment → Job Won)
- **Unit Economics**: CPQL, CPBJ, ROAS, ROI by marketing source
- **Speed-to-Lead**: Contact timing and SLA compliance
- **Attribution**: Multi-touch attribution for revenue and cost tracking
- **Service Performance**: Geographic and service category analysis

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER                         │
│  (Next.js Dashboard, API Routes, Background Workers)            │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 │ Events (lead_submitted, contact_attempt, etc.)
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                     EVENT INGESTION LAYER                        │
│                   analytics_event_stream                         │
│         (Idempotent event log with deduplication)               │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 │ Event Processing
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                         OLTP LAYER                               │
│  leads | lead_qualification | contact_attempts                  │
│  appointments | jobs | cost_ledger                              │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 │ ETL / Aggregation (Daily)
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                    DATA WAREHOUSE LAYER                          │
│  Dimensions: account, geo, service, channel, date               │
│  Facts: leads_daily, contact_daily, appointments_daily,         │
│         jobs_daily, costs_daily, attribution                    │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 │ Pre-aggregation
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                   MATERIALIZED VIEWS LAYER                       │
│  mv_funnel_by_day_account                                       │
│  mv_unit_economics_by_source                                    │
│  mv_speed_to_lead_distribution                                  │
│  mv_service_performance_by_geo                                  │
│  mv_account_performance_summary                                 │
│  mv_lead_quality_metrics                                        │
│  mv_contact_performance                                         │
│  mv_revenue_attribution_by_channel                              │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 │ Fast queries (<100ms)
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                      ANALYTICS DASHBOARD                         │
│  (Provider Performance, Funnel Metrics, ROI Tracking)           │
└─────────────────────────────────────────────────────────────────┘
```

---

## Architecture Principles

### 1. Event Sourcing for Lifecycle Tracking

All significant state changes emit canonical events that flow through an immutable event log (`analytics_event_stream`). This provides:

- **Auditability**: Complete history of all actions
- **Replayability**: Ability to rebuild analytics from events
- **Idempotency**: Events deduplicated by `event_id`

### 2. Separation of OLTP and Analytics

- **OLTP tables**: Optimized for transactional workloads (writes, updates, point queries)
- **Analytics warehouse**: Optimized for analytical queries (aggregations, time-series, multi-dimensional analysis)

### 3. Star Schema for Analytics

Dimension tables (account, geo, service, channel, date) joined to fact tables containing metrics. This enables:

- **Fast joins**: Small dimension tables with surrogate keys
- **Flexible slicing**: Query by any dimension combination
- **Scalability**: Facts partition by date, dimensions slowly changing

### 4. Materialized Views for Performance

Pre-compute expensive aggregations into materialized views refreshed on a schedule. Provides sub-100ms query performance for dashboards.

### 5. PII Encryption by Default

All personally identifiable information (phone, email) encrypted at rest using AES-256. Hashed versions stored for lookups without decryption.

---

## OLTP Schema Design

### Core Tables

#### 1. `lead` (Enhanced)

Primary table for lead tracking with PII protection.

**Key Columns:**
- `id`: Primary key (UUID)
- `user_name`, `user_email`, `user_phone`: Original PII columns (consider deprecating)
- `phone_hash`, `email_hash`: SHA-256 hashes for lookup
- `phone_encrypted`, `email_encrypted`: AES-256 encrypted PII
- `category`, `zip`: Service and location
- `status`: Current lead state (HeldA, OfferB, HeldB, Booked, Completed, Lost)
- `selected_provider`: Assigned provider UUID
- `event_id`: Correlation ID for event tracking
- `submitted_timestamp`, `qualified_timestamp`, `first_contact_timestamp`: Lifecycle timestamps

**Indexes:**
- B-tree: `status`, `category`, `zip`, `selected_provider`, `territory_id`, `created_at`
- Hash: `phone_hash`, `email_hash`

**Design Rationale:**
- PII columns separated (plaintext vs hashed vs encrypted) for defense-in-depth
- Status field denormalized for fast filtering
- Lifecycle timestamps enable funnel analysis without joins

#### 2. `lead_qualification`

Tracks qualification logic and source attribution.

**Key Columns:**
- `lead_id`: Foreign key to `lead` (one-to-one)
- `is_qualified`: Boolean qualification result
- `is_spam`, `spam_score`, `spam_reason`: Spam detection
- `geo_validated`, `service_validated`: Validation checks
- `lead_score` (0-100), `lead_priority`: Scoring and prioritization
- `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`: Attribution
- `device_type`, `browser`, `ip_address`: Device context

**Indexes:**
- `lead_id` (unique), `is_qualified`, `lead_priority`, `utm_source`, `utm_campaign`

**Design Rationale:**
- Separate table keeps lead table clean
- Enables complex qualification logic without cluttering core schema
- UTM tracking for attribution analysis

#### 3. `contact_attempts`

All contact attempts to leads.

**Key Columns:**
- `lead_id`, `provider_id`: Foreign keys
- `contact_method`: phone, sms, email, automated_call
- `contact_status`: attempted, connected, voicemail, no_answer, bounced, failed
- `contact_timestamp`: When contact occurred
- `is_first_contact`: Boolean flag for first touch
- `time_since_lead_submitted_minutes`: Speed-to-lead metric
- `lead_responded`, `response_timestamp`: Response tracking

**Indexes:**
- `lead_id`, `provider_id`, `contact_timestamp`, `is_first_contact`, `time_since_lead_submitted_minutes`

**Design Rationale:**
- Captures every contact attempt for speed-to-lead analysis
- `time_since_lead_submitted_minutes` denormalized for performance (calculated on insert)
- Supports multi-channel contact tracking

#### 4. `appointments` (Enhanced)

Appointment scheduling with outcome tracking.

**Key Columns:**
- `lead_id`, `provider_id`: Foreign keys
- `start_time`, `end_time`: Appointment window
- `visit_type`: OnSite, Virtual
- `status`: Pending, Confirmed, Cancelled, Completed
- `source_selection`: primary, backup (A/B position)
- `event_id`, `booked_timestamp`: Event tracking
- `no_show`, `no_show_reason`: No-show tracking

**Indexes:**
- `lead_id`, `provider_id`, `start_time`, `status`

**Design Rationale:**
- Enhanced with event tracking and no-show fields
- `source_selection` tracks A vs B provider position for conversion analysis

#### 5. `jobs`

Job lifecycle from booking to won/lost.

**Key Columns:**
- `lead_id` (unique), `appointment_id`, `provider_id`: Foreign keys
- `job_status`: scheduled, in_progress, completed, cancelled, no_show, won, lost
- `job_type`: emergency, standard, consultation
- `estimated_value`, `actual_value`, `deposit_amount`: Financial tracking
- `scheduled_at`, `started_at`, `completed_at`: Timing
- `won_at`, `lost_at`, `lost_reason`, `lost_reason_category`: Outcome
- `customer_rating`, `customer_feedback`: Satisfaction

**Indexes:**
- `lead_id` (unique), `provider_id`, `job_status`, `won_at`, `lost_at`, `completed_at`

**Design Rationale:**
- One-to-one with lead (single job per lead)
- Lost reason categorization enables trend analysis
- Separate won/lost timestamps for funnel timing

#### 6. `cost_ledger`

Marketing and operational costs.

**Key Columns:**
- `cost_date`: Date of cost (for daily aggregation)
- `account_id`: Provider account (NULL for platform costs)
- `channel`, `campaign_name`, `ad_group`, `keyword`: Channel attribution
- `cost_type`: cpc, cpm, flat_fee, commission, operational
- `cost_amount`, `currency`: Cost tracking
- `impressions`, `clicks`: Channel metrics
- `leads_attributed`, `jobs_attributed`, `revenue_attributed`: Attribution

**Indexes:**
- `cost_date`, `account_id`, `channel`, `campaign_name`

**Design Rationale:**
- Daily granularity (not per-click) for scalability
- Attribution fields enable ROAS/ROI calculation
- Supports both account-level and platform-level costs

#### 7. `analytics_event_stream`

Immutable event log for ingestion.

**Key Columns:**
- `event_id`: Unique event identifier (for idempotency)
- `event_type`: lead_submitted, lead_qualified, contact_attempt, appointment_booked, job_won, job_lost
- `event_timestamp`: When event occurred (client-reported)
- `lead_id`, `provider_id`, `account_id`: Entity references
- `event_data`: JSONB payload (flexible schema)
- `processed`, `processed_at`, `processing_error`: Processing state

**Indexes:**
- `event_id` (unique), `event_type`, `event_timestamp`, `processed`

**Design Rationale:**
- Immutable append-only log
- `event_id` enables idempotent processing (duplicate events ignored)
- `processed` flag supports incremental ETL
- JSONB payload allows schema evolution

---

## Analytics Warehouse (Star Schema)

### Dimension Tables

Slowly changing dimensions (SCD Type 1 - overwrite on change).

#### `dim_account`

Provider organization dimension.

**Columns:** `account_key` (surrogate PK), `account_id` (natural key), `account_name`, `account_type`, `categories[]`, `service_areas[]`, `first_seen_date`, `is_active`

#### `dim_geo`

Geographic dimension.

**Columns:** `geo_key` (surrogate PK), `zip_code` (natural key), `city`, `state`, `state_code`, `county`, `region`, `metro_area`, `timezone`

#### `dim_service`

Service category dimension.

**Columns:** `service_key` (surrogate PK), `service_category` (natural key), `service_display_name`, `service_group`, `is_emergency_eligible`, `avg_job_value`

#### `dim_channel`

Marketing channel dimension.

**Columns:** `channel_key` (surrogate PK), `channel_name`, `channel_type`, `campaign_name`, `utm_source`, `utm_medium`, `utm_campaign`, `is_active`

#### `dim_date`

Date dimension (pre-populated 2024-2026).

**Columns:** `date_key` (YYYYMMDD integer), `date_actual`, `day_of_week`, `day_of_week_name`, `day_of_month`, `day_of_year`, `week_of_year`, `month`, `month_name`, `quarter`, `year`, `is_weekend`, `is_holiday`, `fiscal_year`, `fiscal_quarter`

### Fact Tables

Daily aggregated metrics (grain: one row per day per dimension combination).

#### `f_leads_daily`

**Grain:** date × account × geo × service × channel

**Measures:**
- `leads_submitted`, `leads_qualified`, `leads_spam`, `leads_unqualified`
- `avg_lead_score`, `high_priority_leads`

#### `f_contact_daily`

**Grain:** date × account × geo × service

**Measures:**
- `total_contact_attempts`, `first_contact_attempts`, `contacts_connected`, `contacts_voicemail`, `contacts_no_answer`
- `speed_to_lead_p50`, `speed_to_lead_p90`, `speed_to_lead_avg`, `speed_to_lead_min`, `speed_to_lead_max`
- `leads_responded`, `response_rate`

#### `f_appointments_daily`

**Grain:** date × account × geo × service

**Measures:**
- `appointments_booked`, `appointments_confirmed`, `appointments_completed`, `appointments_cancelled`, `appointments_no_show`
- `leads_to_appointments` (conversion rate), `no_show_rate`

#### `f_jobs_daily`

**Grain:** date × account × geo × service

**Measures:**
- `jobs_scheduled`, `jobs_in_progress`, `jobs_completed`, `jobs_won`, `jobs_lost`
- `total_estimated_value`, `total_actual_value`, `total_revenue`
- `win_rate`, `avg_job_value`
- `lost_price`, `lost_timing`, `lost_competitor`, `lost_no_response`, `lost_unqualified`, `lost_other` (lost reason breakdown)

#### `f_costs_daily`

**Grain:** date × account × channel

**Measures:**
- `total_cost`, `total_impressions`, `total_clicks`
- `cpc`, `cpm`, `ctr` (calculated metrics)

#### `f_attribution`

**Grain:** date × account × channel × geo × service

**Measures:**
- `attributed_leads`, `attributed_qualified_leads`, `attributed_appointments`, `attributed_jobs_won`
- `attributed_revenue`, `attributed_cost`
- `cpql`, `cpbj`, `roas`, `roi` (calculated unit economics)

---

## PII Security Strategy

### Approach: Defense in Depth

LocalFix.ai uses a multi-layered approach to PII protection:

1. **Hashing for Lookups** (SHA-256 with salt)
2. **Encryption at Rest** (AES-256 via pgcrypto)
3. **Access Control** (row-level security in future)
4. **Audit Logging** (track PII access)

### Implementation

#### Hashing (Deterministic)

```sql
CREATE FUNCTION hash_pii(pii_value TEXT) RETURNS TEXT AS $$
BEGIN
  RETURN encode(digest(pii_value || 'localfix_salt_2025', 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql IMMUTABLE;
```

**Usage:**
- Search leads by phone: `WHERE phone_hash = hash_pii('+14155551234')`
- No decryption needed for lookups
- Salt prevents rainbow table attacks

**Trade-offs:**
- ✅ Fast lookups without decryption
- ✅ Prevents accidental PII exposure in logs
- ⚠️ Deterministic (same input = same hash, enables frequency analysis)

#### Encryption (Non-deterministic)

```sql
CREATE FUNCTION encrypt_pii(pii_value TEXT, secret_key TEXT) RETURNS TEXT AS $$
BEGIN
  RETURN encode(pgp_sym_encrypt(pii_value, secret_key), 'base64');
END;
$$ LANGUAGE plpgsql;
```

**Usage:**
- Store: `phone_encrypted = encrypt_pii(user_phone, key)`
- Retrieve: `decrypt_pii(phone_encrypted, key)`

**Trade-offs:**
- ✅ Strong encryption (AES-256)
- ✅ Non-deterministic (same input produces different ciphertext)
- ⚠️ Requires decryption for display
- ⚠️ Key management critical

### Key Management Strategy

**Current (MVP):**
- Hardcoded key in function (NOT PRODUCTION SAFE)
- Salt in function code

**Production Recommendation:**
- **External Key Management**: AWS KMS, Google Cloud KMS, HashiCorp Vault
- **Key Rotation**: Rotate encryption keys quarterly
- **Separate Keys**: Different keys for phone vs email
- **Access Logging**: Log all PII decryption operations

### Schema Design

```sql
ALTER TABLE lead
  ADD COLUMN phone_hash TEXT,         -- For lookups
  ADD COLUMN email_hash TEXT,         -- For lookups
  ADD COLUMN phone_encrypted TEXT,    -- For storage
  ADD COLUMN email_encrypted TEXT;    -- For storage

CREATE INDEX idx_lead_phone_hash ON lead(phone_hash);
CREATE INDEX idx_lead_email_hash ON lead(email_hash);
```

**Migration Path:**
1. Add new columns
2. Backfill hashes/encrypted values from plaintext
3. Verify integrity
4. Drop plaintext columns (or restrict access via RLS)

### Compliance Considerations

- **GDPR Right to Erasure**: Support cryptographic erasure (delete encryption key)
- **CCPA Data Access**: Provide decryption on user request
- **HIPAA**: Encryption at rest + access logging satisfies requirements
- **PCI DSS**: Not applicable (no credit card storage)

---

## Event Schema & Ingestion

### Canonical Events

Five core events track the lead lifecycle:

#### 1. `lead_submitted`

**Trigger:** Consumer submits lead form

**Payload:**
```json
{
  "event_type": "lead_submitted",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-28T18:05:23Z",
  "lead_id": "uuid",
  "event_data": {
    "category": "plumbing",
    "zip": "94102",
    "project_summary": "Leaking kitchen faucet",
    "utm_source": "google",
    "utm_medium": "cpc",
    "utm_campaign": "plumbing_emergency",
    "device_type": "mobile",
    "ip_address": "192.168.1.1"
  }
}
```

#### 2. `lead_qualified`

**Trigger:** Lead passes qualification checks

**Payload:**
```json
{
  "event_type": "lead_qualified",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-28T18:05:25Z",
  "lead_id": "uuid",
  "event_data": {
    "is_qualified": true,
    "spam_score": 0.05,
    "lead_score": 85,
    "lead_priority": "high",
    "geo_validated": true,
    "service_validated": true
  }
}
```

#### 3. `contact_attempt`

**Trigger:** Provider attempts to contact lead

**Payload:**
```json
{
  "event_type": "contact_attempt",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-28T18:08:00Z",
  "lead_id": "uuid",
  "provider_id": "uuid",
  "event_data": {
    "contact_method": "phone",
    "contact_status": "connected",
    "is_first_contact": true,
    "time_since_lead_submitted_minutes": 3,
    "contact_duration_seconds": 180
  }
}
```

#### 4. `appointment_booked`

**Trigger:** Appointment scheduled

**Payload:**
```json
{
  "event_type": "appointment_booked",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-28T18:10:00Z",
  "lead_id": "uuid",
  "provider_id": "uuid",
  "appointment_id": "uuid",
  "event_data": {
    "start_time": "2025-10-29T14:00:00Z",
    "visit_type": "OnSite",
    "source_selection": "primary"
  }
}
```

#### 5. `job_won` / `job_lost`

**Trigger:** Job outcome determined

**Payload (won):**
```json
{
  "event_type": "job_won",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-29T16:30:00Z",
  "lead_id": "uuid",
  "provider_id": "uuid",
  "job_id": "uuid",
  "event_data": {
    "actual_value": 450.00,
    "customer_rating": 5
  }
}
```

**Payload (lost):**
```json
{
  "event_type": "job_lost",
  "event_id": "uuid-v4",
  "event_timestamp": "2025-10-29T15:00:00Z",
  "lead_id": "uuid",
  "provider_id": "uuid",
  "job_id": "uuid",
  "event_data": {
    "lost_reason": "Customer chose competitor with lower price",
    "lost_reason_category": "price"
  }
}
```

### Event Ingestion Flow

```
1. API/Worker emits event
   ↓
2. Insert into analytics_event_stream (with event_id for idempotency)
   ↓
3. Background worker processes unprocessed events (WHERE processed = false)
   ↓
4. Update OLTP tables (lead, contact_attempts, jobs, etc.)
   ↓
5. Mark event as processed (UPDATE analytics_event_stream SET processed = true)
   ↓
6. ETL aggregates OLTP → Warehouse (daily batch)
   ↓
7. Refresh materialized views (scheduled)
```

### Idempotency Guarantee

```sql
INSERT INTO analytics_event_stream (event_id, event_type, event_timestamp, event_data)
VALUES ($1, $2, $3, $4)
ON CONFLICT (event_id) DO NOTHING;
```

Duplicate events are silently ignored, ensuring exactly-once semantics.

---

## Materialized Views

### Core Views (Created in Migration 009)

#### 1. `mv_funnel_by_day_account`

**Purpose:** Daily funnel conversion metrics per account

**Columns:**
- `date_actual`, `account_id`, `account_name`
- `leads_submitted`, `leads_qualified`, `leads_contacted`, `appointments_booked`, `jobs_won`
- `qualified_rate`, `contact_rate`, `booking_rate`, `win_rate`, `overall_conversion`
- `speed_to_lead_median`, `speed_to_lead_p90`

**Query Pattern:**
```sql
SELECT * FROM mv_funnel_by_day_account
WHERE account_id = 'uuid'
  AND date_actual >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date_actual DESC;
```

#### 2. `mv_unit_economics_by_source`

**Purpose:** Unit economics (CPQL, CPBJ, ROAS, ROI) by marketing source

**Columns:**
- `date_actual`, `account_id`, `channel_name`, `campaign_name`, `utm_source`
- `total_leads`, `qualified_leads`, `appointments`, `jobs_won`
- `total_cost`, `total_revenue`
- `cpql`, `cpbj`, `roas`, `roi`

**Query Pattern:**
```sql
SELECT channel_name, SUM(total_revenue), AVG(roas)
FROM mv_unit_economics_by_source
WHERE date_actual >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY channel_name
ORDER BY SUM(total_revenue) DESC;
```

#### 3. `mv_speed_to_lead_distribution`

**Purpose:** Speed-to-lead percentiles and SLA compliance

**Columns:**
- `date_actual`, `account_id`, `account_name`
- `stl_min`, `stl_p25`, `stl_p50`, `stl_p75`, `stl_p90`, `stl_max`, `stl_avg`
- `total_contacts`, `first_contacts`
- `meets_p50_sla` (5 min target), `meets_max_sla` (15 min target)

**Query Pattern:**
```sql
SELECT account_name, stl_p50, meets_p50_sla
FROM mv_speed_to_lead_distribution
WHERE date_actual >= CURRENT_DATE - INTERVAL '7 days'
ORDER BY stl_p50 ASC;
```

### Additional Views (Created in Migration 010)

#### 4. `mv_service_performance_by_geo`

**Purpose:** Service category performance by metro area

**Columns:**
- `service_category`, `service_display_name`, `state_code`, `metro_area`, `region`
- `total_leads`, `qualified_leads`, `appointments_booked`, `jobs_won`
- `qualification_rate`, `win_rate`
- `total_revenue`, `avg_revenue_per_job`

#### 5. `mv_account_performance_summary`

**Purpose:** Account health dashboard with lifetime and recent metrics

**Columns:**
- `account_id`, `account_name`, `account_type`, `first_seen_date`
- `lifetime_*` (leads, revenue, jobs, etc.)
- `*_l30d` (last 30 days metrics)
- Conversion rates, averages, activity tracking

#### 6. `mv_lead_quality_metrics`

**Purpose:** Daily lead quality trends with spam detection

**Columns:**
- `date_actual`, `total_leads`, `qualified_leads`, `spam_leads`
- `avg_lead_score`, `median_lead_score`, `avg_spam_score`
- Priority distribution (urgent, high, medium, low)
- Validation metrics, conversion rates

#### 7. `mv_contact_performance`

**Purpose:** Contact method effectiveness and timing

**Columns:**
- `account_id`, `date_actual`
- Contact attempts by method (phone, sms, email)
- Outcomes (connected, voicemail, no_answer)
- Speed-to-lead metrics, SLA compliance
- Connection/response rates

#### 8. `mv_revenue_attribution_by_channel`

**Purpose:** Monthly revenue attribution with full funnel

**Columns:**
- `year`, `month`, `channel_name`, `channel_type`, `utm_source`, `utm_campaign`
- Volume metrics (leads, qualified, appointments, jobs won)
- Financial metrics (cost, revenue, profit)
- Unit economics (CPQL, CPBJ, ROAS, ROI)
- Efficiency metrics (qualification rate, win rate)

### Refresh Strategy

**Scheduled Refresh (pg_cron or external scheduler):**
```sql
-- Run daily at 2 AM
SELECT cron.schedule('refresh-analytics', '0 2 * * *', 'SELECT scheduled_analytics_refresh()');
```

**Manual Refresh:**
```sql
SELECT * FROM refresh_all_analytics_views();
```

**Concurrency:**
- All views use `REFRESH MATERIALIZED VIEW CONCURRENTLY`
- Requires unique indexes on views
- Allows queries during refresh (no locking)

---

## Data Flow & ETL

### Daily ETL Pipeline

```
OLTP Tables (Real-time)
  ↓
  ↓ [ETL Job - Daily 1 AM]
  ↓
Fact Tables (Aggregated Daily)
  ↓
  ↓ [Refresh Job - Daily 2 AM]
  ↓
Materialized Views (Pre-computed)
  ↓
  ↓ [Dashboard Queries - <100ms]
  ↓
Analytics Dashboard
```

### ETL Logic (Pseudocode)

```sql
-- Example: f_leads_daily ETL
INSERT INTO f_leads_daily (date_key, account_key, geo_key, service_key, channel_key, ...)
SELECT
  TO_CHAR(l.created_at, 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dg.geo_key,
  ds.service_key,
  dc.channel_key,
  COUNT(*) AS leads_submitted,
  COUNT(*) FILTER (WHERE lq.is_qualified = true) AS leads_qualified,
  COUNT(*) FILTER (WHERE lq.is_spam = true) AS leads_spam,
  AVG(lq.lead_score) AS avg_lead_score,
  COUNT(*) FILTER (WHERE lq.lead_priority IN ('high', 'urgent')) AS high_priority_leads
FROM lead l
LEFT JOIN lead_qualification lq ON lq.lead_id = l.id
LEFT JOIN dim_account da ON da.account_id = l.selected_provider
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
LEFT JOIN dim_channel dc ON
  dc.utm_source = lq.utm_source AND
  dc.utm_medium = lq.utm_medium AND
  dc.utm_campaign = lq.utm_campaign
WHERE DATE(l.created_at) = CURRENT_DATE - INTERVAL '1 day'
GROUP BY date_key, da.account_key, dg.geo_key, ds.service_key, dc.channel_key
ON CONFLICT (date_key, account_key, geo_key, service_key, channel_key) DO UPDATE SET
  leads_submitted = EXCLUDED.leads_submitted,
  leads_qualified = EXCLUDED.leads_qualified,
  ...
;
```

### Incremental Processing

- **Event Stream**: Process only unprocessed events (`WHERE processed = false`)
- **Daily Facts**: Upsert logic (ON CONFLICT DO UPDATE) for idempotency
- **Materialized Views**: Full refresh (small enough for complete rebuild)

---

## Query Patterns

### Pattern 1: Funnel Analysis

**Question:** What's our conversion funnel for the last 30 days?

```sql
SELECT
  SUM(leads_submitted) AS leads,
  SUM(leads_qualified) AS qualified,
  SUM(leads_contacted) AS contacted,
  SUM(appointments_booked) AS appointments,
  SUM(jobs_won) AS won,
  ROUND(AVG(qualified_rate), 2) AS qual_rate,
  ROUND(AVG(contact_rate), 2) AS contact_rate,
  ROUND(AVG(booking_rate), 2) AS booking_rate,
  ROUND(AVG(win_rate), 2) AS win_rate
FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days';
```

### Pattern 2: ROI by Channel

**Question:** Which marketing channels have the best ROI?

```sql
SELECT
  channel_name,
  channel_type,
  SUM(total_revenue) AS revenue,
  SUM(total_cost) AS cost,
  SUM(total_revenue) - SUM(total_cost) AS profit,
  ROUND(AVG(roi), 2) AS avg_roi,
  ROUND(AVG(cpql), 2) AS avg_cpql
FROM mv_unit_economics_by_source
WHERE date_actual >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY channel_name, channel_type
HAVING SUM(total_cost) > 100
ORDER BY profit DESC;
```

### Pattern 3: Account Health

**Question:** Which accounts are at risk (declining activity)?

```sql
SELECT
  account_name,
  lifetime_revenue,
  revenue_l30d,
  days_since_last_lead,
  CASE
    WHEN days_since_last_lead <= 7 THEN 'Active'
    WHEN days_since_last_lead <= 30 THEN 'Low Activity'
    ELSE 'At Risk'
  END AS health_status
FROM mv_account_performance_summary
WHERE lifetime_revenue > 1000
ORDER BY days_since_last_lead DESC;
```

### Pattern 4: Speed-to-Lead Compliance

**Question:** Are we meeting our 5-minute median SLA?

```sql
SELECT
  account_name,
  stl_p50 AS median_minutes,
  meets_p50_sla,
  total_contacts
FROM mv_speed_to_lead_distribution
WHERE date_actual >= CURRENT_DATE - INTERVAL '7 days'
  AND total_contacts >= 10
ORDER BY stl_p50 DESC;
```

### Pattern 5: Geographic Expansion

**Question:** Which markets have high demand but limited supply?

```sql
SELECT
  state_code,
  metro_area,
  COUNT(DISTINCT service_category) AS services_offered,
  SUM(total_leads) AS total_demand,
  SUM(total_revenue) AS revenue_potential
FROM mv_service_performance_by_geo
GROUP BY state_code, metro_area
HAVING SUM(total_leads) >= 50
  AND COUNT(DISTINCT service_category) < 5
ORDER BY revenue_potential DESC;
```

---

## Performance Considerations

### Indexing Strategy

**OLTP Tables:**
- B-tree indexes on foreign keys, status fields, timestamps
- Partial indexes for common filters (e.g., `WHERE status = 'Booked'`)
- GIN indexes on JSONB columns

**Fact Tables:**
- Composite indexes on (date_key, account_key) for common slices
- Covering indexes for frequently queried metrics

**Materialized Views:**
- Unique indexes required for CONCURRENT refresh
- Additional indexes on commonly filtered columns (date, account)

### Partitioning Strategy

**Current:** No partitioning (suitable for <10M rows per table)

**Future (when fact tables exceed 10M rows):**
- Partition fact tables by `date_key` (monthly or quarterly)
- Partition OLTP tables by `created_at` (yearly)
- Use declarative partitioning (PostgreSQL 10+)

### Query Optimization

**Dashboard Queries:**
- Target <100ms response time
- Use materialized views (pre-aggregated)
- Limit date ranges (default: last 30 days)
- Add pagination for large result sets

**ETL Queries:**
- Run during low-traffic hours (1-3 AM)
- Use bulk inserts with ON CONFLICT
- Process in batches (1000-10000 rows)
- Monitor with pg_stat_statements

### Caching Strategy

**Application Layer:**
- Cache materialized view queries (Redis, 5-minute TTL)
- Invalidate cache on view refresh

**Database Layer:**
- Shared buffers: 25% of RAM
- Effective cache size: 75% of RAM
- Work mem: 64MB per query

---

## Security & Compliance

### Access Control

**Current:** Database-level roles

**Roles:**
- `analytics_readonly`: SELECT on all analytics tables/views
- `analytics_writer`: INSERT/UPDATE on OLTP tables
- `analytics_admin`: Full access

**Future:** Row-level security (RLS)
```sql
-- Only allow providers to see their own data
CREATE POLICY account_isolation ON f_leads_daily
  FOR SELECT
  USING (account_key = (SELECT account_key FROM dim_account WHERE account_id = current_setting('app.current_account_id')::UUID));
```

### Audit Logging

**PII Access:**
- Log all calls to `decrypt_pii()` function
- Include: user_id, timestamp, lead_id, reason

**Data Modifications:**
- Use PostgreSQL audit extension (pgAudit)
- Log: INSERT/UPDATE/DELETE on OLTP tables

### Data Retention

**OLTP Tables:**
- Retain indefinitely (archive after 2 years)

**Event Stream:**
- Retain 90 days (archive to S3/GCS after)

**Fact Tables:**
- Retain 3 years (legal requirement)

**Materialized Views:**
- Rebuild on refresh (no retention policy)

### Compliance Checklist

- [ ] GDPR Right to Erasure (implement PII deletion workflow)
- [ ] CCPA Data Access (implement PII export API)
- [ ] SOC 2 (audit logging, encryption at rest)
- [ ] HIPAA (not applicable, no health data)
- [ ] PCI DSS (not applicable, no card storage)

---

## Operational Procedures

### Daily Operations

**1. Monitor Event Processing**
```sql
-- Check for unprocessed events older than 1 hour
SELECT COUNT(*) FROM analytics_event_stream
WHERE processed = false
  AND created_at < NOW() - INTERVAL '1 hour';
```

**2. Monitor ETL Jobs**
```sql
-- Check last fact table update
SELECT
  'f_leads_daily' AS table_name,
  MAX(aggregated_at) AS last_update,
  NOW() - MAX(aggregated_at) AS age
FROM f_leads_daily;
```

**3. Monitor View Freshness**
```sql
-- Check materialized view age (should refresh daily)
SELECT
  schemaname,
  matviewname,
  last_refresh,
  NOW() - last_refresh AS age
FROM pg_matviews
WHERE schemaname = 'public'
  AND matviewname LIKE 'mv_%';
```

### Weekly Operations

**1. Analyze Tables**
```sql
ANALYZE lead, lead_qualification, contact_attempts, appointments, jobs, cost_ledger;
```

**2. Check Index Bloat**
```sql
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 20;
```

**3. Review Slow Queries**
```sql
SELECT
  query,
  calls,
  total_time / 1000 AS total_seconds,
  mean_time AS avg_ms
FROM pg_stat_statements
WHERE query LIKE '%mv_%'
ORDER BY total_time DESC
LIMIT 20;
```

### Monthly Operations

**1. Vacuum Full (if needed)**
```sql
VACUUM FULL ANALYZE lead, contact_attempts, jobs;
```

**2. Reindex (if bloat detected)**
```sql
REINDEX TABLE CONCURRENTLY lead;
```

**3. Archive Old Data**
```sql
-- Archive event stream older than 90 days
DELETE FROM analytics_event_stream
WHERE created_at < NOW() - INTERVAL '90 days'
  AND processed = true;
```

### Disaster Recovery

**Backup Strategy:**
- **Daily:** Full pg_dump of entire database
- **Hourly:** WAL archiving for point-in-time recovery
- **Retention:** 30 days daily, 12 months monthly

**Recovery Procedure:**
1. Restore latest daily backup
2. Replay WAL logs to desired point in time
3. Rebuild materialized views: `SELECT scheduled_analytics_refresh();`
4. Verify data integrity: run test queries

---

## Appendix: Migration Files

### Migration 008: OLTP Schema
**File:** `/Users/abmccull/Desktop/localfix.ai/backend/migrations/008_analytics_oltp_schema.sql`

**Contents:**
- lead_qualification table
- contact_attempts table
- jobs table
- cost_ledger table
- analytics_event_stream table
- Enhanced lead/appointment tables
- Indexes, triggers, comments

### Migration 009: Warehouse Schema
**File:** `/Users/abmccull/Desktop/localfix.ai/backend/migrations/009_analytics_warehouse_schema.sql`

**Contents:**
- Dimension tables (account, geo, service, channel, date)
- Fact tables (leads_daily, contact_daily, appointments_daily, jobs_daily, costs_daily, attribution)
- Initial materialized views (funnel, unit economics, speed-to-lead)
- Indexes, triggers, comments

### Migration 010: Materialized Views
**File:** `/Users/abmccull/Desktop/localfix.ai/backend/migrations/010_materialized_views.sql`

**Contents:**
- PII encryption/hashing functions
- Additional materialized views (service performance, account summary, lead quality, contact performance, revenue attribution)
- Refresh functions
- Example queries
- PII testing

---

## Revision History

| Version | Date       | Author   | Changes                          |
|---------|------------|----------|----------------------------------|
| 1.0     | 2025-10-28 | Winston  | Initial architecture document    |

---

**End of Document**
