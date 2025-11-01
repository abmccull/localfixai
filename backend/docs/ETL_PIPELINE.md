# ETL Pipeline Documentation

## Overview

The LocalFix.ai ETL (Extract, Transform, Load) pipeline processes events and populates the analytics warehouse for comprehensive reporting and dashboards. The pipeline is designed to be:

- **Idempotent**: Safe to re-run without duplicating data
- **Fault-tolerant**: Handles errors gracefully, processing continues even if individual events fail
- **Performance-optimized**: Batch processing with configurable batch sizes
- **Scalable**: Can be run on-demand or scheduled via cron

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        ETL Pipeline Flow                         │
└─────────────────────────────────────────────────────────────────┘

1. Event Ingestion
   ┌─────────────────────┐
   │ analytics_event_    │  ← Events ingested from application
   │ stream (OLTP)       │
   └──────────┬──────────┘
              │
              ▼
2. Event Processing
   ┌─────────────────────┐
   │ Process Events Job  │  ← Extract events → OLTP tables
   └──────────┬──────────┘
              │
              ├─→ contact_attempts
              ├─→ jobs
              └─→ lead timestamps
              │
              ▼
3. Qualification
   ┌─────────────────────┐
   │ Qualify Leads Job   │  ← Apply business rules
   └──────────┬──────────┘
              │
              └─→ lead_qualification
              │
              ▼
4. Attribution
   ┌─────────────────────┐
   │ Attribute Leads Job │  ← Resolve lead source (last-touch)
   └──────────┬──────────┘
              │
              └─→ Update UTM fields in lead_qualification
              │
              ▼
5. Aggregation
   ┌─────────────────────┐
   │ Aggregate Metrics   │  ← Daily rollups → Fact tables
   └──────────┬──────────┘
              │
              ├─→ f_leads_daily
              ├─→ f_contact_daily
              ├─→ f_appointments_daily
              ├─→ f_jobs_daily
              └─→ f_attribution
              │
              ▼
6. View Refresh
   ┌─────────────────────┐
   │ Refresh Views Job   │  ← Update materialized views
   └──────────┬──────────┘
              │
              ├─→ mv_funnel_by_day_account
              ├─→ mv_unit_economics_by_source
              └─→ mv_speed_to_lead_distribution
