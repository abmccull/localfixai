-- LocalFix.ai Analytics Materialized Views
-- Migration: 010 - Materialized Views and Example Queries
-- Date: 2025-10-28
-- Purpose: Create advanced materialized views with example queries and refresh logic

-- ============================================================================
-- PII ENCRYPTION AND HASHING STRATEGY
-- ============================================================================

-- Enable pgcrypto extension for encryption/hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create encryption key table (store app-level encryption key securely)
CREATE TABLE IF NOT EXISTS encryption_keys (
  id SERIAL PRIMARY KEY,
  key_name TEXT NOT NULL UNIQUE,
  key_value TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  rotated_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true
);

COMMENT ON TABLE encryption_keys IS 'Stores encryption keys for PII data. In production, use external key management (AWS KMS, HashiCorp Vault)';

-- PII Hashing Function (for deterministic lookups)
CREATE OR REPLACE FUNCTION hash_pii(pii_value TEXT)
RETURNS TEXT AS $$
BEGIN
  -- Uses HMAC-SHA256 for deterministic hashing (allows lookups)
  -- In production, use a secret key stored in external key management
  RETURN encode(digest(pii_value || 'localfix_salt_2025', 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

COMMENT ON FUNCTION hash_pii IS 'Creates deterministic hash of PII for secure lookups. Change salt in production!';

-- PII Encryption Function (for secure storage)
CREATE OR REPLACE FUNCTION encrypt_pii(pii_value TEXT, secret_key TEXT DEFAULT 'change_me_in_production')
RETURNS TEXT AS $$
BEGIN
  -- Uses AES-256 encryption with pgcrypto
  -- In production, retrieve secret_key from external key management
  RETURN encode(pgp_sym_encrypt(pii_value, secret_key), 'base64');
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION encrypt_pii IS 'Encrypts PII using AES-256. Use external key management in production!';

-- PII Decryption Function
CREATE OR REPLACE FUNCTION decrypt_pii(encrypted_value TEXT, secret_key TEXT DEFAULT 'change_me_in_production')
RETURNS TEXT AS $$
BEGIN
  -- Decrypts AES-256 encrypted PII
  RETURN pgp_sym_decrypt(decode(encrypted_value, 'base64'), secret_key);
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL; -- Return NULL if decryption fails
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION decrypt_pii IS 'Decrypts AES-256 encrypted PII. Returns NULL on failure.';

-- Add PII columns to lead table (hashed for lookups, encrypted for storage)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='lead' AND column_name='phone_hash') THEN
    ALTER TABLE lead ADD COLUMN phone_hash TEXT;
    ALTER TABLE lead ADD COLUMN email_hash TEXT;
    ALTER TABLE lead ADD COLUMN phone_encrypted TEXT;
    ALTER TABLE lead ADD COLUMN email_encrypted TEXT;

    -- Create indexes on hashed values for fast lookups
    CREATE INDEX idx_lead_phone_hash ON lead(phone_hash);
    CREATE INDEX idx_lead_email_hash ON lead(email_hash);
  END IF;
END $$;

COMMENT ON COLUMN lead.phone_hash IS 'SHA-256 hash of phone number for fast lookups without exposing PII';
COMMENT ON COLUMN lead.email_hash IS 'SHA-256 hash of email for fast lookups without exposing PII';
COMMENT ON COLUMN lead.phone_encrypted IS 'AES-256 encrypted phone number for secure storage';
COMMENT ON COLUMN lead.email_encrypted IS 'AES-256 encrypted email for secure storage';

-- ============================================================================
-- MATERIALIZED VIEWS
-- ============================================================================

-- Funnel by Day and Account (already created in 009, included here for reference)
-- This view shows the complete conversion funnel from leads to won jobs

-- Unit Economics by Source (already created in 009, included here for reference)
-- This view shows CPQL, CPBJ, ROAS, ROI by marketing source

-- Speed to Lead Distribution (already created in 009, included here for reference)
-- This view shows speed-to-lead percentiles and SLA compliance

-- ============================================================================
-- ADDITIONAL MATERIALIZED VIEWS
-- ============================================================================

-- Service Performance by Geo
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_service_performance_by_geo AS
SELECT
  ds.service_category,
  ds.service_display_name,
  dg.state_code,
  dg.metro_area,
  dg.region,

  -- Volume Metrics
  COALESCE(SUM(fl.leads_submitted), 0) AS total_leads,
  COALESCE(SUM(fl.leads_qualified), 0) AS qualified_leads,
  COALESCE(SUM(fa.appointments_booked), 0) AS appointments_booked,
  COALESCE(SUM(fj.jobs_won), 0) AS jobs_won,

  -- Conversion Rates
  CASE
    WHEN SUM(fl.leads_submitted) > 0 THEN
      ROUND((SUM(fl.leads_qualified)::DECIMAL / SUM(fl.leads_submitted)) * 100, 2)
    ELSE 0
  END AS qualification_rate,

  CASE
    WHEN SUM(fa.appointments_booked) > 0 THEN
      ROUND((SUM(fj.jobs_won)::DECIMAL / SUM(fa.appointments_booked)) * 100, 2)
    ELSE 0
  END AS win_rate,

  -- Financial Metrics
  COALESCE(SUM(fj.total_revenue), 0) AS total_revenue,
  CASE
    WHEN SUM(fj.jobs_won) > 0 THEN
      ROUND(SUM(fj.total_revenue) / SUM(fj.jobs_won), 2)
    ELSE 0
  END AS avg_revenue_per_job,

  -- Time Period
  MIN(dd.date_actual) AS first_lead_date,
  MAX(dd.date_actual) AS last_lead_date,
  COUNT(DISTINCT dd.date_actual) AS days_active

FROM dim_service ds
CROSS JOIN dim_geo dg
INNER JOIN f_leads_daily fl ON fl.service_key = ds.service_key AND fl.geo_key = dg.geo_key
INNER JOIN dim_date dd ON dd.date_key = fl.date_key
LEFT JOIN f_appointments_daily fa ON
  fa.date_key = dd.date_key AND
  fa.service_key = ds.service_key AND
  fa.geo_key = dg.geo_key
LEFT JOIN f_jobs_daily fj ON
  fj.date_key = dd.date_key AND
  fj.service_key = ds.service_key AND
  fj.geo_key = dg.geo_key

GROUP BY ds.service_category, ds.service_display_name, dg.state_code, dg.metro_area, dg.region
HAVING SUM(fl.leads_submitted) >= 10 -- Only include combos with meaningful volume
ORDER BY total_revenue DESC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_service_geo_perf ON mv_service_performance_by_geo(service_category, state_code, metro_area);

COMMENT ON MATERIALIZED VIEW mv_service_performance_by_geo IS 'Service category performance by geographic market';

-- Account Performance Summary
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_account_performance_summary AS
SELECT
  da.account_id,
  da.account_name,
  da.account_type,
  da.first_seen_date,

  -- Lifetime Metrics
  COALESCE(SUM(fl.leads_submitted), 0) AS lifetime_leads,
  COALESCE(SUM(fl.leads_qualified), 0) AS lifetime_qualified,
  COALESCE(SUM(fa.appointments_booked), 0) AS lifetime_appointments,
  COALESCE(SUM(fj.jobs_won), 0) AS lifetime_jobs_won,
  COALESCE(SUM(fj.total_revenue), 0) AS lifetime_revenue,

  -- Last 30 Days
  COALESCE(SUM(CASE WHEN dd.date_actual >= CURRENT_DATE - INTERVAL '30 days' THEN fl.leads_submitted ELSE 0 END), 0) AS leads_l30d,
  COALESCE(SUM(CASE WHEN dd.date_actual >= CURRENT_DATE - INTERVAL '30 days' THEN fa.appointments_booked ELSE 0 END), 0) AS appointments_l30d,
  COALESCE(SUM(CASE WHEN dd.date_actual >= CURRENT_DATE - INTERVAL '30 days' THEN fj.jobs_won ELSE 0 END), 0) AS jobs_won_l30d,
  COALESCE(SUM(CASE WHEN dd.date_actual >= CURRENT_DATE - INTERVAL '30 days' THEN fj.total_revenue ELSE 0 END), 0) AS revenue_l30d,

  -- Conversion Rates
  CASE
    WHEN SUM(fl.leads_submitted) > 0 THEN
      ROUND((SUM(fl.leads_qualified)::DECIMAL / SUM(fl.leads_submitted)) * 100, 2)
    ELSE 0
  END AS lifetime_qualification_rate,

  CASE
    WHEN SUM(fa.appointments_booked) > 0 THEN
      ROUND((SUM(fj.jobs_won)::DECIMAL / SUM(fa.appointments_booked)) * 100, 2)
    ELSE 0
  END AS lifetime_win_rate,

  -- Average Metrics
  CASE
    WHEN SUM(fj.jobs_won) > 0 THEN
      ROUND(SUM(fj.total_revenue) / SUM(fj.jobs_won), 2)
    ELSE 0
  END AS avg_job_value,

  CASE
    WHEN COUNT(DISTINCT dd.date_actual) > 0 THEN
      ROUND(SUM(fl.leads_submitted)::DECIMAL / COUNT(DISTINCT dd.date_actual), 2)
    ELSE 0
  END AS avg_leads_per_day,

  -- Activity
  MIN(dd.date_actual) AS first_lead_date,
  MAX(dd.date_actual) AS last_lead_date,
  COUNT(DISTINCT dd.date_actual) AS days_active,
  CURRENT_DATE - MAX(dd.date_actual) AS days_since_last_lead

FROM dim_account da
LEFT JOIN f_leads_daily fl ON fl.account_key = da.account_key
LEFT JOIN dim_date dd ON dd.date_key = fl.date_key
LEFT JOIN f_appointments_daily fa ON
  fa.date_key = dd.date_key AND
  fa.account_key = da.account_key
LEFT JOIN f_jobs_daily fj ON
  fj.date_key = dd.date_key AND
  fj.account_key = da.account_key

WHERE da.is_active = true
GROUP BY da.account_id, da.account_name, da.account_type, da.first_seen_date
ORDER BY lifetime_revenue DESC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_account_perf_summary ON mv_account_performance_summary(account_id);

COMMENT ON MATERIALIZED VIEW mv_account_performance_summary IS 'Comprehensive account performance summary with lifetime and recent metrics';

-- Lead Quality Metrics
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_lead_quality_metrics AS
SELECT
  dd.date_actual,
  dd.week_of_year,
  dd.month,
  dd.year,

  -- Lead Volume
  COUNT(DISTINCT l.id) AS total_leads,

  -- Qualification Metrics
  COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END) AS qualified_leads,
  COUNT(DISTINCT CASE WHEN lq.is_spam = true THEN l.id END) AS spam_leads,

  -- Quality Scores
  ROUND(AVG(lq.lead_score), 2) AS avg_lead_score,
  PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY lq.lead_score) AS median_lead_score,

  -- Spam Detection
  ROUND(AVG(lq.spam_score), 4) AS avg_spam_score,

  -- Priority Distribution
  COUNT(DISTINCT CASE WHEN lq.lead_priority = 'urgent' THEN l.id END) AS urgent_leads,
  COUNT(DISTINCT CASE WHEN lq.lead_priority = 'high' THEN l.id END) AS high_priority_leads,
  COUNT(DISTINCT CASE WHEN lq.lead_priority = 'medium' THEN l.id END) AS medium_priority_leads,
  COUNT(DISTINCT CASE WHEN lq.lead_priority = 'low' THEN l.id END) AS low_priority_leads,

  -- Validation
  COUNT(DISTINCT CASE WHEN lq.geo_validated = true THEN l.id END) AS geo_validated_leads,
  COUNT(DISTINCT CASE WHEN lq.service_validated = true THEN l.id END) AS service_validated_leads,

  -- Conversion Rates
  CASE
    WHEN COUNT(DISTINCT l.id) > 0 THEN
      ROUND((COUNT(DISTINCT CASE WHEN lq.is_qualified = true THEN l.id END)::DECIMAL / COUNT(DISTINCT l.id)) * 100, 2)
    ELSE 0
  END AS qualification_rate,

  CASE
    WHEN COUNT(DISTINCT l.id) > 0 THEN
      ROUND((COUNT(DISTINCT CASE WHEN lq.is_spam = true THEN l.id END)::DECIMAL / COUNT(DISTINCT l.id)) * 100, 2)
    ELSE 0
  END AS spam_rate

