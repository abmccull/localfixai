-- LocalFix.ai Database Schema
-- Migration: 001 - Initial Schema
-- Date: 2025-10-22

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Provider Organization Table
CREATE TABLE IF NOT EXISTS provider_org (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  categories TEXT[] NOT NULL,
  service_areas TEXT[] NOT NULL,
  licenses JSONB DEFAULT '[]'::jsonb,
  insurance JSONB DEFAULT '[]'::jsonb,
  google_data JSONB,
  availability JSONB,
  capacity JSONB,
  billing JSONB,
  notify_settings JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Territory Table
CREATE TABLE IF NOT EXISTS territory (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  zips TEXT[] NOT NULL,
  category TEXT NOT NULL,
  max_providers INT NOT NULL DEFAULT 3,
  active_provider_ids UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Lead Table
CREATE TABLE IF NOT EXISTS lead (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_name TEXT,
  user_email TEXT,
  user_phone TEXT,
  category TEXT NOT NULL,
  zip TEXT NOT NULL,
  project_summary TEXT,
  selected_provider UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  consent_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (status IN ('HeldA', 'OfferB', 'HeldB', 'Booked', 'Completed', 'Lost')),
  territory_id UUID REFERENCES territory(id) ON DELETE SET NULL,
  dispute_status TEXT,
  invoice_line_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Appointment Table
CREATE TABLE IF NOT EXISTS appointment (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID REFERENCES lead(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES provider_org(id) ON DELETE CASCADE,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  visit_type TEXT NOT NULL CHECK (visit_type IN ('OnSite', 'Virtual')),
  address TEXT,
  ics_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Confirmed', 'Cancelled', 'Completed')),
  source_selection TEXT NOT NULL CHECK (source_selection IN ('primary', 'backup')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- App User Table (Dashboard Access)
CREATE TABLE IF NOT EXISTS app_user (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_org_id UUID REFERENCES provider_org(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Owner', 'Admin', 'Dispatcher', 'Tech')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_provider_org_categories ON provider_org USING GIN (categories);
CREATE INDEX IF NOT EXISTS idx_provider_org_service_areas ON provider_org USING GIN (service_areas);
CREATE INDEX IF NOT EXISTS idx_provider_org_google_data ON provider_org USING GIN (google_data);

CREATE INDEX IF NOT EXISTS idx_territory_category ON territory(category);
CREATE INDEX IF NOT EXISTS idx_territory_zips ON territory USING GIN (zips);

CREATE INDEX IF NOT EXISTS idx_lead_status ON lead(status);
CREATE INDEX IF NOT EXISTS idx_lead_category ON lead(category);
CREATE INDEX IF NOT EXISTS idx_lead_zip ON lead(zip);
CREATE INDEX IF NOT EXISTS idx_lead_selected_provider ON lead(selected_provider);
CREATE INDEX IF NOT EXISTS idx_lead_territory ON lead(territory_id);
CREATE INDEX IF NOT EXISTS idx_lead_created_at ON lead(created_at);

CREATE INDEX IF NOT EXISTS idx_appointment_provider ON appointment(provider_id);
CREATE INDEX IF NOT EXISTS idx_appointment_lead ON appointment(lead_id);
CREATE INDEX IF NOT EXISTS idx_appointment_start_time ON appointment(start_time);
CREATE INDEX IF NOT EXISTS idx_appointment_status ON appointment(status);

CREATE INDEX IF NOT EXISTS idx_app_user_email ON app_user(email);
CREATE INDEX IF NOT EXISTS idx_app_user_provider_org ON app_user(provider_org_id);

-- Trigger Function for Updated At
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply Updated At Trigger to All Tables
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

-- Comments for Documentation
COMMENT ON TABLE provider_org IS 'Service provider organizations with licensing, insurance, and Google business data';
COMMENT ON TABLE territory IS 'Geographic territories defined by ZIP clusters for service categories';
COMMENT ON TABLE lead IS 'Consumer leads with project details and provider selection';
COMMENT ON TABLE appointment IS 'Scheduled appointments between consumers and providers';
COMMENT ON TABLE app_user IS 'Dashboard users with role-based access control';
