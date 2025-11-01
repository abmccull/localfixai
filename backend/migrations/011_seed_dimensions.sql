-- LocalFix.ai Analytics Dimension Seeding
-- Migration: 011 - Seed Dimension Tables
-- Date: 2025-10-28
-- Purpose: Populate dimension tables with initial reference data

-- ============================================================================
-- POPULATE DATE DIMENSION (2024-2026)
-- ============================================================================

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
  false AS is_holiday, -- Can be updated with actual holidays
  EXTRACT(YEAR FROM d) AS fiscal_year,
  EXTRACT(QUARTER FROM d) AS fiscal_quarter
FROM generate_series('2024-01-01'::DATE, '2026-12-31'::DATE, '1 day'::INTERVAL) AS d
ON CONFLICT (date_actual) DO NOTHING;

-- Mark major US holidays as holidays
UPDATE dim_date SET is_holiday = true WHERE
  (month = 1 AND day_of_month = 1) OR -- New Year's Day
  (month = 7 AND day_of_month = 4) OR -- Independence Day
  (month = 12 AND day_of_month = 25) OR -- Christmas
  (month = 11 AND day_of_week = 5 AND day_of_month BETWEEN 22 AND 28); -- Thanksgiving (4th Thursday)

-- ============================================================================
-- POPULATE SERVICE DIMENSION
-- ============================================================================

INSERT INTO dim_service (service_category, service_display_name, service_group, is_emergency_eligible, avg_job_value)
VALUES
  ('plumbing', 'Plumbing', 'home_services', true, 350.00),
  ('electrical', 'Electrical', 'home_services', true, 400.00),
  ('hvac', 'HVAC', 'home_services', true, 500.00),
  ('roofing', 'Roofing', 'home_services', false, 8000.00),
  ('painting', 'Painting', 'home_services', false, 2500.00),
  ('landscaping', 'Landscaping', 'home_services', false, 1500.00),
  ('pest_control', 'Pest Control', 'home_services', true, 250.00),
  ('appliance_repair', 'Appliance Repair', 'home_services', false, 200.00),
  ('garage_door', 'Garage Door Repair', 'home_services', false, 300.00),
  ('locksmith', 'Locksmith', 'home_services', true, 150.00),
  ('cleaning', 'Cleaning Services', 'home_services', false, 200.00),
  ('handyman', 'Handyman', 'home_services', false, 250.00),
  ('flooring', 'Flooring', 'home_services', false, 4000.00),
  ('windows', 'Window Installation', 'home_services', false, 5000.00),
  ('tree_service', 'Tree Service', 'home_services', false, 1200.00)
ON CONFLICT (service_category) DO UPDATE SET
  service_display_name = EXCLUDED.service_display_name,
  avg_job_value = EXCLUDED.avg_job_value;

-- ============================================================================
-- POPULATE ACCOUNT DIMENSION (from existing provider_org)
-- ============================================================================

INSERT INTO dim_account (account_id, account_name, account_type, categories, service_areas, first_seen_date, is_active)
SELECT
  id AS account_id,
  name AS account_name,
  CASE
    WHEN cardinality(categories) = 1 THEN 'solo'
    WHEN cardinality(categories) <= 3 THEN 'small_team'
    ELSE 'enterprise'
  END AS account_type,
  categories,
  service_areas,
  DATE(created_at) AS first_seen_date,
  true AS is_active
FROM provider_org
ON CONFLICT (account_id) DO UPDATE SET
  account_name = EXCLUDED.account_name,
  categories = EXCLUDED.categories,
  service_areas = EXCLUDED.service_areas,
  is_active = EXCLUDED.is_active;

-- ============================================================================
-- POPULATE GEO DIMENSION (sample ZIP codes - expand as needed)
-- ============================================================================