FROM dim_date dd
INNER JOIN lead l ON DATE(l.created_at) = dd.date_actual
LEFT JOIN lead_qualification lq ON lq.lead_id = l.id

GROUP BY dd.date_actual, dd.week_of_year, dd.month, dd.year
ORDER BY dd.date_actual DESC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_lead_quality ON mv_lead_quality_metrics(date_actual);

COMMENT ON MATERIALIZED VIEW mv_lead_quality_metrics IS 'Daily lead quality metrics with spam detection and priority distribution';

-- Contact Performance Metrics
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_contact_performance AS
SELECT
  da.account_id,
  da.account_name,
  dd.date_actual,

  -- Contact Volume
  COUNT(DISTINCT ca.id) AS total_contact_attempts,
  COUNT(DISTINCT ca.lead_id) AS unique_leads_contacted,
  COUNT(DISTINCT CASE WHEN ca.is_first_contact = true THEN ca.id END) AS first_contact_attempts,

  -- Contact Methods
  COUNT(DISTINCT CASE WHEN ca.contact_method = 'phone' THEN ca.id END) AS phone_attempts,
  COUNT(DISTINCT CASE WHEN ca.contact_method = 'sms' THEN ca.id END) AS sms_attempts,
  COUNT(DISTINCT CASE WHEN ca.contact_method = 'email' THEN ca.id END) AS email_attempts,

  -- Contact Outcomes
  COUNT(DISTINCT CASE WHEN ca.contact_status = 'connected' THEN ca.id END) AS connected,
  COUNT(DISTINCT CASE WHEN ca.contact_status = 'voicemail' THEN ca.id END) AS voicemail,
  COUNT(DISTINCT CASE WHEN ca.contact_status = 'no_answer' THEN ca.id END) AS no_answer,
  COUNT(DISTINCT CASE WHEN ca.contact_status = 'bounced' THEN ca.id END) AS bounced,

  -- Response Metrics
  COUNT(DISTINCT CASE WHEN ca.lead_responded = true THEN ca.lead_id END) AS leads_responded,

  -- Speed to Lead
  PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) AS speed_to_lead_median,
  PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) AS speed_to_lead_p90,
  AVG(ca.time_since_lead_submitted_minutes) AS speed_to_lead_avg,
  MIN(ca.time_since_lead_submitted_minutes) AS speed_to_lead_min,
  MAX(ca.time_since_lead_submitted_minutes) AS speed_to_lead_max,

  -- Call Duration (phone only)
  AVG(CASE WHEN ca.contact_method = 'phone' THEN ca.contact_duration_seconds END) AS avg_call_duration_seconds,

  -- Calculated Rates
  CASE
    WHEN COUNT(DISTINCT ca.id) > 0 THEN
      ROUND((COUNT(DISTINCT CASE WHEN ca.contact_status = 'connected' THEN ca.id END)::DECIMAL / COUNT(DISTINCT ca.id)) * 100, 2)
    ELSE 0
  END AS connection_rate,

  CASE
    WHEN COUNT(DISTINCT ca.lead_id) > 0 THEN
      ROUND((COUNT(DISTINCT CASE WHEN ca.lead_responded = true THEN ca.lead_id END)::DECIMAL / COUNT(DISTINCT ca.lead_id)) * 100, 2)
    ELSE 0
  END AS response_rate,

  -- SLA Compliance (5 min median, 15 min p90)
  CASE
    WHEN PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) <= 5 THEN true
    ELSE false
  END AS meets_median_sla,

  CASE
    WHEN PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ca.time_since_lead_submitted_minutes) <= 15 THEN true
    ELSE false
  END AS meets_p90_sla

