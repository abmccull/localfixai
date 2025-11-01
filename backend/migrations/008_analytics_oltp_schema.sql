-- LocalFix.ai Analytics OLTP Schema
-- Migration: 008 - Analytics OLTP Tables
-- Date: 2025-10-28
-- Purpose: Create OLTP tables for full lead lifecycle tracking

-- ============================================================================
-- CORE EVENT AND LIFECYCLE TABLES
-- ============================================================================

-- Lead Qualification Table
-- Tracks qualification status and rules evaluation for each lead
CREATE TABLE IF NOT EXISTS lead_qualification (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES lead(id) ON DELETE CASCADE,

  -- Qualification status
  is_qualified BOOLEAN NOT NULL DEFAULT false,
  qualification_timestamp TIMESTAMPTZ DEFAULT NOW(),

  -- Qualification checks
  is_spam BOOLEAN DEFAULT false,
  spam_score DECIMAL(3,2), -- 0.00 to 1.00
  spam_reason TEXT,

  geo_validated BOOLEAN DEFAULT false,
  geo_validation_message TEXT,

  service_validated BOOLEAN DEFAULT false,
  service_validation_message TEXT,

  -- Lead scoring
  lead_score INT, -- 0-100
  lead_priority TEXT CHECK (lead_priority IN ('low', 'medium', 'high', 'urgent')),

  -- Source attribution
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_term TEXT,
  utm_content TEXT,
  referrer TEXT,
  landing_page TEXT,

  -- Device/context
  device_type TEXT, -- mobile, tablet, desktop
  browser TEXT,
  ip_address TEXT,

  -- Metadata
  qualification_metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- Constraints
  UNIQUE(lead_id)
);

-- Contact Attempts Table
-- Tracks all attempts to contact the lead (phone, SMS, email)
CREATE TABLE IF NOT EXISTS contact_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES lead(id) ON DELETE CASCADE,
  provider_id UUID REFERENCES provider_org(id) ON DELETE SET NULL,

  -- Contact details
  contact_method TEXT NOT NULL CHECK (contact_method IN ('phone', 'sms', 'email', 'automated_call')),
  contact_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Outcome
  contact_status TEXT NOT NULL CHECK (contact_status IN ('attempted', 'connected', 'voicemail', 'no_answer', 'bounced', 'failed')),
  contact_duration_seconds INT, -- For phone calls

  -- Contact context
  is_first_contact BOOLEAN DEFAULT false,
  time_since_lead_submitted_minutes INT,

  -- Response
  lead_responded BOOLEAN DEFAULT false,
  response_timestamp TIMESTAMPTZ,
  response_method TEXT,

  -- Notes and metadata
  notes TEXT,
  contact_metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Jobs Table
