-- LocalFix.ai Analytics Schema
-- Migration: 003 - Analytics and Monitoring Tables
-- Date: 2025-10-22
-- Purpose: Create comprehensive analytics tracking infrastructure

-- Analytics Events Table
-- Captures all platform events for tracking user behavior and system operations
CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type TEXT NOT NULL,
  provider_id UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES lead(id) ON DELETE SET NULL,
  user_id UUID REFERENCES app_user(id) ON DELETE SET NULL,
  session_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Provider Metrics Table
-- Pre-aggregated daily metrics for provider performance tracking
CREATE TABLE IF NOT EXISTS provider_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  impressions INT DEFAULT 0,
  clicks INT DEFAULT 0,
  bookings INT DEFAULT 0,
  completed INT DEFAULT 0,
  cancelled INT DEFAULT 0,
  revenue DECIMAL(10,2) DEFAULT 0.00,
  avg_response_time_mins INT,
  emergency_response_time_mins INT,
  standard_response_time_mins INT,
  dispute_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(provider_id, date)
);

-- System Metrics Table
-- Platform-wide metrics and performance indicators
CREATE TABLE IF NOT EXISTS system_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metric_name TEXT NOT NULL,
  metric_value DECIMAL(10,2) NOT NULL,
  dimensions JSONB DEFAULT '{}'::jsonb,
  timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Discovery Metrics Table
-- Track precision and recall for provider discovery
CREATE TABLE IF NOT EXISTS discovery_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  search_session_id TEXT NOT NULL,
  category TEXT NOT NULL,
  zip TEXT NOT NULL,
  total_retrieved INT NOT NULL,
  total_relevant INT NOT NULL,
  total_available INT NOT NULL,
  precision DECIMAL(5,2),
  recall DECIMAL(5,2),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- API Performance Metrics Table
-- Track API endpoint performance and latencies
CREATE TABLE IF NOT EXISTS api_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INT NOT NULL,
  response_time_ms INT NOT NULL,
  external_api_calls JSONB DEFAULT '[]'::jsonb,
  error_message TEXT,
  user_id UUID REFERENCES app_user(id) ON DELETE SET NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- External API Tracking Table
