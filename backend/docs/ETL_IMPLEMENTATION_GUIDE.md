# LocalFix.ai ETL Implementation Guide

**Version:** 1.0
**Last Updated:** 2025-10-28
**Author:** Winston (System Architect)

---

## Overview

This guide provides implementation details for the Extract-Transform-Load (ETL) pipeline that moves data from OLTP tables into the analytics warehouse.

---

## ETL Architecture

### Data Flow

```
OLTP Layer (Real-time)          Warehouse Layer (Daily)
┌──────────────────────┐        ┌──────────────────────┐
│ lead                 │        │ dim_account          │
│ lead_qualification   │───ETL──│ dim_geo              │
│ contact_attempts     │        │ dim_service          │
│ appointments         │        │ dim_channel          │
│ jobs                 │        │ dim_date             │
│ cost_ledger          │        │                      │
└──────────────────────┘        │ f_leads_daily        │
                                │ f_contact_daily      │
                                │ f_appointments_daily │
                                │ f_jobs_daily         │
                                │ f_costs_daily        │
                                │ f_attribution        │
                                └──────────────────────┘
```

### ETL Schedule

| Job | Frequency | Time | Duration | Dependencies |
|-----|-----------|------|----------|--------------|
| Dimension Sync | Hourly | :00 | 1-2 min | None |
| Daily Facts ETL | Daily | 1:00 AM | 5-10 min | OLTP data |
| Materialized View Refresh | Daily | 2:00 AM | 2-5 min | Daily Facts |
| Cost Attribution | Daily | 1:30 AM | 3-5 min | cost_ledger, lead_qualification |

---

## Dimension ETL

### dim_account

Syncs provider_org to dim_account (hourly).

**SQL:**
```sql
-- File: etl/sync_dim_account.sql

INSERT INTO dim_account (
  account_id,
  account_name,
  account_type,
  categories,
  service_areas,
  first_seen_date,
  is_active
)
SELECT
  p.id AS account_id,
  p.name AS account_name,
  CASE
    WHEN cardinality(p.categories) = 1 THEN 'solo'
    WHEN cardinality(p.categories) <= 3 THEN 'small_team'
    ELSE 'enterprise'
  END AS account_type,
  p.categories,
  p.service_areas,
  DATE(p.created_at) AS first_seen_date,
  true AS is_active
FROM provider_org p
ON CONFLICT (account_id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  account_type = EXCLUDED.account_type,
  categories = EXCLUDED.categories,
  service_areas = EXCLUDED.service_areas,
  updated_at = NOW();
```

### dim_geo

Auto-populated from leads (new ZIPs added as encountered).

**SQL:**
```sql
-- File: etl/sync_dim_geo.sql

-- Insert new ZIP codes from leads (placeholder data - enrich with external API)
INSERT INTO dim_geo (zip_code, city, state, state_code, county, region, metro_area, timezone)
SELECT DISTINCT
  l.zip AS zip_code,
  'Unknown' AS city,  -- TODO: Geocode via external API
  'Unknown' AS state,
  NULL AS state_code,
  NULL AS county,
  NULL AS region,
  NULL AS metro_area,
  'America/New_York' AS timezone  -- Default timezone
FROM lead l
WHERE l.zip NOT IN (SELECT zip_code FROM dim_geo)
  AND l.zip IS NOT NULL
  AND length(l.zip) = 5
ON CONFLICT (zip_code) DO NOTHING;

-- TODO: Backfill with geocoding service
-- UPDATE dim_geo SET city = geocode_api(zip_code).city WHERE city = 'Unknown';
```

### dim_service

Manually maintained (seeded in migration 011).