-- Tracks jobs from booking to completion/won/lost
CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES lead(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointment(id) ON DELETE SET NULL,
  provider_id UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,

  -- Job details
  job_status TEXT NOT NULL CHECK (job_status IN ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show', 'won', 'lost')),
  job_type TEXT NOT NULL, -- emergency, standard, consultation

  -- Financial
  estimated_value DECIMAL(10,2),
  actual_value DECIMAL(10,2),
  deposit_amount DECIMAL(10,2),

  -- Timing
  scheduled_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,

  -- Outcome tracking
  won_at TIMESTAMPTZ,
  lost_at TIMESTAMPTZ,
  lost_reason TEXT,
  lost_reason_category TEXT CHECK (lost_reason_category IN ('price', 'timing', 'competitor', 'no_response', 'unqualified', 'other')),

  -- Customer satisfaction
  customer_rating INT CHECK (customer_rating BETWEEN 1 AND 5),
  customer_feedback TEXT,

  -- Internal tracking
  no_show BOOLEAN DEFAULT false,
  cancellation_reason TEXT,
  cancellation_category TEXT CHECK (cancellation_category IN ('customer', 'provider', 'weather', 'emergency', 'other')),

  -- Metadata
  job_metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(lead_id)
);

-- Cost Ledger Table
-- Tracks all marketing and operational costs for ROI calculation
CREATE TABLE IF NOT EXISTS cost_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Cost attribution
  cost_date DATE NOT NULL,
  account_id UUID REFERENCES provider_org(id) ON DELETE CASCADE, -- NULL for platform costs

  -- Source/Channel
  channel TEXT NOT NULL, -- google_ads, facebook, organic, referral, direct
  campaign_name TEXT,
  ad_group TEXT,
  keyword TEXT,

  -- Cost details
  cost_type TEXT NOT NULL CHECK (cost_type IN ('cpc', 'cpm', 'flat_fee', 'commission', 'operational')),
  cost_amount DECIMAL(10,2) NOT NULL,
  currency TEXT DEFAULT 'USD',

  -- Metrics
  impressions INT DEFAULT 0,
  clicks INT DEFAULT 0,

  -- Attribution
  leads_attributed INT DEFAULT 0,
  jobs_attributed INT DEFAULT 0,
  revenue_attributed DECIMAL(10,2) DEFAULT 0,

  -- Metadata
  cost_metadata JSONB DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- EVENT STREAM TABLE (For Event Ingestion)
-- ============================================================================

CREATE TABLE IF NOT EXISTS analytics_event_stream (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- Event identification (for idempotency)
  event_id TEXT NOT NULL UNIQUE, -- Client-provided event ID for dedup
  event_type TEXT NOT NULL CHECK (event_type IN ('lead_submitted', 'lead_qualified', 'contact_attempt', 'appointment_booked', 'job_won', 'job_lost')),

  -- Event timestamp (client-reported)
  event_timestamp TIMESTAMPTZ NOT NULL,

  -- Entities
  lead_id UUID REFERENCES lead(id) ON DELETE SET NULL,
  provider_id UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  account_id UUID REFERENCES provider_org(id) ON DELETE SET NULL,

  -- Event payload
  event_data JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Processing status
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMPTZ,
  processing_error TEXT,

  -- Metadata
  source_system TEXT, -- api, worker, migration, etc.
  source_ip TEXT,
  user_agent TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ENHANCED EXISTING TABLES (Add columns to existing tables)
-- ============================================================================

-- Add event tracking columns to lead table
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='lead' AND column_name='event_id') THEN
    ALTER TABLE lead ADD COLUMN event_id TEXT;
    ALTER TABLE lead ADD COLUMN submitted_timestamp TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE lead ADD COLUMN qualified_timestamp TIMESTAMPTZ;
    ALTER TABLE lead ADD COLUMN first_contact_timestamp TIMESTAMPTZ;
  END IF;
END $$;

-- Add event tracking columns to appointment table
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='appointment' AND column_name='event_id') THEN
    ALTER TABLE appointment ADD COLUMN event_id TEXT;
    ALTER TABLE appointment ADD COLUMN booked_timestamp TIMESTAMPTZ DEFAULT NOW();
    ALTER TABLE appointment ADD COLUMN no_show BOOLEAN DEFAULT false;
    ALTER TABLE appointment ADD COLUMN no_show_reason TEXT;
  END IF;