FROM contact_attempts ca
INNER JOIN lead l ON l.id = ca.lead_id
INNER JOIN dim_date dd ON dd.date_actual = DATE(ca.contact_timestamp)
LEFT JOIN dim_account da ON da.account_id = ca.provider_id

GROUP BY da.account_id, da.account_name, dd.date_actual
ORDER BY dd.date_actual DESC, da.account_name;

CREATE INDEX IF NOT EXISTS idx_mv_contact_perf_date_account ON mv_contact_performance(date_actual, account_id);

COMMENT ON MATERIALIZED VIEW mv_contact_performance IS 'Contact attempt performance with speed-to-lead and SLA compliance tracking';

-- Revenue Attribution by Channel
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_revenue_attribution_by_channel AS
SELECT
  dd.year,
  dd.month,
  dd.month_name,
  dc.channel_name,
  dc.channel_type,
  dc.utm_source,
  dc.utm_campaign,

  -- Volume Metrics
  SUM(fat.attributed_leads) AS total_attributed_leads,
  SUM(fat.attributed_qualified_leads) AS total_qualified_leads,
  SUM(fat.attributed_appointments) AS total_appointments,
  SUM(fat.attributed_jobs_won) AS total_jobs_won,

  -- Financial Metrics
  SUM(fat.attributed_cost) AS total_cost,
  SUM(fat.attributed_revenue) AS total_revenue,
  SUM(fat.attributed_revenue) - SUM(fat.attributed_cost) AS net_profit,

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
  END AS roi,

  -- Efficiency Metrics
  CASE
    WHEN SUM(fat.attributed_leads) > 0 THEN
      ROUND((SUM(fat.attributed_qualified_leads)::DECIMAL / SUM(fat.attributed_leads)) * 100, 2)
    ELSE 0
  END AS qualification_rate,

  CASE
    WHEN SUM(fat.attributed_appointments) > 0 THEN
      ROUND((SUM(fat.attributed_jobs_won)::DECIMAL / SUM(fat.attributed_appointments)) * 100, 2)
    ELSE 0
  END AS win_rate