**Maintenance:**
```sql
-- Add new service category
INSERT INTO dim_service (service_category, service_display_name, service_group, is_emergency_eligible, avg_job_value)
VALUES ('carpet_cleaning', 'Carpet Cleaning', 'home_services', false, 300.00)
ON CONFLICT (service_category) DO NOTHING;

-- Update average job value (run monthly based on actual data)
UPDATE dim_service ds
SET avg_job_value = subq.avg_value
FROM (
  SELECT
    l.category,
    AVG(j.actual_value) AS avg_value
  FROM jobs j
  INNER JOIN lead l ON l.id = j.lead_id
  WHERE j.won_at IS NOT NULL
    AND j.actual_value > 0
    AND j.won_at >= NOW() - INTERVAL '90 days'
  GROUP BY l.category
) subq
WHERE ds.service_category = subq.category;
```

### dim_channel

Syncs from lead_qualification UTM data (hourly).

**SQL:**
```sql
-- File: etl/sync_dim_channel.sql

INSERT INTO dim_channel (
  channel_name,
  channel_type,
  campaign_name,
  utm_source,
  utm_medium,
  utm_campaign,
  is_active
)
SELECT DISTINCT
  COALESCE(lq.utm_medium, 'direct') AS channel_name,
  CASE
    WHEN lq.utm_medium IN ('cpc', 'ppc', 'display') THEN 'paid'
    WHEN lq.utm_medium = 'organic' THEN 'organic'
    WHEN lq.utm_medium = 'referral' THEN 'referral'
    ELSE 'direct'
  END AS channel_type,
  lq.utm_campaign AS campaign_name,
  COALESCE(lq.utm_source, 'direct') AS utm_source,
  COALESCE(lq.utm_medium, 'none') AS utm_medium,
  lq.utm_campaign AS utm_campaign,
  true AS is_active
FROM lead_qualification lq
WHERE lq.utm_source IS NOT NULL
  OR lq.utm_medium IS NOT NULL
ON CONFLICT (channel_name, campaign_name, utm_source, utm_medium, utm_campaign) DO NOTHING;
```

### dim_date

Pre-populated (already done in migration 011). Extend yearly:

**SQL:**
```sql
-- File: etl/extend_dim_date.sql
-- Run annually to extend date dimension

INSERT INTO dim_date (date_key, date_actual, day_of_week, day_of_week_name, day_of_month, day_of_year,
                      week_of_year, month, month_name, quarter, year, is_weekend, is_holiday,
                      fiscal_year, fiscal_quarter)
SELECT
  TO_CHAR(d, 'YYYYMMDD')::INT AS date_key,
  d AS date_actual,
  EXTRACT(DOW FROM d) + 1 AS day_of_week,
  TO_CHAR(d, 'Day') AS day_of_week_name,
  EXTRACT(DAY FROM d) AS day_of_month,
  EXTRACT(DOY FROM d) AS day_of_year,
  EXTRACT(WEEK FROM d) AS week_of_year,
  EXTRACT(MONTH FROM d) AS month,
  TO_CHAR(d, 'Month') AS month_name,
  EXTRACT(QUARTER FROM d) AS quarter,
  EXTRACT(YEAR FROM d) AS year,
  CASE WHEN EXTRACT(DOW FROM d) IN (0, 6) THEN true ELSE false END AS is_weekend,
  false AS is_holiday,
  EXTRACT(YEAR FROM d) AS fiscal_year,
  EXTRACT(QUARTER FROM d) AS fiscal_quarter
FROM generate_series('2027-01-01'::DATE, '2027-12-31'::DATE, '1 day'::INTERVAL) AS d
ON CONFLICT (date_actual) DO NOTHING;
```

---

## Fact ETL

### f_leads_daily

Aggregates lead volume and quality metrics.