```

## ETL Jobs

### 1. Event Processor (`processEvents.ts`)

**Purpose**: Process raw events from `analytics_event_stream` and populate OLTP tables.

**Input**: Unprocessed events (where `processed = false`)

**Output**:
- Updates to `lead` table (event timestamps)
- Records in `contact_attempts`
- Records in `jobs`
- Records in `appointment` (event metadata)

**Business Logic**:
- Extracts event data and routes to appropriate handler based on event type
- Calculates speed-to-lead metrics (time from lead submission to first contact)
- Marks events as processed or logs errors
- Idempotent: Uses `event_id` for deduplication

**Event Types Handled**:
- `lead_submitted`: Update lead submission timestamp
- `lead_qualified`: Update lead qualification timestamp
- `contact_attempt`: Create contact attempt record with speed-to-lead calculation
- `appointment_booked`: Update appointment booking timestamp
- `job_won`: Upsert job record with won status
- `job_lost`: Upsert job record with lost status

### 2. Qualification Engine (`qualifyLeads.ts`)

**Purpose**: Apply business rules to qualify leads and detect spam.

**Input**: Leads without `lead_qualification` records

**Output**: Records in `lead_qualification` table

**Qualification Rules**:

1. **Spam Detection** (0.0 - 1.0 score):
   - Missing/invalid name (+0.3)
   - Invalid email format (+0.2)
   - Invalid phone (+0.2)
   - Disposable email domain (+0.5)
   - Profanity in project summary (+0.4)
   - Insufficient project details (+0.1)
   - Suspicious patterns (repeated characters) (+0.3)
   - **Spam Threshold**: 0.6 or higher

2. **Geo Validation**:
   - Checks if ZIP code exists in `dim_geo`
   - Validates lead is in serviceable area

3. **Service Validation**:
   - Checks if category exists in `dim_service`
   - Validates requested service is supported

4. **Lead Scoring** (0-100):
   - Base score: 50
   - Geo validated: +15
   - Service validated: +15
   - Valid name: +5
   - Valid email: +5
   - Valid phone: +5
   - Detailed project summary (>50 chars): +10
   - Spam penalty: -(spam_score * 50)

5. **Priority Assignment**:
   - **Urgent**: Emergency category + score ≥ 70
   - **High**: Score ≥ 80
   - **Medium**: Score ≥ 60
   - **Low**: Score < 60

**Overall Qualification**: Lead is qualified if:
- NOT spam (spam_score < 0.6)
- Geo validated
- Service validated
- Lead score ≥ 30

### 3. Attribution Service (`attributeLeads.ts`)

**Purpose**: Resolve lead source using last-touch attribution model.

**Input**: Leads in `lead_qualification` without UTM data

**Output**:
- UTM fields populated in `lead_qualification`
- Channel dimension created/referenced in `dim_channel`

**Attribution Model**: Last-Touch (MVP)
- Uses most recent UTM parameters from event payload
- Falls back to "direct/organic" if no UTM data available
- Future enhancement: Multi-touch attribution

**UTM Parameters Tracked**:
- `utm_source`: Traffic source (google, facebook, direct, etc.)
- `utm_medium`: Marketing medium (cpc, organic, referral, etc.)
- `utm_campaign`: Campaign name
- `utm_term`: Keyword (for paid search)
- `utm_content`: Ad variation

### 4. Metrics Aggregator (`aggregateMetrics.ts`)

**Purpose**: Compute daily rollups and populate fact tables.

**Input**: OLTP tables (lead, contact_attempts, appointment, jobs, lead_qualification)

**Output**: Fact tables with daily aggregated metrics

#### Fact Tables Populated:

##### `f_leads_daily`
- Lead counts (submitted, qualified, spam, unqualified)
- Average lead score
- High-priority lead count
- Dimensions: date, account, geo, service, channel

##### `f_contact_daily`
- Contact attempt counts (total, first contact, connected, voicemail, no answer)
- Speed-to-lead metrics (P50, P90, avg, min, max)
- Response metrics (leads responded, response rate)
- Dimensions: date, account, geo, service

##### `f_appointments_daily`
- Appointment counts (booked, confirmed, completed, cancelled, no-show)
- Conversion rates
- Dimensions: date, account, geo, service

##### `f_jobs_daily`
- Job counts by status (scheduled, completed, won, lost)
- Financial metrics (estimated value, actual value, revenue)
- Win rate calculation
- Lost reason breakdown (price, timing, competitor, no response, unqualified, other)
- Dimensions: date, account, geo, service

##### `f_attribution`
- Attribution metrics (leads, qualified leads, appointments, jobs won)
- Revenue and cost attribution
- ROI metrics:
  - **CPQL**: Cost Per Qualified Lead = total_cost / qualified_leads
  - **CPBJ**: Cost Per Booked Job = total_cost / jobs_won
  - **ROAS**: Return on Ad Spend = (revenue / cost) * 100
  - **ROI**: Return on Investment = ((revenue - cost) / cost) * 100
- Dimensions: date, account, channel, geo, service

**Key Calculations**:
- **Speed-to-Lead**: Minutes from lead submission to first contact attempt
- **Conversion Rates**: Stage-to-stage conversion percentages
- **Win Rate**: (jobs_won / (jobs_won + jobs_lost)) * 100

### 5. View Refresher (`refreshViews.ts`)

**Purpose**: Update pre-computed materialized views for fast dashboard queries.

**Input**: Fact tables

**Output**: Refreshed materialized views

#### Materialized Views:

##### `mv_funnel_by_day_account`
Full funnel metrics by day and account:
- Leads submitted → qualified → contacted → appointments → jobs won
- Conversion rates at each stage
- Speed-to-lead medians

##### `mv_unit_economics_by_source`
Unit economics by marketing source:
- Volume metrics (leads, qualified leads, appointments, jobs)
- Financial metrics (cost, revenue)
- CPQL, CPBJ, ROAS, ROI

##### `mv_speed_to_lead_distribution`
Speed-to-lead distribution with SLA tracking:
- Percentile distribution (min, P25, P50, P75, P90, max)
- SLA compliance flags (P50 ≤ 5 min, max ≤ 15 min)

**Refresh Strategy**: Uses `CONCURRENTLY` to allow reads during refresh

## Usage

### Run Full ETL Pipeline

```bash
# Run all steps in sequence
npm run etl