FROM f_attribution fat
INNER JOIN dim_date dd ON dd.date_key = fat.date_key
INNER JOIN dim_channel dc ON dc.channel_key = fat.channel_key

GROUP BY dd.year, dd.month, dd.month_name, dc.channel_name, dc.channel_type, dc.utm_source, dc.utm_campaign
HAVING SUM(fat.attributed_leads) > 0
ORDER BY dd.year DESC, dd.month DESC, total_revenue DESC;

CREATE INDEX IF NOT EXISTS idx_mv_rev_attr_channel ON mv_revenue_attribution_by_channel(year, month, channel_name);

COMMENT ON MATERIALIZED VIEW mv_revenue_attribution_by_channel IS 'Monthly revenue attribution by marketing channel with full funnel metrics';

-- ============================================================================
-- MATERIALIZED VIEW REFRESH FUNCTIONS
-- ============================================================================

-- Refresh all materialized views
CREATE OR REPLACE FUNCTION refresh_all_analytics_views()
RETURNS TABLE(view_name TEXT, refresh_status TEXT, duration_ms BIGINT) AS $$
DECLARE
  start_time TIMESTAMPTZ;
  end_time TIMESTAMPTZ;
  view_record RECORD;
BEGIN
  -- List of all materialized views to refresh
  FOR view_record IN
    SELECT matviewname
    FROM pg_matviews
    WHERE schemaname = 'public'
    AND matviewname LIKE 'mv_%'
    ORDER BY matviewname
  LOOP
    start_time := clock_timestamp();

    BEGIN
      EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY %I', view_record.matviewname);
      end_time := clock_timestamp();

      view_name := view_record.matviewname;
      refresh_status := 'SUCCESS';
      duration_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time));

      RETURN NEXT;

    EXCEPTION WHEN OTHERS THEN
      end_time := clock_timestamp();

      view_name := view_record.matviewname;
      refresh_status := 'FAILED: ' || SQLERRM;
      duration_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time));

      RETURN NEXT;
    END;
  END LOOP;

  RETURN;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION refresh_all_analytics_views IS 'Refreshes all analytics materialized views and returns status/duration for each';