**SQL:**
```sql
-- File: etl/load_f_leads_daily.sql

-- Delete existing data for the target date (idempotent reprocessing)
DELETE FROM f_leads_daily
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

-- Insert aggregated lead metrics
INSERT INTO f_leads_daily (
  date_key,
  account_key,
  geo_key,
  service_key,
  channel_key,
  leads_submitted,
  leads_qualified,
  leads_spam,
  leads_unqualified,
  avg_lead_score,
  high_priority_leads
)
SELECT
  TO_CHAR(DATE(l.created_at), 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dg.geo_key,
  ds.service_key,
  dc.channel_key,
  COUNT(*) AS leads_submitted,
  COUNT(*) FILTER (WHERE lq.is_qualified = true) AS leads_qualified,
  COUNT(*) FILTER (WHERE lq.is_spam = true) AS leads_spam,
  COUNT(*) FILTER (WHERE lq.is_qualified = false) AS leads_unqualified,
  ROUND(AVG(lq.lead_score), 2) AS avg_lead_score,
  COUNT(*) FILTER (WHERE lq.lead_priority IN ('high', 'urgent')) AS high_priority_leads
FROM lead l
LEFT JOIN lead_qualification lq ON lq.lead_id = l.id
LEFT JOIN dim_account da ON da.account_id = l.selected_provider
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
LEFT JOIN dim_channel dc ON
  COALESCE(dc.utm_source, 'direct') = COALESCE(lq.utm_source, 'direct') AND
  COALESCE(dc.utm_medium, 'none') = COALESCE(lq.utm_medium, 'none') AND
  (dc.utm_campaign = lq.utm_campaign OR (dc.utm_campaign IS NULL AND lq.utm_campaign IS NULL))
WHERE DATE(l.created_at) = :target_date
GROUP BY date_key, da.account_key, dg.geo_key, ds.service_key, dc.channel_key
HAVING da.account_key IS NOT NULL;  -- Filter out leads without provider assignment
```

**Parameters:**
- `:target_date` - Date to process (e.g., CURRENT_DATE - INTERVAL '1 day')

### f_contact_daily

Aggregates contact attempt metrics.

**SQL:**
```sql
-- File: etl/load_f_contact_daily.sql

DELETE FROM f_contact_daily
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

INSERT INTO f_contact_daily (
  date_key,
  account_key,
  geo_key,
  service_key,
  total_contact_attempts,
  first_contact_attempts,
  contacts_connected,
  contacts_voicemail,
  contacts_no_answer,
  speed_to_lead_p50,
  speed_to_lead_p90,
  speed_to_lead_avg,
  speed_to_lead_min,
  speed_to_lead_max,
  leads_responded,
  response_rate
)
SELECT
  TO_CHAR(DATE(ca.contact_timestamp), 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dg.geo_key,
  ds.service_key,
  COUNT(*) AS total_contact_attempts,
  COUNT(*) FILTER (WHERE ca.is_first_contact = true) AS first_contact_attempts,
  COUNT(*) FILTER (WHERE ca.contact_status = 'connected') AS contacts_connected,
  COUNT(*) FILTER (WHERE ca.contact_status = 'voicemail') AS contacts_voicemail,
  COUNT(*) FILTER (WHERE ca.contact_status = 'no_answer') AS contacts_no_answer,
  PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) AS speed_to_lead_p50,
  PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) AS speed_to_lead_p90,
  ROUND(AVG(ca.time_since_lead_submitted_minutes), 2) AS speed_to_lead_avg,
  MIN(ca.time_since_lead_submitted_minutes) AS speed_to_lead_min,
  MAX(ca.time_since_lead_submitted_minutes) AS speed_to_lead_max,
  COUNT(DISTINCT CASE WHEN ca.lead_responded = true THEN ca.lead_id END) AS leads_responded,
  CASE
    WHEN COUNT(DISTINCT ca.lead_id) > 0 THEN
      ROUND((COUNT(DISTINCT CASE WHEN ca.lead_responded = true THEN ca.lead_id END)::DECIMAL / COUNT(DISTINCT ca.lead_id)) * 100, 2)
    ELSE 0
  END AS response_rate
FROM contact_attempts ca
INNER JOIN lead l ON l.id = ca.lead_id
LEFT JOIN dim_account da ON da.account_id = ca.provider_id
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
WHERE DATE(ca.contact_timestamp) = :target_date
GROUP BY date_key, da.account_key, dg.geo_key, ds.service_key
HAVING da.account_key IS NOT NULL;
```

### f_appointments_daily

Aggregates appointment metrics.

