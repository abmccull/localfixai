-- LocalFix.ai Analytics Warehouse Schema
-- Migration: 009 - Analytics Data Warehouse (Star Schema)
-- Date: 2025-10-28
-- Purpose: Create dimensional model for analytics with materialized views

-- ============================================================================
-- DIMENSION TABLES (Slowly Changing Dimensions)
-- ============================================================================

-- Account Dimension (Provider Organizations)
CREATE TABLE IF NOT EXISTS dim_account (
  account_key SERIAL PRIMARY KEY,
  account_id UUID NOT NULL UNIQUE,
  account_name TEXT NOT NULL,
  account_type TEXT, -- solo, small_team, enterprise
  categories TEXT[],
  service_areas TEXT[],
  first_seen_date DATE NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Geography Dimension
CREATE TABLE IF NOT EXISTS dim_geo (
  geo_key SERIAL PRIMARY KEY,
  zip_code TEXT NOT NULL UNIQUE,
  city TEXT,
  state TEXT,
  state_code TEXT,
  county TEXT,
  region TEXT, -- Northeast, Southeast, Midwest, Southwest, West
  metro_area TEXT,
  timezone TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Service Dimension
CREATE TABLE IF NOT EXISTS dim_service (
  service_key SERIAL PRIMARY KEY,
  service_category TEXT NOT NULL UNIQUE,
  service_display_name TEXT NOT NULL,
  service_group TEXT, -- home_services, professional_services, etc.
  is_emergency_eligible BOOLEAN DEFAULT false,
  avg_job_value DECIMAL(10,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Channel Dimension (Marketing Channels)
CREATE TABLE IF NOT EXISTS dim_channel (
  channel_key SERIAL PRIMARY KEY,
  channel_name TEXT NOT NULL,
  channel_type TEXT NOT NULL, -- paid, organic, referral, direct
  campaign_name TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(channel_name, campaign_name, utm_source, utm_medium, utm_campaign)
);

-- Date Dimension (for efficient date-based queries)
CREATE TABLE IF NOT EXISTS dim_date (
  date_key INT PRIMARY KEY,
  date_actual DATE NOT NULL UNIQUE,
  day_of_week INT, -- 1=Sunday, 7=Saturday
  day_of_week_name TEXT,
  day_of_month INT,
  day_of_year INT,
  week_of_year INT,
  month INT,
  month_name TEXT,
  quarter INT,
  year INT,
  is_weekend BOOLEAN,
  is_holiday BOOLEAN,
  fiscal_year INT,
  fiscal_quarter INT
);

-- ============================================================================
-- FACT TABLES (Metrics and Measures)
-- ============================================================================

-- Daily Lead Facts
CREATE TABLE IF NOT EXISTS f_leads_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  geo_key INT REFERENCES dim_geo(geo_key),
  service_key INT REFERENCES dim_service(service_key),
  channel_key INT REFERENCES dim_channel(channel_key),

  -- Lead Counts
  leads_submitted INT DEFAULT 0,
  leads_qualified INT DEFAULT 0,
  leads_spam INT DEFAULT 0,
  leads_unqualified INT DEFAULT 0,

  -- Quality Metrics
  avg_lead_score DECIMAL(5,2),
  high_priority_leads INT DEFAULT 0,

  -- Metadata
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, geo_key, service_key, channel_key)
);

-- Daily Contact Facts
CREATE TABLE IF NOT EXISTS f_contact_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  geo_key INT REFERENCES dim_geo(geo_key),
  service_key INT REFERENCES dim_service(service_key),

  -- Contact Metrics
  total_contact_attempts INT DEFAULT 0,
  first_contact_attempts INT DEFAULT 0,
  contacts_connected INT DEFAULT 0,
  contacts_voicemail INT DEFAULT 0,
  contacts_no_answer INT DEFAULT 0,

  -- Speed to Lead (in minutes)
  speed_to_lead_p50 INT, -- Median
  speed_to_lead_p90 INT, -- 90th percentile
  speed_to_lead_avg INT, -- Average
  speed_to_lead_min INT, -- Fastest
  speed_to_lead_max INT, -- Slowest

  -- Response Metrics
  leads_responded INT DEFAULT 0,
  response_rate DECIMAL(5,2),

  -- Metadata
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, geo_key, service_key)
);

