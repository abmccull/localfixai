-- LocalFix.ai Database Seed Data
-- Migration: 002 - Seed Data
-- Date: 2025-10-22

-- Seed Territories (Salt Lake City Metro)
INSERT INTO territory (id, name, zips, category, max_providers) VALUES
  (uuid_generate_v4(), 'SLC Downtown', ARRAY['84101', '84102', '84103'], 'plumbing', 3),
  (uuid_generate_v4(), 'SLC East', ARRAY['84105', '84106', '84108'], 'plumbing', 3),
  (uuid_generate_v4(), 'SLC West', ARRAY['84104', '84107', '84116'], 'plumbing', 3),
  (uuid_generate_v4(), 'SLC Downtown', ARRAY['84101', '84102', '84103'], 'electrical', 3),
  (uuid_generate_v4(), 'SLC East', ARRAY['84105', '84106', '84108'], 'electrical', 3),
  (uuid_generate_v4(), 'SLC West', ARRAY['84104', '84107', '84116'], 'electrical', 3),
  (uuid_generate_v4(), 'SLC Downtown', ARRAY['84101', '84102', '84103'], 'hvac', 3),
  (uuid_generate_v4(), 'SLC East', ARRAY['84105', '84106', '84108'], 'hvac', 3),
  (uuid_generate_v4(), 'SLC West', ARRAY['84104', '84107', '84116'], 'hvac', 3),
  (uuid_generate_v4(), 'SLC Downtown', ARRAY['84101', '84102', '84103'], 'roofing', 3),
  (uuid_generate_v4(), 'SLC East', ARRAY['84105', '84106', '84108'], 'roofing', 3),
  (uuid_generate_v4(), 'SLC West', ARRAY['84104', '84107', '84116'], 'roofing', 3),
  (uuid_generate_v4(), 'SLC Downtown', ARRAY['84101', '84102', '84103'], 'flooring', 3),
  (uuid_generate_v4(), 'SLC East', ARRAY['84105', '84106', '84108'], 'flooring', 3),
  (uuid_generate_v4(), 'SLC West', ARRAY['84104', '84107', '84116'], 'flooring', 3)
ON CONFLICT DO NOTHING;

-- Sample Provider Organizations
INSERT INTO provider_org (
  name,
  categories,
  service_areas,
  licenses,
  insurance,
  google_data,
  availability,
  capacity,
  billing,
  notify_settings
) VALUES
(
  'SLC Plumbing Pros',
  ARRAY['plumbing'],
  ARRAY['84101', '84102', '84103', '84105', '84106'],
  '[{"type": "Master Plumber", "number": "MP-12345", "expiry": "2026-12-31", "state": "UT"}]'::jsonb,
  '[{"provider": "State Farm", "policyNumber": "SF-987654", "expiry": "2026-06-30", "coverageAmount": 2000000}]'::jsonb,
  '{"placeId": "ChIJABC123", "rating": 4.8, "reviewCount": 156, "lastSync": "2025-10-22T00:00:00Z"}'::jsonb,
  '{"integration": "google_calendar", "resourceId": "cal-123", "timeZone": "America/Denver"}'::jsonb,
  '{"slotLengthMins": 60, "maxDailyEstimates": 8, "buffers": {"beforeMins": 15, "afterMins": 15}}'::jsonb,
  '{"stripeCustomerId": "cus_test123", "plan": "standard", "leadFee": 35.00, "emergencyUplift": 25.00}'::jsonb,
  '{"email": "dispatch@slcplumbing.com", "sms": "+18015551234"}'::jsonb
),
(
  'Mountain Electric Co',
  ARRAY['electrical'],
  ARRAY['84104', '84105', '84106', '84107', '84108'],
  '[{"type": "Journeyman Electrician", "number": "JE-67890", "expiry": "2027-03-31", "state": "UT"}]'::jsonb,
  '[{"provider": "Liberty Mutual", "policyNumber": "LM-456789", "expiry": "2026-09-30", "coverageAmount": 1000000}]'::jsonb,
  '{"placeId": "ChIJDEF456", "rating": 4.6, "reviewCount": 98, "lastSync": "2025-10-22T00:00:00Z"}'::jsonb,
  '{"integration": "google_calendar", "resourceId": "cal-456", "timeZone": "America/Denver"}'::jsonb,
  '{"slotLengthMins": 30, "maxDailyEstimates": 10, "buffers": {"beforeMins": 10, "afterMins": 10}}'::jsonb,
  '{"stripeCustomerId": "cus_test456", "plan": "premium", "leadFee": 40.00, "emergencyUplift": 30.00}'::jsonb,
  '{"email": "office@mountainelectric.com", "sms": "+18015559876", "webhookUrl": "https://api.mountainelectric.com/webhooks/localfix"}'::jsonb
)
ON CONFLICT DO NOTHING;

-- Sample Admin User (password is 'Admin123!')
INSERT INTO app_user (email, password_hash, role) VALUES
  ('admin@localfix.ai', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIFQw6lKDu', 'Owner')
ON CONFLICT (email) DO NOTHING;

COMMENT ON COLUMN app_user.password_hash IS 'Bcrypt hashed password. Default test password: Admin123!';