# Run with custom date
npm run etl -- --date=2025-10-28

# Run for date range (aggregate last 7 days)
npm run etl -- --job=aggregate --days-back=7
```

### Run Individual Jobs

```bash
# Process events only
npm run etl:events

# Qualify leads
npm run etl:qualify

# Attribute leads
npm run etl:attribute

# Aggregate metrics
npm run etl:aggregate

# Refresh views
npm run etl:views
```

### Advanced Options

```bash
# Custom batch size and max batches
npm run etl -- --job=process-events --batch-size=500 --max-batches=20

# Aggregate specific date
npm run etl -- --job=aggregate --date=2025-10-28

# Aggregate last 30 days
npm run etl -- --job=aggregate --days-back=30

# Show help
npm run etl -- --help
```

## Scheduling with Cron

### Production Cron Setup

```bash
# Edit crontab
crontab -e

# Add these lines:

# Run full ETL pipeline daily at 2 AM
0 2 * * * cd /path/to/backend && npm run etl >> /var/log/etl/etl.log 2>&1

# Process events every 15 minutes (near real-time)
*/15 * * * * cd /path/to/backend && npm run etl:events >> /var/log/etl/etl-events.log 2>&1

# Qualify leads every 30 minutes
*/30 * * * * cd /path/to/backend && npm run etl:qualify >> /var/log/etl/etl-qualify.log 2>&1

# Aggregate yesterday's metrics at 3 AM
0 3 * * * cd /path/to/backend && npm run etl -- --job=aggregate --days-back=1 >> /var/log/etl/etl-aggregate.log 2>&1

# Refresh views every hour
0 * * * * cd /path/to/backend && npm run etl:views >> /var/log/etl/etl-views.log 2>&1
```

### Development Cron Setup

For development/testing with less frequent runs:

```bash
# Run full ETL once per day at 3 AM
0 3 * * * cd /path/to/backend && npm run etl