-- Daily Appointment Facts
CREATE TABLE IF NOT EXISTS f_appointments_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  geo_key INT REFERENCES dim_geo(geo_key),
  service_key INT REFERENCES dim_service(service_key),

  -- Appointment Counts
  appointments_booked INT DEFAULT 0,
  appointments_confirmed INT DEFAULT 0,
  appointments_completed INT DEFAULT 0,
  appointments_cancelled INT DEFAULT 0,
  appointments_no_show INT DEFAULT 0,

  -- Conversion Metrics
  leads_to_appointments DECIMAL(5,2), -- Conversion rate
  no_show_rate DECIMAL(5,2),

  -- Metadata
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, geo_key, service_key)
);

-- Daily Job Facts
CREATE TABLE IF NOT EXISTS f_jobs_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  geo_key INT REFERENCES dim_geo(geo_key),
  service_key INT REFERENCES dim_service(service_key),

  -- Job Counts
  jobs_scheduled INT DEFAULT 0,
  jobs_in_progress INT DEFAULT 0,
  jobs_completed INT DEFAULT 0,
  jobs_won INT DEFAULT 0,
  jobs_lost INT DEFAULT 0,

  -- Financial Metrics
  total_estimated_value DECIMAL(12,2) DEFAULT 0,
  total_actual_value DECIMAL(12,2) DEFAULT 0,
  total_revenue DECIMAL(12,2) DEFAULT 0, -- Won job revenue

  -- Conversion Metrics
  win_rate DECIMAL(5,2),
  avg_job_value DECIMAL(10,2),

  -- Lost Reasons (for analysis)
  lost_price INT DEFAULT 0,
  lost_timing INT DEFAULT 0,
  lost_competitor INT DEFAULT 0,
  lost_no_response INT DEFAULT 0,
  lost_unqualified INT DEFAULT 0,
  lost_other INT DEFAULT 0,

  -- Metadata
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, geo_key, service_key)
);

-- Daily Cost Facts
CREATE TABLE IF NOT EXISTS f_costs_daily (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  channel_key INT REFERENCES dim_channel(channel_key),

  -- Cost Metrics
  total_cost DECIMAL(12,2) DEFAULT 0,
  total_impressions INT DEFAULT 0,
  total_clicks INT DEFAULT 0,

  -- Calculated Metrics
  cpc DECIMAL(10,2), -- Cost per click
  cpm DECIMAL(10,2), -- Cost per thousand impressions
  ctr DECIMAL(5,2), -- Click-through rate

  -- Metadata
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, channel_key)
);

-- Attribution Facts (Connects costs to outcomes)
CREATE TABLE IF NOT EXISTS f_attribution (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Dimensions
  date_key INT NOT NULL REFERENCES dim_date(date_key),
  account_key INT REFERENCES dim_account(account_key),
  channel_key INT REFERENCES dim_channel(channel_key),
  geo_key INT REFERENCES dim_geo(geo_key),
  service_key INT REFERENCES dim_service(service_key),

  -- Attribution Metrics
  attributed_leads INT DEFAULT 0,
  attributed_qualified_leads INT DEFAULT 0,
  attributed_appointments INT DEFAULT 0,
  attributed_jobs_won INT DEFAULT 0,
  attributed_revenue DECIMAL(12,2) DEFAULT 0,
  attributed_cost DECIMAL(12,2) DEFAULT 0,

  -- Calculated ROI Metrics
  cpql DECIMAL(10,2), -- Cost per qualified lead
  cpbj DECIMAL(10,2), -- Cost per booked job
  roas DECIMAL(5,2), -- Return on ad spend
  roi DECIMAL(5,2), -- Return on investment

  -- Metadata
  attribution_model TEXT DEFAULT 'last_touch',
  aggregated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(date_key, account_key, channel_key, geo_key, service_key)
);

-- ============================================================================
-- MATERIALIZED VIEWS (Pre-computed Metrics for Fast Queries)
-- ============================================================================