**SQL:**
```sql
-- File: etl/load_f_appointments_daily.sql

DELETE FROM f_appointments_daily
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

INSERT INTO f_appointments_daily (
  date_key,
  account_key,
  geo_key,
  service_key,
  appointments_booked,
  appointments_confirmed,
  appointments_completed,
  appointments_cancelled,
  appointments_no_show,
  leads_to_appointments,
  no_show_rate
)
SELECT
  TO_CHAR(DATE(a.created_at), 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dg.geo_key,
  ds.service_key,
  COUNT(*) AS appointments_booked,
  COUNT(*) FILTER (WHERE a.status = 'Confirmed') AS appointments_confirmed,
  COUNT(*) FILTER (WHERE a.status = 'Completed') AS appointments_completed,
  COUNT(*) FILTER (WHERE a.status = 'Cancelled') AS appointments_cancelled,
  COUNT(*) FILTER (WHERE a.no_show = true) AS appointments_no_show,
  NULL AS leads_to_appointments,  -- Calculated in view layer
  CASE
    WHEN COUNT(*) > 0 THEN
      ROUND((COUNT(*) FILTER (WHERE a.no_show = true)::DECIMAL / COUNT(*)) * 100, 2)
    ELSE 0
  END AS no_show_rate
FROM appointment a
INNER JOIN lead l ON l.id = a.lead_id
LEFT JOIN dim_account da ON da.account_id = a.provider_id
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
WHERE DATE(a.created_at) = :target_date
GROUP BY date_key, da.account_key, dg.geo_key, ds.service_key
HAVING da.account_key IS NOT NULL;
```

### f_jobs_daily

Aggregates job outcome metrics.

**SQL:**
```sql
-- File: etl/load_f_jobs_daily.sql

DELETE FROM f_jobs_daily
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

INSERT INTO f_jobs_daily (
  date_key,
  account_key,
  geo_key,
  service_key,
  jobs_scheduled,
  jobs_in_progress,
  jobs_completed,
  jobs_won,
  jobs_lost,
  total_estimated_value,
  total_actual_value,
  total_revenue,
  win_rate,
  avg_job_value,
  lost_price,
  lost_timing,
  lost_competitor,
  lost_no_response,
  lost_unqualified,
  lost_other
)
SELECT
  TO_CHAR(DATE(j.created_at), 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dg.geo_key,
  ds.service_key,
  COUNT(*) FILTER (WHERE j.job_status = 'scheduled') AS jobs_scheduled,
  COUNT(*) FILTER (WHERE j.job_status = 'in_progress') AS jobs_in_progress,
  COUNT(*) FILTER (WHERE j.job_status = 'completed') AS jobs_completed,
  COUNT(*) FILTER (WHERE j.job_status = 'won') AS jobs_won,
  COUNT(*) FILTER (WHERE j.job_status = 'lost') AS jobs_lost,
  COALESCE(SUM(j.estimated_value), 0) AS total_estimated_value,
  COALESCE(SUM(j.actual_value), 0) AS total_actual_value,
  COALESCE(SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END), 0) AS total_revenue,
  CASE
    WHEN COUNT(*) FILTER (WHERE j.job_status IN ('won', 'lost')) > 0 THEN
      ROUND((COUNT(*) FILTER (WHERE j.job_status = 'won')::DECIMAL / COUNT(*) FILTER (WHERE j.job_status IN ('won', 'lost'))) * 100, 2)
    ELSE 0
  END AS win_rate,
  CASE
    WHEN COUNT(*) FILTER (WHERE j.job_status = 'won') > 0 THEN
      ROUND(SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) / COUNT(*) FILTER (WHERE j.job_status = 'won'), 2)
    ELSE 0
  END AS avg_job_value,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'price') AS lost_price,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'timing') AS lost_timing,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'competitor') AS lost_competitor,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'no_response') AS lost_no_response,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'unqualified') AS lost_unqualified,
  COUNT(*) FILTER (WHERE j.lost_reason_category = 'other') AS lost_other
FROM jobs j
INNER JOIN lead l ON l.id = j.lead_id
LEFT JOIN dim_account da ON da.account_id = j.provider_id
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
WHERE DATE(j.created_at) = :target_date
GROUP BY date_key, da.account_key, dg.geo_key, ds.service_key
HAVING da.account_key IS NOT NULL;
```

