-- Event Ingestion System Database Schema
-- Creates tables for event logging and processing

-- ============================================
-- events_log table
-- Stores all incoming events with metadata
-- ============================================

CREATE TABLE IF NOT EXISTS events_log (
  id SERIAL PRIMARY KEY,
  event_id UUID UNIQUE NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  event_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  source_system VARCHAR(50),
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT FALSE NOT NULL,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for events_log
CREATE INDEX IF NOT EXISTS idx_events_log_event_id ON events_log(event_id);
CREATE INDEX IF NOT EXISTS idx_events_log_processed ON events_log(processed) WHERE processed = FALSE;
CREATE INDEX IF NOT EXISTS idx_events_log_event_type ON events_log(event_type);
CREATE INDEX IF NOT EXISTS idx_events_log_created_at ON events_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_log_event_timestamp ON events_log(event_timestamp DESC);

-- Comment on events_log table
COMMENT ON TABLE events_log IS 'Central event log for all analytics events. Provides idempotency and audit trail.';
COMMENT ON COLUMN events_log.event_id IS 'Unique UUID for idempotency. Same event_id will be rejected as duplicate.';
COMMENT ON COLUMN events_log.payload IS 'Full event payload in JSONB format for flexibility and queryability.';
COMMENT ON COLUMN events_log.processed IS 'Flag indicating if event has been processed and extracted to domain tables.';

-- ============================================
-- leads table
-- Stores lead information from lead_submitted and lead_qualified events
-- ============================================

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  lead_id UUID UNIQUE NOT NULL,

  -- User information
  user_name VARCHAR(255),
  user_email VARCHAR(255),
  user_phone VARCHAR(20),

  -- Lead details
  category VARCHAR(100) NOT NULL,
  zip VARCHAR(10) NOT NULL,
  project_summary TEXT,

  -- Attribution
  utm_source VARCHAR(100),
  utm_medium VARCHAR(100),
  utm_campaign VARCHAR(100),
  utm_term VARCHAR(100),
  utm_content VARCHAR(100),
  referrer VARCHAR(500),
  landing_page VARCHAR(500),

  -- Context
  device_type VARCHAR(50),
  browser VARCHAR(100),
  ip_address INET,

  -- Qualification data
  is_qualified BOOLEAN,
  qualification_timestamp TIMESTAMP WITH TIME ZONE,
  is_spam BOOLEAN,
  spam_score NUMERIC(3,2),
  spam_reason VARCHAR(500),
  geo_validated BOOLEAN,
  geo_validation_message VARCHAR(500),
  service_validated BOOLEAN,
  service_validation_message VARCHAR(500),
  lead_score INTEGER CHECK (lead_score >= 0 AND lead_score <= 100),
  lead_priority VARCHAR(20) CHECK (lead_priority IN ('low', 'medium', 'high', 'urgent')),

  -- Status tracking
  status VARCHAR(50) DEFAULT 'new' NOT NULL,
  submitted_at TIMESTAMP WITH TIME ZONE NOT NULL,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for leads
CREATE INDEX IF NOT EXISTS idx_leads_lead_id ON leads(lead_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_category ON leads(category);
CREATE INDEX IF NOT EXISTS idx_leads_zip ON leads(zip);
CREATE INDEX IF NOT EXISTS idx_leads_submitted_at ON leads(submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_is_qualified ON leads(is_qualified);

-- Comment on leads table
COMMENT ON TABLE leads IS 'Stores all lead submissions with qualification and attribution data.';
COMMENT ON COLUMN leads.status IS 'Lead lifecycle status: new, qualified, disqualified, contacted, appointment_booked, won, lost.';

-- ============================================
-- contact_attempts table
-- Stores contact attempt history from contact_attempt events
-- ============================================

CREATE TABLE IF NOT EXISTS contact_attempts (
  id SERIAL PRIMARY KEY,
  lead_id UUID NOT NULL,
  provider_id UUID NOT NULL,

  -- Contact details
  contact_method VARCHAR(50) NOT NULL CHECK (contact_method IN ('phone', 'sms', 'email', 'automated_call')),
  contact_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  contact_status VARCHAR(50) NOT NULL CHECK (contact_status IN ('attempted', 'connected', 'voicemail', 'no_answer', 'bounced', 'failed')),
  contact_duration_seconds INTEGER CHECK (contact_duration_seconds >= 0),

  -- Metrics
  is_first_contact BOOLEAN,
  time_since_lead_submitted_minutes INTEGER,

  -- Response tracking
  lead_responded BOOLEAN,
  response_timestamp TIMESTAMP WITH TIME ZONE,
  response_method VARCHAR(50),

  -- Additional info
  notes TEXT,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for contact_attempts
CREATE INDEX IF NOT EXISTS idx_contact_attempts_lead_id ON contact_attempts(lead_id);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_provider_id ON contact_attempts(provider_id);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_contact_timestamp ON contact_attempts(contact_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_contact_status ON contact_attempts(contact_status);

-- Comment on contact_attempts table
COMMENT ON TABLE contact_attempts IS 'Tracks all contact attempts made by providers to leads.';
COMMENT ON COLUMN contact_attempts.is_first_contact IS 'Whether this was the first contact attempt for this lead.';
COMMENT ON COLUMN contact_attempts.time_since_lead_submitted_minutes IS 'Minutes elapsed since lead was submitted.';

-- ============================================
-- appointments table
-- Stores appointment bookings from appointment_booked events
-- ============================================

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  appointment_id UUID UNIQUE NOT NULL,
  lead_id UUID NOT NULL,
  provider_id UUID NOT NULL,

  -- Appointment details
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE NOT NULL,
  visit_type VARCHAR(20) NOT NULL CHECK (visit_type IN ('OnSite', 'Virtual')),
  booked_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,

  -- Value
  estimated_value NUMERIC(10,2) CHECK (estimated_value >= 0),

  -- Status
  status VARCHAR(50) DEFAULT 'scheduled' NOT NULL,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,

  -- Constraints
  CONSTRAINT check_appointment_times CHECK (end_time > start_time)
);

-- Indexes for appointments
CREATE INDEX IF NOT EXISTS idx_appointments_appointment_id ON appointments(appointment_id);
CREATE INDEX IF NOT EXISTS idx_appointments_lead_id ON appointments(lead_id);
CREATE INDEX IF NOT EXISTS idx_appointments_provider_id ON appointments(provider_id);
CREATE INDEX IF NOT EXISTS idx_appointments_start_time ON appointments(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

-- Comment on appointments table
COMMENT ON TABLE appointments IS 'Stores all scheduled appointments between providers and leads.';
COMMENT ON COLUMN appointments.status IS 'Appointment status: scheduled, confirmed, completed, cancelled, no_show.';

-- ============================================
-- jobs table
-- Stores job outcomes from job_won events
-- ============================================

CREATE TABLE IF NOT EXISTS jobs (
  id SERIAL PRIMARY KEY,
  job_id UUID UNIQUE NOT NULL,
  lead_id UUID NOT NULL,
  appointment_id UUID,
  provider_id UUID NOT NULL,

  -- Job details
  job_type VARCHAR(50) NOT NULL CHECK (job_type IN ('emergency', 'standard', 'consultation')),
  won_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,

  -- Financial
  estimated_value NUMERIC(10,2) CHECK (estimated_value >= 0),
  actual_value NUMERIC(10,2) CHECK (actual_value >= 0),
  deposit_amount NUMERIC(10,2) CHECK (deposit_amount >= 0),

  -- Feedback
  customer_rating INTEGER CHECK (customer_rating >= 1 AND customer_rating <= 5),
  customer_feedback TEXT,

  -- Status
  status VARCHAR(50) DEFAULT 'won' NOT NULL,

  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Indexes for jobs
CREATE INDEX IF NOT EXISTS idx_jobs_job_id ON jobs(job_id);
CREATE INDEX IF NOT EXISTS idx_jobs_lead_id ON jobs(lead_id);
CREATE INDEX IF NOT EXISTS idx_jobs_appointment_id ON jobs(appointment_id);
CREATE INDEX IF NOT EXISTS idx_jobs_provider_id ON jobs(provider_id);
CREATE INDEX IF NOT EXISTS idx_jobs_won_timestamp ON jobs(won_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

-- Comment on jobs table
COMMENT ON TABLE jobs IS 'Stores all won jobs with financial and feedback data.';
COMMENT ON COLUMN jobs.status IS 'Job status: won, in_progress, completed, cancelled.';

-- ============================================
-- Create updated_at trigger function
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all tables
DROP TRIGGER IF EXISTS update_events_log_updated_at ON events_log;
CREATE TRIGGER update_events_log_updated_at
    BEFORE UPDATE ON events_log
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_leads_updated_at ON leads;
CREATE TRIGGER update_leads_updated_at
    BEFORE UPDATE ON leads
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_contact_attempts_updated_at ON contact_attempts;
CREATE TRIGGER update_contact_attempts_updated_at
    BEFORE UPDATE ON contact_attempts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_appointments_updated_at ON appointments;
CREATE TRIGGER update_appointments_updated_at
    BEFORE UPDATE ON appointments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs;
CREATE TRIGGER update_jobs_updated_at
    BEFORE UPDATE ON jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Sample queries for analytics
-- ============================================

-- Get unprocessed events count
-- SELECT COUNT(*) FROM events_log WHERE processed = FALSE;

-- Get lead conversion funnel
-- SELECT
--   COUNT(DISTINCT lead_id) as total_leads,
--   COUNT(DISTINCT CASE WHEN is_qualified = TRUE THEN lead_id END) as qualified_leads,
--   COUNT(DISTINCT ca.lead_id) as contacted_leads,
--   COUNT(DISTINCT a.lead_id) as appointment_booked,
--   COUNT(DISTINCT j.lead_id) as jobs_won
-- FROM leads l
-- LEFT JOIN contact_attempts ca ON l.lead_id = ca.lead_id
-- LEFT JOIN appointments a ON l.lead_id = a.lead_id
-- LEFT JOIN jobs j ON l.lead_id = j.lead_id;

-- Get provider performance
-- SELECT
--   provider_id,
--   COUNT(*) as total_contacts,
--   COUNT(CASE WHEN contact_status = 'connected' THEN 1 END) as successful_contacts,
--   ROUND(100.0 * COUNT(CASE WHEN contact_status = 'connected' THEN 1 END) / COUNT(*), 2) as success_rate
-- FROM contact_attempts
-- GROUP BY provider_id;