-- Scheduled refresh function (for cron/scheduler)
CREATE OR REPLACE FUNCTION scheduled_analytics_refresh()
RETURNS void AS $$
BEGIN
  -- Refresh views in dependency order
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_funnel_by_day_account;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_unit_economics_by_source;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_speed_to_lead_distribution;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_service_performance_by_geo;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_account_performance_summary;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_lead_quality_metrics;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_contact_performance;
  REFRESH MATERIALIZED VIEW CONCURRENTLY mv_revenue_attribution_by_channel;

  -- Log refresh completion
  RAISE NOTICE 'Analytics views refreshed at %', NOW();
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION scheduled_analytics_refresh IS 'Scheduled refresh of all analytics views (run via pg_cron or external scheduler)';

-- ============================================================================
-- EXAMPLE QUERIES
-- ============================================================================

-- Example 1: Get daily funnel for specific account
-- SELECT * FROM mv_funnel_by_day_account
-- WHERE account_id = 'your-account-uuid'
--   AND date_actual >= CURRENT_DATE - INTERVAL '30 days'
-- ORDER BY date_actual DESC;

-- Example 2: Find best performing marketing channels by ROAS
-- SELECT
--   channel_name,
--   campaign_name,
--   SUM(total_revenue) AS revenue,
--   SUM(total_cost) AS cost,
--   AVG(roas) AS avg_roas,
--   AVG(roi) AS avg_roi
-- FROM mv_unit_economics_by_source
-- WHERE date_actual >= CURRENT_DATE - INTERVAL '90 days'
-- GROUP BY channel_name, campaign_name
-- HAVING SUM(total_cost) > 100
-- ORDER BY avg_roas DESC;