-- Funnel by Day and Account
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_funnel_by_day_account AS
SELECT
  dd.date_actual,
  da.account_id,
  da.account_name,

  -- Funnel Metrics
  COALESCE(SUM(fl.leads_submitted), 0) AS leads_submitted,
  COALESCE(SUM(fl.leads_qualified), 0) AS leads_qualified,
  COALESCE(SUM(fc.leads_responded), 0) AS leads_contacted,
  COALESCE(SUM(fa.appointments_booked), 0) AS appointments_booked,
  COALESCE(SUM(fj.jobs_won), 0) AS jobs_won,

  -- Conversion Rates
  CASE
    WHEN SUM(fl.leads_submitted) > 0 THEN
      ROUND((SUM(fl.leads_qualified)::DECIMAL / SUM(fl.leads_submitted)) * 100, 2)
    ELSE 0
  END AS qualified_rate,

  CASE
    WHEN SUM(fl.leads_qualified) > 0 THEN
      ROUND((SUM(fc.leads_responded)::DECIMAL / SUM(fl.leads_qualified)) * 100, 2)
    ELSE 0
  END AS contact_rate,

  CASE
    WHEN SUM(fc.leads_responded) > 0 THEN
      ROUND((SUM(fa.appointments_booked)::DECIMAL / SUM(fc.leads_responded)) * 100, 2)
    ELSE 0
  END AS booking_rate,

  CASE
    WHEN SUM(fa.appointments_booked) > 0 THEN
      ROUND((SUM(fj.jobs_won)::DECIMAL / SUM(fa.appointments_booked)) * 100, 2)
    ELSE 0
  END AS win_rate,

  CASE
    WHEN SUM(fl.leads_submitted) > 0 THEN
      ROUND((SUM(fj.jobs_won)::DECIMAL / SUM(fl.leads_submitted)) * 100, 2)
    ELSE 0
  END AS overall_conversion,

  -- Speed to Lead
  COALESCE(AVG(fc.speed_to_lead_p50), 0) AS speed_to_lead_median,
  COALESCE(AVG(fc.speed_to_lead_p90), 0) AS speed_to_lead_p90

FROM dim_date dd
CROSS JOIN dim_account da
LEFT JOIN f_leads_daily fl ON fl.date_key = dd.date_key AND fl.account_key = da.account_key
LEFT JOIN f_contact_daily fc ON fc.date_key = dd.date_key AND fc.account_key = da.account_key
LEFT JOIN f_appointments_daily fa ON fa.date_key = dd.date_key AND fa.account_key = da.account_key
LEFT JOIN f_jobs_daily fj ON fj.date_key = dd.date_key AND fj.account_key = da.account_key
WHERE da.is_active = true
GROUP BY dd.date_actual, da.account_id, da.account_name
ORDER BY dd.date_actual DESC, da.account_name;

-- Unit Economics by Source
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_unit_economics_by_source AS
SELECT
  dd.date_actual,
  da.account_id,
  da.account_name,
  dc.channel_name,
  dc.campaign_name,
  dc.utm_source,

  -- Volume Metrics
  COALESCE(SUM(fat.attributed_leads), 0) AS total_leads,
  COALESCE(SUM(fat.attributed_qualified_leads), 0) AS qualified_leads,
  COALESCE(SUM(fat.attributed_appointments), 0) AS appointments,
  COALESCE(SUM(fat.attributed_jobs_won), 0) AS jobs_won,

  -- Financial Metrics
  COALESCE(SUM(fat.attributed_cost), 0) AS total_cost,
  COALESCE(SUM(fat.attributed_revenue), 0) AS total_revenue,

  -- Unit Economics
  CASE
    WHEN SUM(fat.attributed_qualified_leads) > 0 THEN
      ROUND(SUM(fat.attributed_cost) / SUM(fat.attributed_qualified_leads), 2)
    ELSE 0
  END AS cpql,

  CASE
    WHEN SUM(fat.attributed_jobs_won) > 0 THEN
      ROUND(SUM(fat.attributed_cost) / SUM(fat.attributed_jobs_won), 2)
    ELSE 0
  END AS cpbj,

  CASE
    WHEN SUM(fat.attributed_cost) > 0 THEN
      ROUND((SUM(fat.attributed_revenue) / SUM(fat.attributed_cost)) * 100, 2)
    ELSE 0
  END AS roas,

  CASE
    WHEN SUM(fat.attributed_cost) > 0 THEN
      ROUND(((SUM(fat.attributed_revenue) - SUM(fat.attributed_cost)) / SUM(fat.attributed_cost)) * 100, 2)
    ELSE 0
  END AS roi

