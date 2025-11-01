# LocalFix.ai Database Migrations

This directory contains SQL migration files for the LocalFix.ai database schema. Migrations should be run in numerical order.

## Migration Overview

| Migration | File | Description | Dependencies |
|-----------|------|-------------|--------------|
| 001 | `001_initial_schema.sql` | Core OLTP tables (provider_org, territory, lead, appointment, app_user) | None |
| 002 | `002_seed_data.sql` | Seed initial reference data | 001 |
| 003 | `003_analytics_schema.sql` | Legacy analytics tables (analytics_events, provider_metrics, etc.) | 001 |
| 004 | `004_fix_lead_statuses.sql` | Fix lead status enum values | 001 |
| 005 | `005_seed_sample_leads.sql` | Sample lead data for testing | 001, 004 |
| 006 | `006_update_lead_statuses.sql` | Update lead status values | 001, 004 |
| 007 | `007_reseed_leads.sql` | Reseed leads with updated data | 001, 004 |
| 008 | `008_analytics_oltp_schema.sql` | **Analytics OLTP tables** (lead_qualification, contact_attempts, jobs, cost_ledger, event_stream) | 001 |
| 009 | `009_analytics_warehouse_schema.sql` | **Analytics warehouse** (star schema: dimensions + facts) | 008 |
| 010 | `010_materialized_views.sql` | **Materialized views** and PII encryption | 009 |

## Quick Start

### Run All Migrations

```bash
# Using psql
for file in migrations/*.sql; do
  psql -U localfix_user -d localfix_db -f "$file"
done
```

### Run Specific Migration

```bash
psql -U localfix_user -d localfix_db -f migrations/008_analytics_oltp_schema.sql
```

### Verify Migration Status

```sql
-- Check if tables exist
SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;

-- Check materialized views
SELECT matviewname FROM pg_matviews WHERE schemaname = 'public';

-- Check dimension table counts
SELECT 'dim_date' AS table_name, COUNT(*) AS row_count FROM dim_date
UNION ALL
SELECT 'dim_account', COUNT(*) FROM dim_account
UNION ALL
SELECT 'dim_geo', COUNT(*) FROM dim_geo
UNION ALL
SELECT 'dim_service', COUNT(*) FROM dim_service
UNION ALL
SELECT 'dim_channel', COUNT(*) FROM dim_channel;
```

## Analytics System Architecture

### Migration 008: OLTP Schema

Creates tables for the operational lead lifecycle:

**Tables Created:**
- `lead_qualification`: Qualification status, spam detection, UTM attribution
- `contact_attempts`: All contact attempts with timing and outcomes
- `jobs`: Job lifecycle from booking to won/lost
- `cost_ledger`: Marketing and operational costs
- `analytics_event_stream`: Immutable event log with idempotency

**Enhancements:**
- Adds event tracking columns to existing `lead` and `appointment` tables

**Purpose:** Capture all operational data needed for analytics aggregation

### Migration 009: Warehouse Schema

Creates star schema for analytics:

**Dimension Tables:**
- `dim_account`: Provider organizations (SCD Type 1)
- `dim_geo`: Geographic data (ZIP, city, state, metro, region)
- `dim_service`: Service categories with metadata
- `dim_channel`: Marketing channels and campaigns
- `dim_date`: Pre-populated date dimension (2024-2026)

**Fact Tables (Daily Grain):**
- `f_leads_daily`: Lead volume and quality metrics
- `f_contact_daily`: Contact attempts and speed-to-lead
- `f_appointments_daily`: Appointment bookings and outcomes
- `f_jobs_daily`: Job completions and revenue
- `f_costs_daily`: Marketing spend by channel
- `f_attribution`: Revenue attribution with unit economics

**Initial Materialized Views:**
- `mv_funnel_by_day_account`: Daily conversion funnel
- `mv_unit_economics_by_source`: CPQL, CPBJ, ROAS, ROI by channel
- `mv_speed_to_lead_distribution`: Speed-to-lead percentiles and SLA

**Purpose:** Enable fast analytical queries with dimensional slicing

### Migration 010: Materialized Views & PII

Adds advanced materialized views and PII security:

**PII Security:**
- `hash_pii()`: SHA-256 hashing for lookups
- `encrypt_pii()`: AES-256 encryption for storage
- `decrypt_pii()`: Secure decryption
- Adds `phone_hash`, `email_hash`, `phone_encrypted`, `email_encrypted` to `lead` table

