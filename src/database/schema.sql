-- LocalFix.ai PostgreSQL Database Schema
-- This schema supports the MCP tools for ChatGPT integration

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Provider Organization Table
CREATE TABLE provider_org (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name              TEXT NOT NULL,
  categories        TEXT[] NOT NULL,
  service_areas     TEXT[] NOT NULL,
  licenses          JSONB NOT NULL DEFAULT '[]'::jsonb,
  insurance         JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_data       JSONB NOT NULL,
  availability      JSONB NOT NULL,
  capacity          JSONB NOT NULL,
  billing           JSONB NOT NULL,
  notify_settings   JSONB NOT NULL,
  active            BOOLEAN DEFAULT true,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_categories CHECK (array_length(categories, 1) > 0),
  CONSTRAINT valid_service_areas CHECK (array_length(service_areas, 1) > 0)
);

-- Create indexes for provider_org
CREATE INDEX idx_provider_org_categories ON provider_org USING GIN(categories);
CREATE INDEX idx_provider_org_service_areas ON provider_org USING GIN(service_areas);
CREATE INDEX idx_provider_org_active ON provider_org(active) WHERE active = true;
CREATE INDEX idx_provider_org_google_rating ON provider_org USING GIN(google_data) WHERE active = true;

-- Territory Table
CREATE TABLE territory (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name              TEXT NOT NULL,
  zips              TEXT[] NOT NULL,
  category          TEXT NOT NULL,
  max_providers     INT NOT NULL DEFAULT 3,
  active_provider_ids UUID[] DEFAULT ARRAY[]::UUID[],
  rotation_index    INT DEFAULT 0,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_zips CHECK (array_length(zips, 1) > 0),
  CONSTRAINT valid_max_providers CHECK (max_providers > 0 AND max_providers <= 5),
  CONSTRAINT unique_territory UNIQUE(category, zips)
);

-- Create indexes for territory
CREATE INDEX idx_territory_category ON territory(category);
CREATE INDEX idx_territory_zips ON territory USING GIN(zips);
CREATE INDEX idx_territory_active_providers ON territory USING GIN(active_provider_ids);

