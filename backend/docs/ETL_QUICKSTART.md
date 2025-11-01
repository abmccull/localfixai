# ETL Pipeline Quick Start Guide

## 5-Minute Setup

### Prerequisites
- PostgreSQL database with analytics schema (migrations 008, 009, 010 applied)
- Node.js and npm installed
- Environment variables configured (`.env` file)

### Quick Run

```bash
# Run full ETL pipeline
npm run etl
```

That's it! The pipeline will:
1. Process events → OLTP tables
2. Qualify leads → detect spam, validate geo/service
3. Attribute leads → resolve marketing source
4. Aggregate metrics → populate fact tables
5. Refresh views → update dashboards

## Common Commands

```bash
# Full pipeline (recommended for daily runs)
npm run etl

# Individual jobs (for targeted processing)
npm run etl:events      # Process events only
npm run etl:qualify     # Qualify leads
npm run etl:attribute   # Attribute leads
npm run etl:aggregate   # Aggregate metrics
npm run etl:views       # Refresh materialized views

# Advanced options
npm run etl -- --help                              # Show all options
npm run etl -- --job=aggregate --date=2025-10-28   # Specific date
npm run etl -- --job=aggregate --days-back=7       # Last 7 days
npm run etl:events -- --batch-size=500             # Custom batch size
```

## What Each Job Does

### 1. Process Events (`etl:events`)
**Input**: Unprocessed events in `analytics_event_stream`
**Output**: Data in `contact_attempts`, `jobs`, updated `lead` timestamps
**Run Frequency**: Every 15-30 minutes (near real-time)

### 2. Qualify Leads (`etl:qualify`)
**Input**: Leads without qualification records
**Output**: `lead_qualification` table with spam detection, scoring, validation
**Run Frequency**: Every 30-60 minutes

### 3. Attribute Leads (`etl:attribute`)
**Input**: Qualified leads without UTM data
**Output**: Updated `lead_qualification` with channel/campaign info
**Run Frequency**: Every hour

### 4. Aggregate Metrics (`etl:aggregate`)
**Input**: OLTP tables (leads, contacts, appointments, jobs)
**Output**: Fact tables (`f_leads_daily`, `f_contact_daily`, etc.)
**Run Frequency**: Daily at 2-3 AM

### 5. Refresh Views (`etl:views`)
**Input**: Fact tables
**Output**: Updated materialized views for dashboards
**Run Frequency**: Every hour or after aggregation

## Production Deployment

### Option 1: Cron (Recommended)

```bash
# Edit crontab
crontab -e

# Add this line for daily full ETL at 2 AM
0 2 * * * cd /path/to/backend && npm run etl >> /var/log/etl/etl.log 2>&1

# OR separate jobs for fine-grained control:
*/15 * * * * cd /path/to/backend && npm run etl:events >> /var/log/etl/events.log 2>&1
*/30 * * * * cd /path/to/backend && npm run etl:qualify >> /var/log/etl/qualify.log 2>&1
0 2 * * * cd /path/to/backend && npm run etl:aggregate >> /var/log/etl/aggregate.log 2>&1
0 3 * * * cd /path/to/backend && npm run etl:views >> /var/log/etl/views.log 2>&1
```

### Option 2: Systemd Timer (Alternative)

```bash
# Create /etc/systemd/system/localfix-etl.service
[Unit]
Description=LocalFix ETL Pipeline
After=network.target postgresql.service

[Service]
Type=oneshot
User=localfix
WorkingDirectory=/path/to/backend
ExecStart=/usr/bin/npm run etl
StandardOutput=append:/var/log/etl/etl.log
StandardError=append:/var/log/etl/etl.log

# Create /etc/systemd/system/localfix-etl.timer
[Unit]
Description=Run LocalFix ETL daily at 2 AM

[Timer]
OnCalendar=02:00
Persistent=true

[Install]
WantedBy=timers.target

# Enable and start
sudo systemctl enable localfix-etl.timer
sudo systemctl start localfix-etl.timer
```

### Option 3: Kubernetes CronJob

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: localfix-etl
spec:
  schedule: "0 2 * * *"  # Daily at 2 AM
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: etl
            image: localfix/backend:latest
            command: ["npm", "run", "etl"]
            env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: db-secret
                  key: url
          restartPolicy: OnFailure
```

## Monitoring

### Check Logs

```bash
# View ETL logs
tail -f logs/combined.log | grep ETL

# View errors only
tail -f logs/error.log

# View cron job output
tail -f /var/log/etl/etl.log
```

### Check Pipeline Status

```sql
-- Unprocessed events
SELECT COUNT(*) FROM analytics_event_stream WHERE processed = false;