END $$;

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Lead Qualification Indexes
CREATE INDEX IF NOT EXISTS idx_lead_qualification_lead_id ON lead_qualification(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_qualified ON lead_qualification(is_qualified);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_spam ON lead_qualification(is_spam);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_priority ON lead_qualification(lead_priority);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_timestamp ON lead_qualification(qualification_timestamp);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_utm_source ON lead_qualification(utm_source);
CREATE INDEX IF NOT EXISTS idx_lead_qualification_utm_campaign ON lead_qualification(utm_campaign);

-- Contact Attempts Indexes
CREATE INDEX IF NOT EXISTS idx_contact_attempts_lead_id ON contact_attempts(lead_id);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_provider_id ON contact_attempts(provider_id);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_timestamp ON contact_attempts(contact_timestamp);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_method ON contact_attempts(contact_method);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_status ON contact_attempts(contact_status);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_first_contact ON contact_attempts(is_first_contact);
CREATE INDEX IF NOT EXISTS idx_contact_attempts_time_since_submit ON contact_attempts(time_since_lead_submitted_minutes);

-- Jobs Indexes
CREATE INDEX IF NOT EXISTS idx_jobs_lead_id ON jobs(lead_id);
CREATE INDEX IF NOT EXISTS idx_jobs_appointment_id ON jobs(appointment_id);
CREATE INDEX IF NOT EXISTS idx_jobs_provider_id ON jobs(provider_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(job_status);
CREATE INDEX IF NOT EXISTS idx_jobs_type ON jobs(job_type);
CREATE INDEX IF NOT EXISTS idx_jobs_won_at ON jobs(won_at);
CREATE INDEX IF NOT EXISTS idx_jobs_lost_at ON jobs(lost_at);
CREATE INDEX IF NOT EXISTS idx_jobs_completed_at ON jobs(completed_at);
CREATE INDEX IF NOT EXISTS idx_jobs_scheduled_at ON jobs(scheduled_at);

-- Cost Ledger Indexes
CREATE INDEX IF NOT EXISTS idx_cost_ledger_date ON cost_ledger(cost_date);
CREATE INDEX IF NOT EXISTS idx_cost_ledger_account_id ON cost_ledger(account_id);
CREATE INDEX IF NOT EXISTS idx_cost_ledger_channel ON cost_ledger(channel);
CREATE INDEX IF NOT EXISTS idx_cost_ledger_campaign ON cost_ledger(campaign_name);
CREATE INDEX IF NOT EXISTS idx_cost_ledger_type ON cost_ledger(cost_type);

-- Event Stream Indexes
CREATE INDEX IF NOT EXISTS idx_event_stream_event_id ON analytics_event_stream(event_id);
CREATE INDEX IF NOT EXISTS idx_event_stream_event_type ON analytics_event_stream(event_type);
CREATE INDEX IF NOT EXISTS idx_event_stream_timestamp ON analytics_event_stream(event_timestamp);
CREATE INDEX IF NOT EXISTS idx_event_stream_lead_id ON analytics_event_stream(lead_id);
CREATE INDEX IF NOT EXISTS idx_event_stream_provider_id ON analytics_event_stream(provider_id);
CREATE INDEX IF NOT EXISTS idx_event_stream_processed ON analytics_event_stream(processed);
CREATE INDEX IF NOT EXISTS idx_event_stream_created_at ON analytics_event_stream(created_at);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Apply Updated At Triggers
CREATE TRIGGER update_lead_qualification_updated_at BEFORE UPDATE ON lead_qualification
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contact_attempts_updated_at BEFORE UPDATE ON contact_attempts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cost_ledger_updated_at BEFORE UPDATE ON cost_ledger
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- TABLE COMMENTS
-- ============================================================================

COMMENT ON TABLE lead_qualification IS 'Lead qualification tracking with spam detection, geo/service validation, and UTM attribution';
COMMENT ON TABLE contact_attempts IS 'All contact attempts to leads with timing and outcome tracking';
COMMENT ON TABLE jobs IS 'Job lifecycle tracking from booking to won/lost outcome';
COMMENT ON TABLE cost_ledger IS 'Marketing and operational cost tracking for ROI calculation';
COMMENT ON TABLE analytics_event_stream IS 'Event ingestion stream with idempotency and processing status';

-- Column Comments
COMMENT ON COLUMN lead_qualification.spam_score IS 'Spam probability score from 0.00 (clean) to 1.00 (definite spam)';
COMMENT ON COLUMN lead_qualification.lead_score IS 'Lead quality score 0-100, higher is better quality';
COMMENT ON COLUMN contact_attempts.time_since_lead_submitted_minutes IS 'Minutes elapsed from lead submission to contact attempt (for speed-to-lead calculation)';
COMMENT ON COLUMN jobs.lost_reason_category IS 'Categorized reason for lost job (for trend analysis)';
COMMENT ON COLUMN cost_ledger.leads_attributed IS 'Number of leads attributed to this cost entry (for CPQL calculation)';
COMMENT ON COLUMN analytics_event_stream.event_id IS 'Client-provided unique event ID for idempotency (prevents duplicate event processing)';