### f_costs_daily

Aggregates marketing cost metrics.

**SQL:**
```sql
-- File: etl/load_f_costs_daily.sql

DELETE FROM f_costs_daily
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

INSERT INTO f_costs_daily (
  date_key,
  account_key,
  channel_key,
  total_cost,
  total_impressions,
  total_clicks,
  cpc,
  cpm,
  ctr
)
SELECT
  TO_CHAR(cl.cost_date, 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dc.channel_key,
  SUM(cl.cost_amount) AS total_cost,
  SUM(cl.impressions) AS total_impressions,
  SUM(cl.clicks) AS total_clicks,
  CASE
    WHEN SUM(cl.clicks) > 0 THEN
      ROUND(SUM(cl.cost_amount) / SUM(cl.clicks), 2)
    ELSE 0
  END AS cpc,
  CASE
    WHEN SUM(cl.impressions) > 0 THEN
      ROUND((SUM(cl.cost_amount) / SUM(cl.impressions)) * 1000, 2)
    ELSE 0
  END AS cpm,
  CASE
    WHEN SUM(cl.impressions) > 0 THEN
      ROUND((SUM(cl.clicks)::DECIMAL / SUM(cl.impressions)) * 100, 2)
    ELSE 0
  END AS ctr
FROM cost_ledger cl
LEFT JOIN dim_account da ON da.account_id = cl.account_id
LEFT JOIN dim_channel dc ON
  dc.channel_name = cl.channel AND
  (dc.campaign_name = cl.campaign_name OR (dc.campaign_name IS NULL AND cl.campaign_name IS NULL))
WHERE cl.cost_date = :target_date
GROUP BY date_key, da.account_key, dc.channel_key;
```

### f_attribution

Connects costs to outcomes using last-touch attribution.