-- Recent errors
SELECT event_type, processing_error, COUNT(*)
FROM analytics_event_stream
WHERE processing_error IS NOT NULL
GROUP BY event_type, processing_error;

-- Lead qualification stats
SELECT
  is_qualified,
  is_spam,
  COUNT(*) as count,
  AVG(lead_score) as avg_score
FROM lead_qualification
GROUP BY is_qualified, is_spam;

-- Recent aggregations
SELECT date_key, COUNT(*) as records, MAX(aggregated_at) as last_updated
FROM f_leads_daily
GROUP BY date_key
ORDER BY date_key DESC
LIMIT 10;

-- View freshness
SELECT schemaname, matviewname, last_refresh
FROM pg_matviews
WHERE matviewname LIKE 'mv_%';
```

### Health Metrics

Monitor these KPIs:
- **Event Backlog**: Should be < 1000 unprocessed events
- **Error Rate**: Should be < 5% of total events
- **Processing Lag**: Latest event processed should be < 1 hour old
- **Data Freshness**: Fact tables should be updated daily
- **View Staleness**: Materialized views should refresh hourly/daily

## Troubleshooting

### Problem: Events not processing

```bash
# Check database connection
npm run etl:events

# Check for errors in event stream
SELECT * FROM analytics_event_stream
WHERE processed = false
LIMIT 10;
```

### Problem: Slow performance

```bash
# Increase batch size
npm run etl:events -- --batch-size=500

# Process in parallel (run multiple jobs)
npm run etl:events &
npm run etl:qualify &
wait
```

### Problem: Duplicate data

```bash
# ETL is idempotent - safe to re-run
# Check for actual duplicates:
SELECT lead_id, COUNT(*)
FROM lead_qualification
GROUP BY lead_id
HAVING COUNT(*) > 1;
```

### Problem: View refresh takes too long

```bash
# Refresh views individually
npm run etl -- --job=refresh-views

# Check view size
SELECT schemaname, matviewname, pg_size_pretty(pg_total_relation_size(matviewname::regclass))
FROM pg_matviews
WHERE matviewname LIKE 'mv_%';
```

## Testing

### Test with Sample Data

```bash
# 1. Create test event
psql $DATABASE_URL << EOF
INSERT INTO analytics_event_stream (event_id, event_type, event_timestamp, lead_id, event_data)
VALUES ('test-$(uuidgen)', 'contact_attempt', NOW(), '<lead-uuid>', '{"contact_method":"phone"}'::jsonb);
EOF

# 2. Run event processor
npm run etl:events

# 3. Verify
psql $DATABASE_URL -c "SELECT * FROM contact_attempts ORDER BY created_at DESC LIMIT 1;"
```

### Validate Data Quality

```sql
-- Check for null dimension keys (bad joins)
SELECT COUNT(*) FROM f_leads_daily WHERE account_key IS NULL;
SELECT COUNT(*) FROM f_leads_daily WHERE geo_key IS NULL;
SELECT COUNT(*) FROM f_leads_daily WHERE service_key IS NULL;

-- Check for negative metrics (data errors)
SELECT * FROM f_leads_daily WHERE leads_submitted < 0;
SELECT * FROM f_jobs_daily WHERE total_revenue < 0;

-- Check conversion rate logic
SELECT
  date_key,
  leads_submitted,
  leads_qualified,
  CASE WHEN leads_submitted > 0 THEN (leads_qualified::DECIMAL / leads_submitted) * 100 END as qual_rate
FROM f_leads_daily
WHERE date_key >= 20251001
ORDER BY date_key DESC
LIMIT 10;
```

## Best Practices

1. **Run full ETL daily**: Ensures all data is processed and aggregated
2. **Process events frequently**: Near real-time processing (every 15-30 min)
3. **Monitor logs**: Set up alerts for error rates > 5%
4. **Validate data**: Run data quality checks after each run
5. **Keep views fresh**: Refresh hourly for dashboards
6. **Archive old data**: Move data older than 1 year to cold storage
7. **Test before deploying**: Run ETL on sample data in staging environment

## Next Steps

- Read full documentation: [ETL_PIPELINE.md](./ETL_PIPELINE.md)
- Review analytics schema: [migrations/008](../migrations/008_analytics_oltp_schema.sql), [009](../migrations/009_analytics_warehouse_schema.sql)
- Set up monitoring and alerting
- Configure automated backups
- Implement data archival strategy

## Support

For issues or questions:
1. Check logs: `logs/combined.log`, `logs/error.log`
2. Review documentation: `docs/ETL_PIPELINE.md`
3. Run diagnostics: `npm run etl -- --help`
4. Contact: dev-team@localfix.ai