FROM dim_date dd
CROSS JOIN dim_account da
CROSS JOIN dim_channel dc
LEFT JOIN f_attribution fat ON
  fat.date_key = dd.date_key AND
  fat.account_key = da.account_key AND
  fat.channel_key = dc.channel_key
WHERE da.is_active = true AND dc.is_active = true
GROUP BY dd.date_actual, da.account_id, da.account_name, dc.channel_name, dc.campaign_name, dc.utm_source
HAVING SUM(fat.attributed_leads) > 0
ORDER BY dd.date_actual DESC, total_cost DESC;

-- Speed to Lead Distribution
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_speed_to_lead_distribution AS
SELECT
  dd.date_actual,
  da.account_id,
  da.account_name,

  -- Speed to Lead Percentiles
  COALESCE(AVG(fc.speed_to_lead_min), 0) AS stl_min,
  COALESCE(PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY fc.speed_to_lead_avg), 0) AS stl_p25,
  COALESCE(AVG(fc.speed_to_lead_p50), 0) AS stl_p50,
  COALESCE(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY fc.speed_to_lead_avg), 0) AS stl_p75,
  COALESCE(AVG(fc.speed_to_lead_p90), 0) AS stl_p90,
  COALESCE(AVG(fc.speed_to_lead_max), 0) AS stl_max,
  COALESCE(AVG(fc.speed_to_lead_avg), 0) AS stl_avg,

  -- Contact Counts
  COALESCE(SUM(fc.total_contact_attempts), 0) AS total_contacts,
  COALESCE(SUM(fc.first_contact_attempts), 0) AS first_contacts,

  -- SLA Compliance (assuming 5 min target for P50, 15 min for any lead)
  CASE
    WHEN AVG(fc.speed_to_lead_p50) <= 5 THEN true
    ELSE false
  END AS meets_p50_sla,

  CASE
    WHEN AVG(fc.speed_to_lead_max) <= 15 THEN true
    ELSE false
  END AS meets_max_sla

FROM dim_date dd
CROSS JOIN dim_account da
LEFT JOIN f_contact_daily fc ON fc.date_key = dd.date_key AND fc.account_key = da.account_key
WHERE da.is_active = true
GROUP BY dd.date_actual, da.account_id, da.account_name
HAVING SUM(fc.total_contact_attempts) > 0
ORDER BY dd.date_actual DESC;

-- ============================================================================
-- INDEXES FOR FACT TABLES
-- ============================================================================

-- f_leads_daily indexes
CREATE INDEX IF NOT EXISTS idx_f_leads_daily_date ON f_leads_daily(date_key);
CREATE INDEX IF NOT EXISTS idx_f_leads_daily_account ON f_leads_daily(account_key);
CREATE INDEX IF NOT EXISTS idx_f_leads_daily_geo ON f_leads_daily(geo_key);
CREATE INDEX IF NOT EXISTS idx_f_leads_daily_service ON f_leads_daily(service_key);
CREATE INDEX IF NOT EXISTS idx_f_leads_daily_channel ON f_leads_daily(channel_key);

-- f_contact_daily indexes
CREATE INDEX IF NOT EXISTS idx_f_contact_daily_date ON f_contact_daily(date_key);
CREATE INDEX IF NOT EXISTS idx_f_contact_daily_account ON f_contact_daily(account_key);
CREATE INDEX IF NOT EXISTS idx_f_contact_daily_geo ON f_contact_daily(geo_key);
CREATE INDEX IF NOT EXISTS idx_f_contact_daily_service ON f_contact_daily(service_key);

-- f_appointments_daily indexes
CREATE INDEX IF NOT EXISTS idx_f_appointments_daily_date ON f_appointments_daily(date_key);
CREATE INDEX IF NOT EXISTS idx_f_appointments_daily_account ON f_appointments_daily(account_key);
CREATE INDEX IF NOT EXISTS idx_f_appointments_daily_geo ON f_appointments_daily(geo_key);
CREATE INDEX IF NOT EXISTS idx_f_appointments_daily_service ON f_appointments_daily(service_key);