# Process events every hour
0 * * * * cd /path/to/backend && npm run etl:events
```

## Monitoring

### Logging

All ETL jobs log to:
- **Console**: Structured JSON logs with Winston
- **Files**:
  - `/logs/combined.log`: All logs
  - `/logs/error.log`: Error logs only
  - `/logs/etl.log`: Cron job output (if configured)

### Key Metrics to Monitor

1. **Event Processing**:
   - Events processed per run
   - Error rate
   - Processing duration
   - Unprocessed event backlog

2. **Lead Qualification**:
   - Qualification rate (% of leads qualified)
   - Spam rate (% of leads marked as spam)
   - Average lead score
   - Priority distribution

3. **Speed-to-Lead**:
   - P50 (median) speed-to-lead
   - P90 speed-to-lead
   - SLA compliance (target: P50 ≤ 5 min)

4. **Aggregation**:
   - Rows updated in fact tables
   - Aggregation duration
   - Data freshness (time since last run)

5. **View Refresh**:
   - Refresh duration
   - View row counts
   - Concurrent access during refresh

### Sample Log Output

```json
{
  "level": "info",
  "message": "ETL Pipeline Completed Successfully",
  "timestamp": "2025-10-28 14:30:45",
  "metadata": {
    "eventsProcessed": 1234,
    "leadsQualified": 856,
    "leadsSpam": 123,
    "errors": 5,
    "totalDuration": "45s"
  }
}
```

## Performance Optimization

### Batch Processing
- Default batch size: 100
- Configurable via `--batch-size` flag
- Larger batches = faster but more memory

### Indexing
All fact and dimension tables have appropriate indexes for:
- Date-based queries
- Dimensional slicing
- Join performance

### Materialized Views
- Pre-computed for expensive aggregations
- Refreshed periodically (not on every query)
- Uses `CONCURRENTLY` to avoid blocking reads

### Database Optimization
- Use connection pooling (configured in `database.ts`)
- Run `VACUUM ANALYZE` periodically on fact tables
- Monitor index usage with `pg_stat_user_indexes`

## Error Handling

### Graceful Degradation
- Individual event failures don't stop batch processing
- Errors are logged but processing continues
- Failed events marked in `analytics_event_stream.processing_error`

### Retry Strategy
- Idempotent design allows safe re-runs
- Failed batches can be retried by re-running job
- No duplicate data from re-runs (upserts with ON CONFLICT)

### Alerting
Monitor for:
- High error rates (> 5% of events)
- Processing backlog (> 1000 unprocessed events)
- SLA violations (speed-to-lead P90 > 15 min)
- View refresh failures

## Troubleshooting

### Common Issues

#### 1. Unprocessed Events Piling Up
**Symptom**: `analytics_event_stream` has many `processed = false` records

**Solutions**:
```bash
# Check for errors
SELECT event_type, processing_error, COUNT(*)
FROM analytics_event_stream
WHERE processed = false AND processing_error IS NOT NULL
GROUP BY event_type, processing_error;

# Increase batch size or frequency
npm run etl:events -- --batch-size=500 --max-batches=50
```

#### 2. Slow Aggregation
**Symptom**: Aggregation job takes too long

**Solutions**:
```bash
# Check missing indexes
SELECT schemaname, tablename, indexname
FROM pg_indexes
WHERE tablename LIKE 'f_%';

# Optimize specific date
npm run etl -- --job=aggregate --date=2025-10-28
```

#### 3. View Refresh Blocking
**Symptom**: Queries blocked during view refresh

**Solution**: Ensure `CONCURRENTLY` is used in refresh queries (already implemented)

#### 4. Attribution Not Working
**Symptom**: All leads attributed to "direct"

**Check**:
```sql
SELECT utm_source, utm_medium, COUNT(*)
FROM lead_qualification
GROUP BY utm_source, utm_medium;
```

**Solution**: Ensure events include UTM parameters in `event_data` JSONB

## Testing

### Manual Testing

```bash
# 1. Insert test event
INSERT INTO analytics_event_stream (
  event_id, event_type, event_timestamp, lead_id, provider_id, event_data
) VALUES (
  'test-001',
  'contact_attempt',
  NOW(),
  '<lead-uuid>',
  '<provider-uuid>',
  '{"contact_method": "phone", "contact_status": "connected"}'::jsonb
);

# 2. Run event processor
npm run etl:events

# 3. Verify
SELECT * FROM contact_attempts WHERE lead_id = '<lead-uuid>';
```

### Integration Testing

See `tests/integration/etl.test.ts` for comprehensive test suite (to be created).

## Future Enhancements

1. **Multi-touch Attribution**: Track full customer journey
2. **Real-time Processing**: Stream processing with Apache Kafka
3. **Data Quality Checks**: Automated data validation and anomaly detection
4. **ML-based Spam Detection**: Replace heuristics with trained model
5. **Predictive Lead Scoring**: ML model for conversion probability
6. **Incremental Aggregation**: Only process changed data
7. **Partitioning**: Table partitioning for historical data
8. **Data Archival**: Move old data to cold storage

## References

- [Analytics Schema](../migrations/008_analytics_oltp_schema.sql)
- [Warehouse Schema](../migrations/009_analytics_warehouse_schema.sql)
- [Dimension Seeds](../migrations/010_seed_dimensions.sql)
- [ETL Service](../src/services/etlService.ts)
- [Job Runners](../src/jobs/)