**SQL:**
```sql
-- File: etl/load_f_attribution.sql

DELETE FROM f_attribution
WHERE date_key = TO_CHAR(:target_date, 'YYYYMMDD')::INT;

INSERT INTO f_attribution (
  date_key,
  account_key,
  channel_key,
  geo_key,
  service_key,
  attributed_leads,
  attributed_qualified_leads,
  attributed_appointments,
  attributed_jobs_won,
  attributed_revenue,
  attributed_cost,
  cpql,
  cpbj,
  roas,
  roi
)
SELECT
  TO_CHAR(DATE(l.created_at), 'YYYYMMDD')::INT AS date_key,
  da.account_key,
  dc.channel_key,
  dg.geo_key,
  ds.service_key,
  COUNT(DISTINCT l.id) AS attributed_leads,
  COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END) AS attributed_qualified_leads,
  COUNT(DISTINCT a.id) AS attributed_appointments,
  COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END) AS attributed_jobs_won,
  COALESCE(SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END), 0) AS attributed_revenue,
  COALESCE((
    SELECT SUM(cl.cost_amount)
    FROM cost_ledger cl
    WHERE cl.cost_date = DATE(l.created_at)
      AND cl.channel = dc.channel_name
      AND (cl.account_id = da.account_id OR cl.account_id IS NULL)
  ), 0) / NULLIF(COUNT(DISTINCT l.id), 0) AS attributed_cost,  -- Cost per lead
  CASE
    WHEN COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END) > 0 THEN
      ROUND(COALESCE((
        SELECT SUM(cl.cost_amount)
        FROM cost_ledger cl
        WHERE cl.cost_date = DATE(l.created_at)
          AND cl.channel = dc.channel_name
      ), 0) / COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END), 2)
    ELSE 0
  END AS cpql,
  CASE
    WHEN COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END) > 0 THEN
      ROUND(COALESCE((
        SELECT SUM(cl.cost_amount)
        FROM cost_ledger cl
        WHERE cl.cost_date = DATE(l.created_at)
          AND cl.channel = dc.channel_name
      ), 0) / COUNT(DISTINCT CASE WHEN j.job_status = 'won' THEN j.id END), 2)
    ELSE 0
  END AS cpbj,
  CASE
    WHEN COALESCE((
      SELECT SUM(cl.cost_amount)
      FROM cost_ledger cl
      WHERE cl.cost_date = DATE(l.created_at)
        AND cl.channel = dc.channel_name
    ), 0) > 0 THEN
      ROUND((SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) / COALESCE((
        SELECT SUM(cl.cost_amount)
        FROM cost_ledger cl
        WHERE cl.cost_date = DATE(l.created_at)
          AND cl.channel = dc.channel_name
      ), 1)) * 100, 2)
    ELSE 0
  END AS roas,
  CASE
    WHEN COALESCE((
      SELECT SUM(cl.cost_amount)
      FROM cost_ledger cl
      WHERE cl.cost_date = DATE(l.created_at)
        AND cl.channel = dc.channel_name
    ), 0) > 0 THEN
      ROUND(((SUM(CASE WHEN j.job_status = 'won' THEN j.actual_value ELSE 0 END) - COALESCE((
        SELECT SUM(cl.cost_amount)
        FROM cost_ledger cl
        WHERE cl.cost_date = DATE(l.created_at)
          AND cl.channel = dc.channel_name
      ), 0)) / COALESCE((
        SELECT SUM(cl.cost_amount)
        FROM cost_ledger cl
        WHERE cl.cost_date = DATE(l.created_at)
          AND cl.channel = dc.channel_name
      ), 1)) * 100, 2)
    ELSE 0
  END AS roi
FROM lead l
LEFT JOIN lead_qualification lq ON lq.lead_id = l.id
LEFT JOIN appointment a ON a.lead_id = l.id
LEFT JOIN jobs j ON j.lead_id = l.id
LEFT JOIN dim_account da ON da.account_id = l.selected_provider
LEFT JOIN dim_geo dg ON dg.zip_code = l.zip
LEFT JOIN dim_service ds ON ds.service_category = l.category
LEFT JOIN dim_channel dc ON
  COALESCE(dc.utm_source, 'direct') = COALESCE(lq.utm_source, 'direct') AND
  COALESCE(dc.utm_medium, 'none') = COALESCE(lq.utm_medium, 'none') AND
  (dc.utm_campaign = lq.utm_campaign OR (dc.utm_campaign IS NULL AND lq.utm_campaign IS NULL))
WHERE DATE(l.created_at) = :target_date
GROUP BY date_key, da.account_key, dc.channel_key, dg.geo_key, ds.service_key, dc.channel_name, da.account_id
HAVING da.account_key IS NOT NULL AND dc.channel_key IS NOT NULL;
```

---

## Orchestration

### Node.js/TypeScript Implementation

**File: `etl/orchestrator.ts`**