-- f_jobs_daily indexes
CREATE INDEX IF NOT EXISTS idx_f_jobs_daily_date ON f_jobs_daily(date_key);
CREATE INDEX IF NOT EXISTS idx_f_jobs_daily_account ON f_jobs_daily(account_key);
CREATE INDEX IF NOT EXISTS idx_f_jobs_daily_geo ON f_jobs_daily(geo_key);
CREATE INDEX IF NOT EXISTS idx_f_jobs_daily_service ON f_jobs_daily(service_key);

-- f_costs_daily indexes
CREATE INDEX IF NOT EXISTS idx_f_costs_daily_date ON f_costs_daily(date_key);
CREATE INDEX IF NOT EXISTS idx_f_costs_daily_account ON f_costs_daily(account_key);
CREATE INDEX IF NOT EXISTS idx_f_costs_daily_channel ON f_costs_daily(channel_key);

-- f_attribution indexes
CREATE INDEX IF NOT EXISTS idx_f_attribution_date ON f_attribution(date_key);
CREATE INDEX IF NOT EXISTS idx_f_attribution_account ON f_attribution(account_key);
CREATE INDEX IF NOT EXISTS idx_f_attribution_channel ON f_attribution(channel_key);
CREATE INDEX IF NOT EXISTS idx_f_attribution_geo ON f_attribution(geo_key);
CREATE INDEX IF NOT EXISTS idx_f_attribution_service ON f_attribution(service_key);

-- ============================================================================
-- INDEXES FOR DIMENSION TABLES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_dim_account_id ON dim_account(account_id);
CREATE INDEX IF NOT EXISTS idx_dim_account_active ON dim_account(is_active);
CREATE INDEX IF NOT EXISTS idx_dim_geo_zip ON dim_geo(zip_code);
CREATE INDEX IF NOT EXISTS idx_dim_geo_state ON dim_geo(state_code);
CREATE INDEX IF NOT EXISTS idx_dim_service_category ON dim_service(service_category);
CREATE INDEX IF NOT EXISTS idx_dim_channel_name ON dim_channel(channel_name);
CREATE INDEX IF NOT EXISTS idx_dim_channel_utm_source ON dim_channel(utm_source);
CREATE INDEX IF NOT EXISTS idx_dim_date_actual ON dim_date(date_actual);
CREATE INDEX IF NOT EXISTS idx_dim_date_year_month ON dim_date(year, month);

-- ============================================================================
-- INDEXES FOR MATERIALIZED VIEWS
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_funnel_date_account ON mv_funnel_by_day_account(date_actual, account_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_unit_econ_date_account_channel ON mv_unit_economics_by_source(date_actual, account_id, channel_name, campaign_name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_stl_dist_date_account ON mv_speed_to_lead_distribution(date_actual, account_id);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_dim_account_updated_at BEFORE UPDATE ON dim_account
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- TABLE COMMENTS
-- ============================================================================

COMMENT ON TABLE dim_account IS 'Account dimension for provider organizations';
COMMENT ON TABLE dim_geo IS 'Geography dimension with ZIP codes and metro areas';
COMMENT ON TABLE dim_service IS 'Service category dimension';
COMMENT ON TABLE dim_channel IS 'Marketing channel and campaign dimension';
COMMENT ON TABLE dim_date IS 'Date dimension for efficient time-based queries';

COMMENT ON TABLE f_leads_daily IS 'Daily aggregated lead metrics';
COMMENT ON TABLE f_contact_daily IS 'Daily aggregated contact attempt metrics with speed-to-lead';
COMMENT ON TABLE f_appointments_daily IS 'Daily aggregated appointment metrics';
COMMENT ON TABLE f_jobs_daily IS 'Daily aggregated job outcome metrics';
COMMENT ON TABLE f_costs_daily IS 'Daily aggregated marketing cost metrics';
COMMENT ON TABLE f_attribution IS 'Attribution facts connecting costs to outcomes';

COMMENT ON MATERIALIZED VIEW mv_funnel_by_day_account IS 'Pre-computed funnel metrics by day and account for fast dashboard queries';
COMMENT ON MATERIALIZED VIEW mv_unit_economics_by_source IS 'Pre-computed unit economics (CPQL, CPBJ, ROAS, ROI) by marketing source';
COMMENT ON MATERIALIZED VIEW mv_speed_to_lead_distribution IS 'Pre-computed speed-to-lead distribution with SLA compliance tracking';