**Additional Materialized Views:**
- `mv_service_performance_by_geo`: Service category performance by metro
- `mv_account_performance_summary`: Lifetime and recent account metrics
- `mv_lead_quality_metrics`: Daily lead quality with spam detection
- `mv_contact_performance`: Contact method effectiveness
- `mv_revenue_attribution_by_channel`: Monthly channel attribution

**Utility Functions:**
- `refresh_all_analytics_views()`: Refresh all views with status reporting
- `scheduled_analytics_refresh()`: Daily scheduled refresh

**Purpose:** Pre-compute complex metrics and secure PII data

## Data Flow

```
1. Application emits events
   ↓
2. Events stored in analytics_event_stream (idempotent)
   ↓
3. Background worker processes events → OLTP tables
   ↓
4. Daily ETL aggregates OLTP → Fact tables
   ↓
5. Scheduled job refreshes materialized views
   ↓
6. Dashboard queries views (<100ms)
```

## Common Operations

### Refresh Materialized Views

```sql
-- Refresh all views with status report
SELECT * FROM refresh_all_analytics_views();

-- Refresh specific view
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account;

-- Scheduled refresh (all views)
SELECT scheduled_analytics_refresh();
```

### Query Examples

#### Daily Funnel (Last 30 Days)
```sql
SELECT * FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date_actual DESC;
```

#### ROI by Channel
```sql
SELECT
  channel_name,
  SUM(total_revenue) AS revenue,
  SUM(total_cost) AS cost,
  AVG(roas) AS avg_roas
FROM mv_unit_economics_by_source
WHERE date_actual >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY channel_name
ORDER BY revenue DESC;
```

#### Account Health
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
  END AS status
FROM mv_account_performance_summary
ORDER BY days_since_last_lead DESC;
```

### PII Operations

#### Secure Lookup (No Decryption)
```sql
-- Find lead by phone without exposing PII
SELECT id, user_name, category, status
FROM lead
WHERE phone_hash = hash_pii('+14155551234');
```

#### Authorized Access (With Decryption)
```sql
-- Decrypt PII for authorized user
SELECT
  id,
  user_name,
  decrypt_pii(phone_encrypted) AS phone,
  decrypt_pii(email_encrypted) AS email,
  status
FROM lead
WHERE id = 'specific-lead-uuid';
```

#### Backfill PII Hashes (One-Time)
```sql
-- Backfill hashed/encrypted values from plaintext
UPDATE lead
SET
  phone_hash = hash_pii(user_phone),
  email_hash = hash_pii(user_email),
  phone_encrypted = encrypt_pii(user_phone),
  email_encrypted = encrypt_pii(user_email)
WHERE phone_hash IS NULL
  AND user_phone IS NOT NULL;
```

## Scheduled Jobs

### Daily ETL (1 AM)
```sql
-- Aggregate OLTP → Facts
-- Run daily ETL scripts to populate f_leads_daily, f_contact_daily, etc.
```

### Daily View Refresh (2 AM)
```sql
-- Refresh all materialized views
SELECT scheduled_analytics_refresh();
```

### Weekly Maintenance (Sunday 3 AM)
```sql
ANALYZE lead, lead_qualification, contact_attempts, appointments, jobs, cost_ledger;
```

### Monthly Archive (1st of month)
```sql
-- Archive old event stream entries
DELETE FROM analytics_event_stream
WHERE created_at < NOW() - INTERVAL '90 days'
  AND processed = true;
```

## Monitoring

### Check Event Processing Health
```sql
-- Unprocessed events older than 1 hour (should be 0)
SELECT COUNT(*) AS stale_events
FROM analytics_event_stream
WHERE processed = false
  AND created_at < NOW() - INTERVAL '1 hour';
```

### Check Fact Table Freshness
```sql
-- Last update time for each fact table
SELECT
  'f_leads_daily' AS fact_table,
  MAX(aggregated_at) AS last_update,
  NOW() - MAX(aggregated_at) AS age