-- Monitor third-party API usage and performance
CREATE TABLE IF NOT EXISTS external_api_tracking (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INT,
  response_time_ms INT NOT NULL,
  success BOOLEAN NOT NULL,
  error_message TEXT,
  tokens_used INT,
  cost DECIMAL(10,4),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- MCP Tool Tracking Table
-- Track usage of MCP tools and their performance
CREATE TABLE IF NOT EXISTS mcp_tool_tracking (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tool_name TEXT NOT NULL,
  duration_ms INT NOT NULL,
  success BOOLEAN NOT NULL,
  parameters JSONB DEFAULT '{}'::jsonb,
  result JSONB DEFAULT '{}'::jsonb,
  error_message TEXT,
  session_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for Analytics Events
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_events_provider ON analytics_events(provider_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_lead ON analytics_events(lead_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user ON analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_metadata ON analytics_events USING GIN (metadata);

-- Indexes for Provider Metrics
CREATE INDEX IF NOT EXISTS idx_provider_metrics_provider ON provider_metrics(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_metrics_date ON provider_metrics(date);
CREATE INDEX IF NOT EXISTS idx_provider_metrics_provider_date ON provider_metrics(provider_id, date);

-- Indexes for System Metrics
CREATE INDEX IF NOT EXISTS idx_system_metrics_name ON system_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_system_metrics_timestamp ON system_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_system_metrics_name_timestamp ON system_metrics(metric_name, timestamp);
CREATE INDEX IF NOT EXISTS idx_system_metrics_dimensions ON system_metrics USING GIN (dimensions);

-- Indexes for Discovery Metrics
CREATE INDEX IF NOT EXISTS idx_discovery_metrics_session ON discovery_metrics(search_session_id);
CREATE INDEX IF NOT EXISTS idx_discovery_metrics_category ON discovery_metrics(category);
CREATE INDEX IF NOT EXISTS idx_discovery_metrics_created ON discovery_metrics(created_at);

-- Indexes for API Metrics
CREATE INDEX IF NOT EXISTS idx_api_metrics_endpoint ON api_metrics(endpoint);
CREATE INDEX IF NOT EXISTS idx_api_metrics_created ON api_metrics(created_at);
CREATE INDEX IF NOT EXISTS idx_api_metrics_endpoint_created ON api_metrics(endpoint, created_at);
CREATE INDEX IF NOT EXISTS idx_api_metrics_status ON api_metrics(status_code);

-- Indexes for External API Tracking
CREATE INDEX IF NOT EXISTS idx_external_api_provider ON external_api_tracking(provider);
CREATE INDEX IF NOT EXISTS idx_external_api_created ON external_api_tracking(created_at);
CREATE INDEX IF NOT EXISTS idx_external_api_success ON external_api_tracking(success);

-- Indexes for MCP Tool Tracking
CREATE INDEX IF NOT EXISTS idx_mcp_tool_name ON mcp_tool_tracking(tool_name);
CREATE INDEX IF NOT EXISTS idx_mcp_tool_session ON mcp_tool_tracking(session_id);
CREATE INDEX IF NOT EXISTS idx_mcp_tool_created ON mcp_tool_tracking(created_at);

-- Apply Updated At Trigger to Provider Metrics
CREATE TRIGGER update_provider_metrics_updated_at BEFORE UPDATE ON provider_metrics
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Table Comments
COMMENT ON TABLE analytics_events IS 'Comprehensive event tracking for all platform interactions';
COMMENT ON TABLE provider_metrics IS 'Daily aggregated performance metrics per provider';
COMMENT ON TABLE system_metrics IS 'Platform-wide performance and health metrics';
COMMENT ON TABLE discovery_metrics IS 'Precision and recall tracking for provider discovery algorithm';
COMMENT ON TABLE api_metrics IS 'API endpoint performance and usage tracking';
COMMENT ON TABLE external_api_tracking IS 'Third-party API monitoring (OpenAI, Google, Stripe)';
COMMENT ON TABLE mcp_tool_tracking IS 'MCP tool invocation tracking and performance';

-- Column Comments for Analytics Events
COMMENT ON COLUMN analytics_events.event_type IS 'Event type: provider_impression, card_click, slot_selected, booking_created, etc.';
COMMENT ON COLUMN analytics_events.metadata IS 'Flexible JSONB field for event-specific data';

-- Column Comments for Provider Metrics
COMMENT ON COLUMN provider_metrics.impressions IS 'Number of times provider card was shown to consumers';
COMMENT ON COLUMN provider_metrics.clicks IS 'Number of times "Choose & schedule" was clicked';
COMMENT ON COLUMN provider_metrics.bookings IS 'Number of confirmed bookings';
COMMENT ON COLUMN provider_metrics.completed IS 'Number of completed jobs';
COMMENT ON COLUMN provider_metrics.revenue IS 'Total revenue generated (excluding refunds)';
COMMENT ON COLUMN provider_metrics.avg_response_time_mins IS 'Average response time for all leads';
COMMENT ON COLUMN provider_metrics.emergency_response_time_mins IS 'Average response time for emergency leads (SLA: 15min)';
COMMENT ON COLUMN provider_metrics.standard_response_time_mins IS 'Average response time for standard leads (SLA: 2hr)';

-- Column Comments for Discovery Metrics
COMMENT ON COLUMN discovery_metrics.total_retrieved IS 'Number of providers returned by discovery algorithm';
COMMENT ON COLUMN discovery_metrics.total_relevant IS 'Number of relevant providers among retrieved (user clicked)';
COMMENT ON COLUMN discovery_metrics.total_available IS 'Total number of qualified providers available in territory';
COMMENT ON COLUMN discovery_metrics.precision IS 'Precision = relevant_retrieved / total_retrieved (target: ≥90%)';
COMMENT ON COLUMN discovery_metrics.recall IS 'Recall = relevant_retrieved / total_relevant (target: ≥70%)';