```typescript
import { Pool } from 'pg';
import fs from 'fs/promises';
import path from 'path';

interface ETLJob {
  name: string;
  sqlFile: string;
  dependencies: string[];
  params: Record<string, any>;
}

class ETLOrchestrator {
  private pool: Pool;
  private etlDir: string;

  constructor(pool: Pool, etlDir: string = './etl') {
    this.pool = pool;
    this.etlDir = etlDir;
  }

  async runJob(job: ETLJob): Promise<void> {
    console.log(`[ETL] Starting job: ${job.name}`);
    const startTime = Date.now();

    try {
      // Read SQL file
      const sqlPath = path.join(this.etlDir, job.sqlFile);
      let sql = await fs.readFile(sqlPath, 'utf-8');

      // Replace parameters
      for (const [key, value] of Object.entries(job.params)) {
        sql = sql.replace(new RegExp(`:${key}`, 'g'), `'${value}'`);
      }

      // Execute
      await this.pool.query(sql);

      const duration = Date.now() - startTime;
      console.log(`[ETL] Completed job: ${job.name} (${duration}ms)`);
    } catch (error) {
      console.error(`[ETL] Failed job: ${job.name}`, error);
      throw error;
    }
  }

  async runPipeline(targetDate: Date): Promise<void> {
    const dateStr = targetDate.toISOString().split('T')[0];
    console.log(`[ETL] Starting daily pipeline for ${dateStr}`);

    const jobs: ETLJob[] = [
      // Dimension sync
      { name: 'sync_dim_account', sqlFile: 'sync_dim_account.sql', dependencies: [], params: {} },
      { name: 'sync_dim_geo', sqlFile: 'sync_dim_geo.sql', dependencies: [], params: {} },
      { name: 'sync_dim_channel', sqlFile: 'sync_dim_channel.sql', dependencies: [], params: {} },

      // Fact tables
      { name: 'load_f_leads_daily', sqlFile: 'load_f_leads_daily.sql', dependencies: ['sync_dim_account', 'sync_dim_geo', 'sync_dim_channel'], params: { target_date: dateStr } },
      { name: 'load_f_contact_daily', sqlFile: 'load_f_contact_daily.sql', dependencies: ['load_f_leads_daily'], params: { target_date: dateStr } },
      { name: 'load_f_appointments_daily', sqlFile: 'load_f_appointments_daily.sql', dependencies: ['load_f_leads_daily'], params: { target_date: dateStr } },
      { name: 'load_f_jobs_daily', sqlFile: 'load_f_jobs_daily.sql', dependencies: ['load_f_leads_daily'], params: { target_date: dateStr } },
      { name: 'load_f_costs_daily', sqlFile: 'load_f_costs_daily.sql', dependencies: ['sync_dim_channel'], params: { target_date: dateStr } },
      { name: 'load_f_attribution', sqlFile: 'load_f_attribution.sql', dependencies: ['load_f_leads_daily', 'load_f_jobs_daily', 'load_f_costs_daily'], params: { target_date: dateStr } },
    ];

    // Run jobs in order (simple sequential execution)
    for (const job of jobs) {
      await this.runJob(job);
    }

    // Refresh materialized views
    console.log('[ETL] Refreshing materialized views');
    await this.pool.query('SELECT scheduled_analytics_refresh()');

    console.log(`[ETL] Pipeline completed for ${dateStr}`);
  }
}

// Usage
async function main() {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'localfix_db',
    user: process.env.DB_USER || 'localfix_user',
    password: process.env.DB_PASSWORD,
  });

  const orchestrator = new ETLOrchestrator(pool);

  // Run for yesterday
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  await orchestrator.runPipeline(yesterday);

  await pool.end();
}

if (require.main === module) {
  main().catch(console.error);
}

export { ETLOrchestrator };
```

### Cron Setup

**File: `etl/cron.sh`**

```bash
#!/bin/bash
# Add to crontab: 0 1 * * * /path/to/etl/cron.sh

set -e

cd /path/to/backend

# Run ETL for yesterday
node -r ts-node/register etl/orchestrator.ts

# Log completion
echo "ETL completed at $(date)" >> /var/log/localfix/etl.log
```

---

## Monitoring & Alerting

### ETL Health Check

```sql
-- File: etl/health_check.sql

-- Check for unprocessed events
SELECT
  'Unprocessed Events' AS check_name,
  COUNT(*) AS count,
  CASE WHEN COUNT(*) > 100 THEN 'CRITICAL' ELSE 'OK' END AS status
FROM analytics_event_stream
WHERE processed = false
  AND created_at < NOW() - INTERVAL '1 hour'

UNION ALL

-- Check fact table freshness
SELECT
  'f_leads_daily Freshness' AS check_name,
  EXTRACT(HOURS FROM NOW() - MAX(aggregated_at)) AS count,
  CASE WHEN MAX(aggregated_at) < NOW() - INTERVAL '48 hours' THEN 'CRITICAL' ELSE 'OK' END AS status
FROM f_leads_daily

UNION ALL

-- Check materialized view freshness
SELECT
  'Materialized Views Freshness' AS check_name,
  EXTRACT(HOURS FROM NOW() - MIN(last_refresh)) AS count,
  CASE WHEN MIN(last_refresh) < NOW() - INTERVAL '48 hours' THEN 'CRITICAL' ELSE 'OK' END AS status
FROM pg_matviews
WHERE schemaname = 'public' AND matviewname LIKE 'mv_%';
```