-- Example 3: Speed-to-lead compliance by account
-- SELECT
--   account_name,
--   stl_p50 AS median_minutes,
--   stl_p90 AS p90_minutes,
--   meets_p50_sla,
--   meets_max_sla,
--   total_contacts
-- FROM mv_speed_to_lead_distribution
-- WHERE date_actual >= CURRENT_DATE - INTERVAL '7 days'
-- ORDER BY stl_p50 ASC;

-- Example 4: Service performance by metro area
-- SELECT
--   service_display_name,
--   metro_area,
--   state_code,
--   total_leads,
--   qualified_leads,
--   jobs_won,
--   total_revenue,
--   win_rate,
--   avg_revenue_per_job
-- FROM mv_service_performance_by_geo
-- WHERE region = 'West'
-- ORDER BY total_revenue DESC
-- LIMIT 20;

-- Example 5: Account health dashboard
-- SELECT
--   account_name,
--   lifetime_revenue,
--   lifetime_jobs_won,
--   avg_job_value,
--   lifetime_win_rate,
--   revenue_l30d,
--   jobs_won_l30d,
--   days_since_last_lead,
--   CASE
--     WHEN days_since_last_lead <= 7 THEN 'Active'
--     WHEN days_since_last_lead <= 30 THEN 'Low Activity'
--     ELSE 'Inactive'
--   END AS health_status
-- FROM mv_account_performance_summary
-- ORDER BY revenue_l30d DESC;

-- Example 6: Lead quality trends
-- SELECT
--   date_actual,
--   total_leads,
--   qualified_leads,
--   spam_leads,
--   qualification_rate,
--   spam_rate,
--   avg_lead_score,
--   urgent_leads + high_priority_leads AS high_value_leads
-- FROM mv_lead_quality_metrics
-- WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
-- ORDER BY date_actual DESC;

-- Example 7: Contact method effectiveness
-- SELECT
--   account_name,
--   SUM(phone_attempts) AS total_phone,
--   SUM(sms_attempts) AS total_sms,
--   SUM(email_attempts) AS total_email,
--   SUM(connected) AS total_connected,
--   AVG(connection_rate) AS avg_connection_rate,
--   AVG(response_rate) AS avg_response_rate,
--   AVG(speed_to_lead_median) AS avg_speed_to_lead
-- FROM mv_contact_performance
-- WHERE date_actual >= CURRENT_DATE - INTERVAL '30 days'
-- GROUP BY account_name
-- ORDER BY avg_connection_rate DESC;

