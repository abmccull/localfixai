# LocalFix.ai Analytics - Quick Reference Card

**For:** Developers, Analysts, Operators
**Version:** 1.0
**Date:** 2025-10-28

---

## 5 Canonical Events

| Event | Trigger | Payload Keys |
|-------|---------|--------------|
| `lead_submitted` | Form submit | category, zip, utm_*, device_type |
| `lead_qualified` | Qualification check | is_qualified, spam_score, lead_score |
| `contact_attempt` | Contact attempt | contact_method, contact_status, time_since_submitted |
| `appointment_booked` | Appt scheduled | start_time, visit_type, source_selection |
| `job_won` / `job_lost` | Job outcome | actual_value, lost_reason_category |

---

## Key Tables

### OLTP (Real-time)
- `lead` - Core lead data + PII (encrypted)
- `lead_qualification` - Qualification + UTM attribution
- `contact_attempts` - All contact attempts
- `appointments` - Scheduled appointments
- `jobs` - Job outcomes (won/lost)
- `cost_ledger` - Marketing spend
- `analytics_event_stream` - Event log (idempotent)

### Warehouse (Daily)
- **Dimensions:** account, geo, service, channel, date
- **Facts:** leads_daily, contact_daily, appointments_daily, jobs_daily, costs_daily, attribution

### Materialized Views (Pre-aggregated)
- `mv_funnel_by_day_account` - Daily conversion funnel
- `mv_unit_economics_by_source` - CPQL, CPBJ, ROAS, ROI
- `mv_speed_to_lead_distribution` - Speed-to-lead + SLA
- `mv_service_performance_by_geo` - Service × Metro matrix
- `mv_account_performance_summary` - Account health
- `mv_lead_quality_metrics` - Quality trends
- `mv_contact_performance` - Contact effectiveness
- `mv_revenue_attribution_by_channel` - Monthly ROI

---

## Common Queries

### Daily Funnel (Last 30 Days)
```sql
SELECT * FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date_actual DESC;
```

### ROI by Marketing Channel
```sql
SELECT channel_name, SUM(total_revenue) AS revenue,
       SUM(total_cost) AS cost, AVG(roas) AS avg_roas
FROM mv_unit_economics_by_source
WHERE date_actual >= CURRENT_DATE - INTERVAL '90 days'
GROUP BY channel_name
ORDER BY revenue DESC;
```

### Account Health Dashboard
```sql
SELECT account_name, lifetime_revenue, revenue_l30d,
       days_since_last_lead,
       CASE WHEN days_since_last_lead <= 7 THEN 'Active'
            WHEN days_since_last_lead <= 30 THEN 'Low Activity'
            ELSE 'At Risk' END AS status
FROM mv_account_performance_summary
ORDER BY days_since_last_lead DESC;
```

### Speed-to-Lead Compliance
```sql
SELECT account_name, stl_p50, meets_p50_sla, total_contacts
FROM mv_speed_to_lead_distribution
WHERE date_actual >= CURRENT_DATE - INTERVAL '7 days'
  AND total_contacts >= 10
ORDER BY stl_p50 DESC;
```

---

## PII Operations

### Secure Lookup (No Decryption)
```sql
SELECT id, user_name, category, status
FROM lead
WHERE phone_hash = hash_pii('+14155551234');
```

### Authorized Access (With Decryption)
```sql
SELECT id, user_name,
       decrypt_pii(phone_encrypted) AS phone,
       decrypt_pii(email_encrypted) AS email
FROM lead
WHERE id = 'lead-uuid';
```

### Backfill PII Encryption (One-Time)
```sql
UPDATE lead
SET phone_hash = hash_pii(user_phone),
    email_hash = hash_pii(user_email),
    phone_encrypted = encrypt_pii(user_phone),
    email_encrypted = encrypt_pii(user_email)
WHERE phone_hash IS NULL AND user_phone IS NOT NULL;
```

---

## Operational Commands

### Refresh All Materialized Views
```sql
SELECT scheduled_analytics_refresh();
```

### Refresh Single View
```sql
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account;
```

### Check Event Processing Health
```sql
SELECT COUNT(*) AS stale_events
FROM analytics_event_stream
WHERE processed = false
  AND created_at < NOW() - INTERVAL '1 hour';
```

### Check Fact Table Freshness
```sql
SELECT 'f_leads_daily' AS table_name,
       MAX(aggregated_at) AS last_update,
       NOW() - MAX(aggregated_at) AS age
FROM f_leads_daily;
```

### Check View Freshness
```sql
SELECT matviewname, last_refresh,
       NOW() - last_refresh AS age
FROM pg_matviews
WHERE schemaname = 'public' AND matviewname LIKE 'mv_%';
```

---

## Key Metrics Definitions