### Slack Alerting

```typescript
// File: etl/alerts.ts

import axios from 'axios';

async function sendSlackAlert(message: string, severity: 'info' | 'warning' | 'critical') {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const color = severity === 'critical' ? 'danger' : severity === 'warning' ? 'warning' : 'good';

  await axios.post(webhookUrl, {
    attachments: [{
      color,
      title: 'LocalFix.ai ETL Alert',
      text: message,
      ts: Math.floor(Date.now() / 1000),
    }],
  });
}

export { sendSlackAlert };
```

---

## Testing ETL

### Sample Test Data

```sql
-- File: etl/test_data.sql

-- Create test lead with full lifecycle
INSERT INTO lead (id, user_name, user_email, user_phone, category, zip, selected_provider, status, created_at)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Test User',
  'test@example.com',
  '+14155551234',
  'plumbing',
  '94102',
  (SELECT id FROM provider_org LIMIT 1),
  'Completed',
  '2025-10-28 10:00:00'
);

-- Add qualification
INSERT INTO lead_qualification (lead_id, is_qualified, lead_score, utm_source, utm_medium, utm_campaign)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  true,
  85,
  'google',
  'cpc',
  'plumbing_emergency'
);

-- Add contact attempt
INSERT INTO contact_attempts (lead_id, provider_id, contact_method, contact_status, is_first_contact, time_since_lead_submitted_minutes)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  (SELECT id FROM provider_org LIMIT 1),
  'phone',
  'connected',
  true,
  3
);

-- Add appointment
INSERT INTO appointment (lead_id, provider_id, start_time, end_time, visit_type, status)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  (SELECT id FROM provider_org LIMIT 1),
  '2025-10-29 14:00:00',
  '2025-10-29 16:00:00',
  'OnSite',
  'Completed'
);

-- Add job
INSERT INTO jobs (lead_id, provider_id, job_status, actual_value, won_at)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  (SELECT id FROM provider_org LIMIT 1),
  'won',
  450.00,
  '2025-10-29 16:30:00'
);

-- Add cost
INSERT INTO cost_ledger (cost_date, channel, cost_amount, leads_attributed, revenue_attributed)
VALUES (
  '2025-10-28',
  'google',
  50.00,
  1,
  450.00
);
```

### Verification Queries

```sql
-- Check f_leads_daily
SELECT * FROM f_leads_daily
WHERE date_key = 20251028
ORDER BY account_key;

-- Check f_attribution
SELECT * FROM f_attribution
WHERE date_key = 20251028
  AND attributed_jobs_won > 0;

-- Check materialized views
SELECT * FROM mv_funnel_by_day_account
WHERE date_actual = '2025-10-28';
```

---

## Appendix: File Structure

```
backend/
├── etl/
│   ├── orchestrator.ts          # Main orchestration logic
│   ├── alerts.ts                # Slack alerting
│   ├── cron.sh                  # Cron wrapper script
│   ├── health_check.sql         # Health check queries
│   ├── test_data.sql            # Test data generation
│   │
│   ├── sync_dim_account.sql     # Dimension sync jobs
│   ├── sync_dim_geo.sql
│   ├── sync_dim_channel.sql
│   ├── extend_dim_date.sql
│   │
│   ├── load_f_leads_daily.sql   # Fact table loads
│   ├── load_f_contact_daily.sql
│   ├── load_f_appointments_daily.sql
│   ├── load_f_jobs_daily.sql
│   ├── load_f_costs_daily.sql
│   └── load_f_attribution.sql
│
├── migrations/
│   ├── 008_analytics_oltp_schema.sql
│   ├── 009_analytics_warehouse_schema.sql
│   ├── 010_materialized_views.sql
│   └── 011_seed_dimensions.sql
│
└── docs/
    ├── ANALYTICS_ARCHITECTURE.md
    └── ETL_IMPLEMENTATION_GUIDE.md
```

---

**End of Guide**