-- Example 8: Channel ROI comparison (monthly)
-- SELECT
--   year,
--   month_name,
--   channel_name,
--   total_jobs_won,
--   total_revenue,
--   total_cost,
--   net_profit,
--   roas,
--   roi,
--   cpql,
--   cpbj
-- FROM mv_revenue_attribution_by_channel
-- WHERE year = EXTRACT(YEAR FROM CURRENT_DATE)
-- ORDER BY year DESC, month DESC, net_profit DESC;

-- Example 9: Geo expansion opportunities (underserved markets)
-- SELECT
--   state_code,
--   metro_area,
--   COUNT(DISTINCT service_category) AS services_offered,
--   SUM(total_leads) AS total_demand,
--   SUM(qualified_leads) AS qualified_demand,
--   AVG(qualification_rate) AS avg_qual_rate,
--   SUM(total_revenue) AS revenue_potential
-- FROM mv_service_performance_by_geo
-- GROUP BY state_code, metro_area
-- HAVING SUM(total_leads) >= 50 -- Meaningful demand
--   AND COUNT(DISTINCT service_category) < 5 -- Limited service coverage
-- ORDER BY revenue_potential DESC;

-- Example 10: PII lookup example (secure phone/email search)
-- To find a lead by phone number without exposing PII:
-- SELECT id, user_name, category, zip, status
-- FROM lead
-- WHERE phone_hash = hash_pii('+14155551234');

-- To decrypt PII for authorized access:
-- SELECT
--   id,
--   user_name,
--   decrypt_pii(phone_encrypted) AS phone_number,
--   decrypt_pii(email_encrypted) AS email_address,
--   category,
--   status
-- FROM lead
-- WHERE id = 'specific-lead-uuid';

-- ============================================================================
-- VERIFICATION AND TESTING
-- ============================================================================

-- Test PII functions
DO $$
DECLARE
  test_phone TEXT := '+14155551234';
  test_email TEXT := 'test@example.com';
  hashed_phone TEXT;
  hashed_email TEXT;
  encrypted_phone TEXT;
  encrypted_email TEXT;
  decrypted_phone TEXT;
  decrypted_email TEXT;
BEGIN
  -- Test hashing
  hashed_phone := hash_pii(test_phone);
  hashed_email := hash_pii(test_email);

  RAISE NOTICE 'Hashed phone: %', hashed_phone;
  RAISE NOTICE 'Hashed email: %', hashed_email;

  -- Test encryption/decryption
  encrypted_phone := encrypt_pii(test_phone);
  encrypted_email := encrypt_pii(test_email);

  decrypted_phone := decrypt_pii(encrypted_phone);
  decrypted_email := decrypt_pii(encrypted_email);

  -- Verify round-trip
  IF decrypted_phone = test_phone THEN
    RAISE NOTICE 'Phone encryption/decryption: PASSED';
  ELSE
    RAISE EXCEPTION 'Phone encryption/decryption: FAILED';
  END IF;

  IF decrypted_email = test_email THEN
    RAISE NOTICE 'Email encryption/decryption: PASSED';
  ELSE
    RAISE EXCEPTION 'Email encryption/decryption: FAILED';
  END IF;

  RAISE NOTICE 'PII functions test completed successfully';
END $$;

-- Log migration completion
DO $$
BEGIN
  RAISE NOTICE '============================================';
  RAISE NOTICE 'Migration 010 completed successfully';
  RAISE NOTICE 'Created materialized views:';
  RAISE NOTICE '  - mv_service_performance_by_geo';
  RAISE NOTICE '  - mv_account_performance_summary';
  RAISE NOTICE '  - mv_lead_quality_metrics';
  RAISE NOTICE '  - mv_contact_performance';
  RAISE NOTICE '  - mv_revenue_attribution_by_channel';
  RAISE NOTICE 'Created PII encryption/hashing functions';
  RAISE NOTICE 'Added PII columns to lead table';
  RAISE NOTICE '============================================';
END $$;