FROM f_leads_daily
UNION ALL
SELECT 'f_contact_daily', MAX(aggregated_at), NOW() - MAX(aggregated_at) FROM f_contact_daily
UNION ALL
SELECT 'f_appointments_daily', MAX(aggregated_at), NOW() - MAX(aggregated_at) FROM f_appointments_daily
UNION ALL
SELECT 'f_jobs_daily', MAX(aggregated_at), NOW() - MAX(aggregated_at) FROM f_jobs_daily
UNION ALL
SELECT 'f_costs_daily', MAX(aggregated_at), NOW() - MAX(aggregated_at) FROM f_costs_daily
UNION ALL
SELECT 'f_attribution', MAX(aggregated_at), NOW() - MAX(aggregated_at) FROM f_attribution;
```

### Check View Freshness
```sql
-- Materialized view last refresh (should be <24 hours)
SELECT
  matviewname,
  last_refresh,
  NOW() - last_refresh AS age
FROM pg_matviews
WHERE schemaname = 'public'
  AND matviewname LIKE 'mv_%'
ORDER BY last_refresh ASC;
```

## Troubleshooting

### Issue: Event Processing Stuck
**Symptom:** Unprocessed events accumulating
**Solution:**
```sql
-- Check for processing errors
SELECT event_type, processing_error, COUNT(*)
FROM analytics_event_stream
WHERE processed = false
GROUP BY event_type, processing_error;

-- Manually mark problematic events as processed (after fixing)
UPDATE analytics_event_stream
SET processed = true, processing_error = 'Manually resolved'
WHERE event_id = 'problematic-event-id';
```

### Issue: Materialized View Refresh Fails
**Symptom:** View shows old data
**Solution:**
```sql
-- Check for locking issues
SELECT pid, query FROM pg_stat_activity
WHERE query LIKE '%REFRESH%';

-- Force refresh (non-concurrent, blocks reads)
REFRESH MATERIALIZED VIEW mv_funnel_by_day_account;

-- Rebuild unique index if needed
DROP INDEX IF EXISTS idx_mv_funnel_date_account;
CREATE UNIQUE INDEX idx_mv_funnel_date_account
ON mv_funnel_by_day_account(date_actual, account_id);
```

### Issue: Slow Dashboard Queries
**Symptom:** Queries taking >1 second
**Solution:**
```sql
-- Check if views are being used
EXPLAIN SELECT * FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days';

-- Rebuild view indexes
REINDEX INDEX CONCURRENTLY idx_mv_funnel_date_account;

-- Refresh views
SELECT scheduled_analytics_refresh();
```

## Production Deployment Checklist

- [ ] Run migrations 008, 009, 010 in order
- [ ] Verify all tables created: `\dt` in psql
- [ ] Verify all views created: `\dm` in psql
- [ ] Check dimension table counts (should be >0)
- [ ] Test PII encryption functions
- [ ] Seed dimension tables from existing data
- [ ] Set up pg_cron for scheduled refresh
- [ ] Configure external key management (AWS KMS, Vault)
- [ ] Update encryption keys in `encrypt_pii()` function
- [ ] Change salt in `hash_pii()` function
- [ ] Set up monitoring alerts for stale events
- [ ] Document ETL schedule
- [ ] Train team on PII access procedures

## Security Notes

**IMPORTANT:** Default PII encryption uses hardcoded keys. Before production:

1. **Change Encryption Key:**
   ```sql
   -- Update encrypt_pii() function with KMS-provided key
   -- Store key in environment variable, retrieve via external function
   ```

2. **Change Hashing Salt:**
   ```sql
   -- Update hash_pii() function with unique salt
   -- Use cryptographically secure random salt
   ```

3. **Implement Key Rotation:**
   - Rotate keys quarterly
   - Re-encrypt data with new key
   - Maintain old keys for decryption during transition

4. **Access Logging:**
   ```sql
   -- Log all decrypt_pii() calls
   CREATE TABLE pii_access_log (
     id SERIAL PRIMARY KEY,
     user_id UUID,
     lead_id UUID,
     accessed_at TIMESTAMPTZ DEFAULT NOW(),
     reason TEXT
   );
   ```

## Further Documentation

- **Architecture Guide:** `/Users/abmccull/Desktop/localfix.ai/backend/docs/ANALYTICS_ARCHITECTURE.md`
- **API Documentation:** (To be created)
- **Dashboard Guide:** (To be created)

## Support

For questions or issues with migrations:
1. Check this README
2. Review architecture documentation
3. Check migration file comments
4. Contact: winston@localfix.ai (system architect)

---

**Last Updated:** 2025-10-28
**Maintained By:** Winston (System Architect)