-- Lead Table
CREATE TABLE lead (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_name         TEXT,
  user_email        TEXT,
  user_phone        TEXT,
  category          TEXT NOT NULL,
  zip               TEXT NOT NULL,
  project_summary   TEXT,
  selected_provider UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  consent_at        TIMESTAMPTZ,
  status            TEXT NOT NULL DEFAULT 'HeldA',
  territory_id      UUID REFERENCES territory(id) ON DELETE SET NULL,
  dispute_status    TEXT,
  invoice_line_id   TEXT,
  soft_hold_expiry  TIMESTAMPTZ,
  metadata          JSONB DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_status CHECK (status IN ('HeldA','OfferB','HeldB','Booked','Completed','Lost')),
  CONSTRAINT valid_email CHECK (user_email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT valid_phone CHECK (user_phone ~ '^\+?[1-9]\d{1,14}$'),
  CONSTRAINT valid_consent CHECK (consent_at IS NULL OR consent_at <= NOW())
);

-- Create indexes for lead
CREATE INDEX idx_lead_status ON lead(status);
CREATE INDEX idx_lead_category ON lead(category);
CREATE INDEX idx_lead_zip ON lead(zip);
CREATE INDEX idx_lead_selected_provider ON lead(selected_provider);
CREATE INDEX idx_lead_territory ON lead(territory_id);
CREATE INDEX idx_lead_soft_hold_expiry ON lead(soft_hold_expiry) WHERE soft_hold_expiry IS NOT NULL;
CREATE INDEX idx_lead_created_at ON lead(created_at DESC);

-- Appointment Table
CREATE TABLE appointment (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id           UUID NOT NULL REFERENCES lead(id) ON DELETE CASCADE,
  provider_id       UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,
  start_time        TIMESTAMPTZ NOT NULL,
  end_time          TIMESTAMPTZ NOT NULL,
  visit_type        TEXT NOT NULL,
  address           TEXT,
  ics_url           TEXT,
  status            TEXT NOT NULL DEFAULT 'Pending',
  source_selection  TEXT NOT NULL,
  sla_deadline      TIMESTAMPTZ,
  confirmed_at      TIMESTAMPTZ,
  cancelled_at      TIMESTAMPTZ,
  cancellation_reason TEXT,
  metadata          JSONB DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_visit_type CHECK (visit_type IN ('OnSite','Virtual')),
  CONSTRAINT valid_status CHECK (status IN ('Pending','Confirmed','Cancelled','Completed')),
  CONSTRAINT valid_source_selection CHECK (source_selection IN ('primary','backup')),
  CONSTRAINT valid_time_range CHECK (end_time > start_time),
  CONSTRAINT valid_address CHECK (visit_type = 'Virtual' OR address IS NOT NULL),
  CONSTRAINT unique_appointment UNIQUE(provider_id, start_time)
);

-- Create indexes for appointment
CREATE INDEX idx_appointment_lead ON appointment(lead_id);
CREATE INDEX idx_appointment_provider ON appointment(provider_id);
CREATE INDEX idx_appointment_status ON appointment(status);
CREATE INDEX idx_appointment_start_time ON appointment(start_time);
CREATE INDEX idx_appointment_sla_deadline ON appointment(sla_deadline) WHERE sla_deadline IS NOT NULL AND status = 'Pending';
CREATE INDEX idx_appointment_provider_time ON appointment(provider_id, start_time);

-- Dashboard Users Table
CREATE TABLE app_user (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_org_id   UUID REFERENCES provider_org(id) ON DELETE CASCADE,
  email             TEXT UNIQUE NOT NULL,
  password_hash     TEXT NOT NULL,
  role              TEXT NOT NULL,
  active            BOOLEAN DEFAULT true,
  last_login        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_role CHECK (role IN ('Owner','Admin','Dispatcher','Tech')),
  CONSTRAINT valid_email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- Create indexes for app_user
CREATE INDEX idx_app_user_provider_org ON app_user(provider_org_id);
CREATE INDEX idx_app_user_email ON app_user(email);
CREATE INDEX idx_app_user_active ON app_user(active) WHERE active = true;

-- Audit Log Table for compliance and tracking
CREATE TABLE audit_log (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type       TEXT NOT NULL,
  entity_id         UUID NOT NULL,
  action            TEXT NOT NULL,
  user_id           UUID REFERENCES app_user(id),
  changes           JSONB,
  ip_address        TEXT,
  user_agent        TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_action CHECK (action IN ('CREATE','UPDATE','DELETE','VIEW','EXPORT'))
);

-- Create indexes for audit_log
CREATE INDEX idx_audit_log_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_created_at ON audit_log(created_at DESC);

-- Slot Hold Table (for managing soft holds)
CREATE TABLE slot_hold (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id       UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,
  lead_id           UUID REFERENCES lead(id) ON DELETE CASCADE,
  start_time        TIMESTAMPTZ NOT NULL,
  end_time          TIMESTAMPTZ NOT NULL,
  hold_type         TEXT NOT NULL,
  expiry            TIMESTAMPTZ NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_hold_type CHECK (hold_type IN ('soft','hard')),
  CONSTRAINT valid_hold_time CHECK (end_time > start_time),
  CONSTRAINT unique_provider_slot UNIQUE(provider_id, start_time, end_time)
);

-- Create indexes for slot_hold
CREATE INDEX idx_slot_hold_provider ON slot_hold(provider_id);
CREATE INDEX idx_slot_hold_lead ON slot_hold(lead_id);
CREATE INDEX idx_slot_hold_expiry ON slot_hold(expiry);
CREATE INDEX idx_slot_hold_time_range ON slot_hold(provider_id, start_time, end_time);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_provider_org_updated_at BEFORE UPDATE ON provider_org
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_territory_updated_at BEFORE UPDATE ON territory
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lead_updated_at BEFORE UPDATE ON lead
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_appointment_updated_at BEFORE UPDATE ON appointment
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_app_user_updated_at BEFORE UPDATE ON app_user
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create function to clean up expired soft holds
CREATE OR REPLACE FUNCTION cleanup_expired_holds()
RETURNS void AS $$
BEGIN
  DELETE FROM slot_hold
  WHERE expiry < NOW() AND hold_type = 'soft';

  UPDATE lead
  SET status = 'Lost',
      soft_hold_expiry = NULL
  WHERE soft_hold_expiry < NOW()
    AND status IN ('HeldA', 'OfferB', 'HeldB');
END;
$$ language 'plpgsql';

-- Create function to check provider eligibility
CREATE OR REPLACE FUNCTION check_provider_eligibility(
  provider_uuid UUID
)
RETURNS TABLE (
  eligible BOOLEAN,
  reason TEXT
) AS $$
DECLARE
  provider_record RECORD;
  rating DECIMAL;
  review_count INT;
  license_valid BOOLEAN;
  insurance_valid BOOLEAN;
BEGIN
  -- Fetch provider data
  SELECT * INTO provider_record FROM provider_org WHERE id = provider_uuid AND active = true;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Provider not found or inactive'::TEXT;
    RETURN;
  END IF;

  -- Extract Google rating and review count
  rating := (provider_record.google_data->>'rating')::DECIMAL;
  review_count := (provider_record.google_data->>'reviewCount')::INT;

  -- Check rating threshold
  IF rating < 4.0 THEN
    RETURN QUERY SELECT false, 'Google rating below 4.0 stars'::TEXT;
    RETURN;
  END IF;

  -- Check review count
  IF review_count < 30 THEN
    RETURN QUERY SELECT false, 'Insufficient reviews (minimum 30 required)'::TEXT;
    RETURN;
  END IF;

  -- Check licenses (at least one valid license)
  SELECT EXISTS(
    SELECT 1 FROM jsonb_array_elements(provider_record.licenses) AS lic
    WHERE (lic->>'expiry')::TIMESTAMPTZ > NOW()
  ) INTO license_valid;

  IF NOT license_valid THEN
    RETURN QUERY SELECT false, 'No valid licenses on file'::TEXT;
    RETURN;
  END IF;

  -- Check insurance (at least one valid insurance)
  SELECT EXISTS(
    SELECT 1 FROM jsonb_array_elements(provider_record.insurance) AS ins
    WHERE (ins->>'expiry')::TIMESTAMPTZ > NOW()
  ) INTO insurance_valid;

  IF NOT insurance_valid THEN
    RETURN QUERY SELECT false, 'No valid insurance on file'::TEXT;
    RETURN;
  END IF;

  -- All checks passed
  RETURN QUERY SELECT true, 'Provider meets all eligibility criteria'::TEXT;
END;
$$ language 'plpgsql';

-- Create view for active eligible providers
CREATE OR REPLACE VIEW eligible_providers AS
SELECT
  p.*,
  (p.google_data->>'rating')::DECIMAL as rating,
  (p.google_data->>'reviewCount')::INT as review_count
FROM provider_org p
WHERE p.active = true
  AND (p.google_data->>'rating')::DECIMAL >= 4.0
  AND (p.google_data->>'reviewCount')::INT >= 30
  AND EXISTS(
    SELECT 1 FROM jsonb_array_elements(p.licenses) AS lic
    WHERE (lic->>'expiry')::TIMESTAMPTZ > NOW()
  )
  AND EXISTS(
    SELECT 1 FROM jsonb_array_elements(p.insurance) AS ins
    WHERE (ins->>'expiry')::TIMESTAMPTZ > NOW()
  );

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT ON eligible_providers TO your_application_user;
-- GRANT ALL ON ALL TABLES IN SCHEMA public TO your_application_user;
-- GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO your_application_user;