| Metric | Formula | Target |
|--------|---------|--------|
| **Qualification Rate** | Qualified / Submitted | ≥80% |
| **Contact Rate** | Contacted / Qualified | ≥70% |
| **Booking Rate** | Appointments / Contacted | ≥60% |
| **Win Rate** | Won / Appointments | ≥50% |
| **Overall Conversion** | Won / Submitted | ≥15% |
| **CPQL** | Cost / Qualified Leads | <$50 |
| **CPBJ** | Cost / Jobs Won | <$200 |
| **ROAS** | Revenue / Cost × 100 | ≥300% |
| **ROI** | (Revenue - Cost) / Cost × 100 | ≥200% |
| **Speed-to-Lead P50** | Median minutes | ≤5 min |
| **Speed-to-Lead P90** | 90th percentile | ≤15 min |

---

## ETL Schedule

| Time | Job | Duration | Description |
|------|-----|----------|-------------|
| Every hour | Dimension Sync | 1-2 min | Sync account, geo, channel |
| 1:00 AM | Fact ETL | 5-10 min | Aggregate OLTP → Facts |
| 2:00 AM | View Refresh | 2-5 min | Refresh all 8 materialized views |
| Sunday 3 AM | Maintenance | 5 min | ANALYZE tables |
| Monthly | Archive | 10 min | Archive event stream >90 days |

---

## Troubleshooting

### Events Not Processing
```sql
-- Check for errors
SELECT event_type, processing_error, COUNT(*)
FROM analytics_event_stream
WHERE processed = false
GROUP BY event_type, processing_error;

-- Manually mark as processed (after fixing)
UPDATE analytics_event_stream
SET processed = true, processing_error = 'Manually resolved'
WHERE event_id = 'problematic-event-id';
```

### View Refresh Failed
```sql
-- Check for locks
SELECT pid, query FROM pg_stat_activity
WHERE query LIKE '%REFRESH%';

-- Force refresh (blocks reads)
REFRESH MATERIALIZED VIEW mv_funnel_by_day_account;

-- Rebuild index if needed
DROP INDEX idx_mv_funnel_date_account;
CREATE UNIQUE INDEX idx_mv_funnel_date_account
ON mv_funnel_by_day_account(date_actual, account_id);
```

### Slow Queries
```sql
-- Check if view is being used
EXPLAIN SELECT * FROM mv_funnel_by_day_account
WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days';

-- Should show "Index Scan on idx_mv_funnel_date_account"
-- If not, rebuild view or index
```

---

## Event Emission (TypeScript)

```typescript
import { pool } from './db';
import { v4 as uuidv4 } from 'uuid';

async function emitEvent(eventType: string, data: any) {
  const event = {
    event_id: uuidv4(),
    event_type: eventType,
    event_timestamp: new Date().toISOString(),
    lead_id: data.lead_id || null,
    provider_id: data.provider_id || null,
    event_data: data,
  };

  await pool.query(
    `INSERT INTO analytics_event_stream
     (event_id, event_type, event_timestamp, lead_id, provider_id, event_data)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (event_id) DO NOTHING`,
    [event.event_id, event.event_type, event.event_timestamp,
     event.lead_id, event.provider_id, event.event_data]
  );
}

// Example usage:
await emitEvent('lead_submitted', {
  lead_id: lead.id,
  category: 'plumbing',
  zip: '94102',
  utm_source: 'google',
  utm_medium: 'cpc',
  utm_campaign: 'plumbing_emergency',
});
```

---

## Database Roles

| Role | Permissions | Use Case |
|------|-------------|----------|
| `analytics_readonly` | SELECT on views/facts | Dashboards, BI tools |
| `analytics_writer` | INSERT/UPDATE on OLTP | Application backend |
| `analytics_admin` | Full access + decrypt_pii | Admin operations, debugging |

---

## Alerting Thresholds

| Alert | Condition | Severity | Action |
|-------|-----------|----------|--------|
| Stale Events | >100 unprocessed events >1hr | CRITICAL | Restart worker |
| ETL Failed | Fact table not updated >48hr | CRITICAL | Check ETL logs |
| View Stale | View not refreshed >48hr | WARNING | Manual refresh |
| Slow Queries | Query >5 seconds | WARNING | Check indexes |
| High Error Rate | >5% events with errors | WARNING | Review error logs |

---

## Production Deployment

### Pre-Deployment Checklist
- [ ] Run migrations 008, 009, 010, 011
- [ ] Update encryption keys (remove hardcoded)
- [ ] Change PII hashing salt
- [ ] Set up external key management (KMS)
- [ ] Configure database connection pool

### Post-Deployment Checklist
- [ ] Verify tables created: `\dt`
- [ ] Verify views created: `\dm`
- [ ] Test PII encryption/decryption
- [ ] Seed dimensions
- [ ] Set up pg_cron for ETL
- [ ] Configure Slack alerts
- [ ] Run initial ETL backfill
- [ ] Test dashboard queries

---

## Useful Links

- **Architecture:** `/docs/ANALYTICS_ARCHITECTURE.md`
- **ETL Guide:** `/docs/ETL_IMPLEMENTATION_GUIDE.md`
- **Diagrams:** `/docs/ANALYTICS_DIAGRAMS.md`
- **Migration README:** `/migrations/README.md`

---

## Emergency Contacts

- **System Architect:** Winston
- **On-Call Engineer:** Check PagerDuty
- **Slack Channel:** #engineering-analytics

---

**Last Updated:** 2025-10-28
**Maintained By:** Winston (System Architect)