INSERT INTO dim_geo (zip_code, city, state, state_code, county, region, metro_area, timezone)
VALUES
  -- California
  ('94102', 'San Francisco', 'California', 'CA', 'San Francisco', 'West', 'San Francisco-Oakland-Berkeley', 'America/Los_Angeles'),
  ('90210', 'Beverly Hills', 'California', 'CA', 'Los Angeles', 'West', 'Los Angeles-Long Beach-Anaheim', 'America/Los_Angeles'),
  ('92101', 'San Diego', 'California', 'CA', 'San Diego', 'West', 'San Diego-Chula Vista-Carlsbad', 'America/Los_Angeles'),
  ('94301', 'Palo Alto', 'California', 'CA', 'Santa Clara', 'West', 'San Jose-Sunnyvale-Santa Clara', 'America/Los_Angeles'),

  -- New York
  ('10001', 'New York', 'New York', 'NY', 'New York', 'Northeast', 'New York-Newark-Jersey City', 'America/New_York'),
  ('11201', 'Brooklyn', 'New York', 'NY', 'Kings', 'Northeast', 'New York-Newark-Jersey City', 'America/New_York'),
  ('14202', 'Buffalo', 'New York', 'NY', 'Erie', 'Northeast', 'Buffalo-Cheektowaga', 'America/New_York'),

  -- Texas
  ('78701', 'Austin', 'Texas', 'TX', 'Travis', 'Southwest', 'Austin-Round Rock-Georgetown', 'America/Chicago'),
  ('75201', 'Dallas', 'Texas', 'TX', 'Dallas', 'Southwest', 'Dallas-Fort Worth-Arlington', 'America/Chicago'),
  ('77002', 'Houston', 'Texas', 'TX', 'Harris', 'Southwest', 'Houston-The Woodlands-Sugar Land', 'America/Chicago'),

  -- Florida
  ('33101', 'Miami', 'Florida', 'FL', 'Miami-Dade', 'Southeast', 'Miami-Fort Lauderdale-Pompano Beach', 'America/New_York'),
  ('32801', 'Orlando', 'Florida', 'FL', 'Orange', 'Southeast', 'Orlando-Kissimmee-Sanford', 'America/New_York'),
  ('33602', 'Tampa', 'Florida', 'FL', 'Hillsborough', 'Southeast', 'Tampa-St. Petersburg-Clearwater', 'America/New_York'),

  -- Illinois
  ('60601', 'Chicago', 'Illinois', 'IL', 'Cook', 'Midwest', 'Chicago-Naperville-Elgin', 'America/Chicago'),

  -- Washington
  ('98101', 'Seattle', 'Washington', 'WA', 'King', 'West', 'Seattle-Tacoma-Bellevue', 'America/Los_Angeles'),

  -- Massachusetts
  ('02101', 'Boston', 'Massachusetts', 'MA', 'Suffolk', 'Northeast', 'Boston-Cambridge-Newton', 'America/New_York')

ON CONFLICT (zip_code) DO UPDATE SET
  city = EXCLUDED.city,
  state = EXCLUDED.state,
  state_code = EXCLUDED.state_code,
  county = EXCLUDED.county,
  region = EXCLUDED.region,
  metro_area = EXCLUDED.metro_area,
  timezone = EXCLUDED.timezone;

-- ============================================================================
-- POPULATE CHANNEL DIMENSION (common marketing channels)
-- ============================================================================

INSERT INTO dim_channel (channel_name, channel_type, campaign_name, utm_source, utm_medium, utm_campaign, is_active)
VALUES
  -- Paid Channels
  ('Google Ads - Search', 'paid', 'Home Services - Plumbing', 'google', 'cpc', 'plumbing_emergency', true),
  ('Google Ads - Search', 'paid', 'Home Services - HVAC', 'google', 'cpc', 'hvac_repair', true),
  ('Google Ads - Display', 'paid', 'Brand Awareness', 'google', 'display', 'brand_awareness', true),
  ('Facebook Ads', 'paid', 'Lead Gen - Home Services', 'facebook', 'cpc', 'home_services_leads', true),
  ('Facebook Ads', 'paid', 'Retargeting', 'facebook', 'cpc', 'retargeting', true),

  -- Organic Channels
  ('Organic Search', 'organic', NULL, 'google', 'organic', NULL, true),
  ('Organic Social', 'organic', NULL, 'facebook', 'organic', NULL, true),

  -- Referral Channels
  ('Partner Referral', 'referral', 'Angi Partnership', 'angi', 'referral', 'partner_network', true),
  ('Customer Referral', 'referral', 'Word of Mouth', 'referral', 'direct', 'customer_referral', true),

  -- Direct
  ('Direct Traffic', 'direct', NULL, 'direct', 'none', NULL, true),
  ('Email Campaign', 'direct', 'Newsletter', 'email', 'email', 'newsletter', true)

ON CONFLICT (channel_name, campaign_name, utm_source, utm_medium, utm_campaign) DO UPDATE SET
  channel_type = EXCLUDED.channel_type,
  is_active = EXCLUDED.is_active;

-- ============================================================================
-- HELPER FUNCTION: Refresh All Materialized Views
-- ============================================================================

CREATE OR REPLACE FUNCTION refresh_analytics_materialized_views()
RETURNS void AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_unit_economics_by_source;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_speed_to_lead_distribution;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_service_performance_by_geo;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_account_performance_summary;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_lead_quality_metrics;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_contact_performance;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_revenue_attribution_by_channel;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION refresh_analytics_materialized_views IS 'Refreshes all analytics materialized views concurrently';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Verify dimension tables are populated
DO $$
DECLARE
  date_count INT;
  service_count INT;
  account_count INT;
  geo_count INT;
  channel_count INT;
BEGIN
  SELECT COUNT(*) INTO date_count FROM dim_date;
  SELECT COUNT(*) INTO service_count FROM dim_service;
  SELECT COUNT(*) INTO account_count FROM dim_account;
  SELECT COUNT(*) INTO geo_count FROM dim_geo;
  SELECT COUNT(*) INTO channel_count FROM dim_channel;

  RAISE NOTICE 'Dimension table counts:';
  RAISE NOTICE '  dim_date: % rows', date_count;
  RAISE NOTICE '  dim_service: % rows', service_count;
  RAISE NOTICE '  dim_account: % rows', account_count;
  RAISE NOTICE '  dim_geo: % rows', geo_count;
  RAISE NOTICE '  dim_channel: % rows', channel_count;
END $$;
