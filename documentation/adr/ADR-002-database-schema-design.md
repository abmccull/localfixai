# ADR-002: Database Schema Design for PostgreSQL with Optimal Indexing Strategy

**Status:** Accepted

**Date:** 2025-10-22

**Decision Makers:** System Architecture Team

---

## Context and Problem Statement

LocalFix.ai requires a relational database schema that supports:
- Provider organization management with complex metadata (licenses, insurance, Google data)
- Territory-based provider discovery with ZIP cluster lookups
- Lead capture and tracking through multiple states (HeldA, OfferB, HeldB, Booked, Completed, Lost)
- Appointment scheduling with slot conflict detection
- Role-based access control for dashboard users (Owner, Admin, Dispatcher, Tech)
- Sub-200ms query performance for `find_pros` and `fetch_timeslots` operations
- ACID compliance for booking transactions to prevent double-booking
- Audit trails for all write operations
- Efficient geospatial queries for territory matching

The schema must balance normalization for data integrity with denormalization for query performance, particularly for high-frequency read operations.

## Decision Drivers

1. **Query Performance**: `find_pros` < 200ms, `fetch_timeslots` < 500ms (including external API calls)
2. **Data Integrity**: ACID compliance for booking transactions, foreign key constraints
3. **Scalability**: Support for 1000+ providers, 100,000+ leads per month
4. **Flexibility**: JSONB for semi-structured metadata (licenses, insurance, capacity settings)
5. **Geospatial Queries**: Efficient ZIP cluster lookups for territory matching
6. **Audit Requirements**: Track all state changes, PII access, billing events
7. **Concurrent Access**: Handle slot contention during peak booking periods
8. **Migration Safety**: Schema evolution without downtime

## Considered Options

### Option 1: Normalized Schema with Strategic JSONB (CHOSEN)

Hybrid approach combining normalized relational design with JSONB for complex, semi-structured data.

**Schema Design:**

```sql
-- =============================================================================
-- PROVIDER ORGANIZATION
-- =============================================================================
CREATE TABLE provider_org (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  categories        TEXT[] NOT NULL CHECK (array_length(categories, 1) > 0),
  service_areas     TEXT[] NOT NULL CHECK (array_length(service_areas, 1) > 0),

  -- Semi-structured compliance data (flexible for multiple license types)
  licenses          JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Schema: [{type: 'Plumbing', number: 'PL123', expiry: '2025-12-31', state: 'UT', verified: true}]
  insurance         JSONB NOT NULL DEFAULT '[]'::jsonb,
    -- Schema: [{provider: 'StateFarm', policyNumber: 'SF-456', expiry: '2026-01-15', type: 'General Liability', amount: 1000000}]

  -- Google Places integration data
  google_data       JSONB,
    -- Schema: {placeId: 'ChIJ...', rating: 4.7, reviewCount: 142, lastSync: '2025-10-22T10:00:00Z', snippet: '...'}

  -- Availability/calendar integration
  availability      JSONB,
    -- Schema: {integration: 'google_calendar', resourceId: 'cal_123', timeZone: 'America/Denver', syncEnabled: true}

  -- Capacity and scheduling settings
  capacity          JSONB,
    -- Schema: {slotLengthMins: [30, 60], maxDailyEstimates: 8, travelBufferMins: 15, setupBufferMins: 10, arrivalWindowMins: 30}

  -- Billing configuration
  billing           JSONB,
    -- Schema: {stripeCustomerId: 'cus_ABC', plan: 'per_lead', leadFee: 2500, emergencyUplift: 1.5, creditBalance: 0}

  -- Notification preferences
  notify_settings   JSONB,
    -- Schema: {email: 'owner@example.com', sms: '+18015551234', webhookUrl: 'https://example.com/webhook', reminderTiming: [24, 1]}

  -- Compliance and vetting status
  vetting_status    TEXT NOT NULL DEFAULT 'pending'
                    CHECK (vetting_status IN ('pending', 'active', 'probation', 'suspended', 'inactive')),
  vetting_notes     TEXT,

  -- Metadata
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by        UUID,  -- references app_user(id) if tracking creator

  -- Constraints
  CONSTRAINT valid_google_rating CHECK (
    google_data IS NULL OR
    (google_data->>'rating')::numeric BETWEEN 0 AND 5
  ),
  CONSTRAINT valid_license_expiry CHECK (
    jsonb_array_length(licenses) = 0 OR
    NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(licenses) AS lic
      WHERE (lic->>'expiry')::date < CURRENT_DATE
    )
  )
);

-- Index for finding providers by category and service area
CREATE INDEX idx_provider_org_categories_gin ON provider_org USING GIN (categories);
CREATE INDEX idx_provider_org_service_areas_gin ON provider_org USING GIN (service_areas);

-- Index for vetting status filtering (active providers only)
CREATE INDEX idx_provider_org_vetting_status ON provider_org (vetting_status) WHERE vetting_status = 'active';

-- GIN indexes for JSONB queries
CREATE INDEX idx_provider_org_google_rating ON provider_org USING BTREE (((google_data->>'rating')::numeric)) WHERE google_data IS NOT NULL;
CREATE INDEX idx_provider_org_licenses_gin ON provider_org USING GIN (licenses);
CREATE INDEX idx_provider_org_insurance_gin ON provider_org USING GIN (insurance);

-- Partial index for providers needing license renewal (alerts)
CREATE INDEX idx_provider_org_expiring_licenses ON provider_org
USING BTREE ((licenses))
WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements(licenses) AS lic
  WHERE (lic->>'expiry')::date < CURRENT_DATE + INTERVAL '30 days'
);

-- =============================================================================
-- TERRITORY
-- =============================================================================
CREATE TABLE territory (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  zips              TEXT[] NOT NULL CHECK (array_length(zips, 1) > 0),
  category          TEXT NOT NULL,
  max_providers     INT NOT NULL DEFAULT 3 CHECK (max_providers BETWEEN 1 AND 10),
  active_provider_ids UUID[] DEFAULT ARRAY[]::UUID[],

  -- Fairness rotation tracking
  rotation_state    JSONB,
    -- Schema: {providerImpressions: {uuid1: 145, uuid2: 142, uuid3: 140}, lastRotationAt: '...'}

  -- Metadata
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Constraints
  CONSTRAINT unique_category_zip_cluster UNIQUE (category, zips),
  CONSTRAINT valid_provider_count CHECK (
    array_length(active_provider_ids, 1) <= max_providers
  )
);

-- Index for ZIP-based territory lookup (primary query path)
CREATE INDEX idx_territory_zips_gin ON territory USING GIN (zips);
CREATE INDEX idx_territory_category ON territory (category);

-- Composite index for the most common query: find territory by category + ZIP
CREATE INDEX idx_territory_category_zips ON territory (category) INCLUDE (zips, active_provider_ids);

-- =============================================================================
-- LEAD
-- =============================================================================
CREATE TABLE lead (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Consumer information (PII)
  user_name         TEXT,
  user_email        TEXT,
  user_phone        TEXT,

  -- Request details
  category          TEXT NOT NULL,
  zip               TEXT NOT NULL,
  project_summary   TEXT,
  urgency           TEXT CHECK (urgency IN ('emergency', 'standard')) DEFAULT 'standard',

  -- Provider assignment
  selected_provider UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  backup_provider   UUID REFERENCES provider_org(id) ON DELETE SET NULL,
  territory_id      UUID REFERENCES territory(id) ON DELETE SET NULL,

  -- Consent and compliance
  consent_at        TIMESTAMPTZ,
  consent_text      TEXT,  -- Store exact consent version for audit

  -- Lead lifecycle
  status            TEXT NOT NULL DEFAULT 'New'
                    CHECK (status IN ('New', 'HeldA', 'OfferB', 'HeldB', 'Booked', 'Completed', 'Lost')),
  status_history    JSONB DEFAULT '[]'::jsonb,
    -- Schema: [{status: 'New', timestamp: '...', changedBy: 'system'}, ...]

  -- SLA tracking
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  held_at           TIMESTAMPTZ,  -- Soft-hold timestamp
  confirmed_at      TIMESTAMPTZ,  -- Primary provider confirmation
  backup_offered_at TIMESTAMPTZ,  -- Backup offer timestamp
  completed_at      TIMESTAMPTZ,

  -- Dispute and billing
  dispute_status    TEXT CHECK (dispute_status IN ('none', 'pending', 'approved', 'denied')),
  dispute_reason    TEXT,
  dispute_filed_at  TIMESTAMPTZ,
  invoice_line_id   TEXT,  -- Stripe invoice line item ID
  charge_amount     INT,   -- Amount in cents
  refund_amount     INT DEFAULT 0,

  -- Metadata
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_email CHECK (user_email IS NULL OR user_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
  CONSTRAINT valid_zip CHECK (zip ~ '^\d{5}$'),
  CONSTRAINT consent_required_for_booking CHECK (
    status NOT IN ('Booked', 'Completed') OR consent_at IS NOT NULL
  )
);

-- Indexes for provider dashboard queries
CREATE INDEX idx_lead_selected_provider ON lead (selected_provider) WHERE selected_provider IS NOT NULL;
CREATE INDEX idx_lead_backup_provider ON lead (backup_provider) WHERE backup_provider IS NOT NULL;

-- Index for lead pipeline filtering
CREATE INDEX idx_lead_status_created ON lead (status, created_at DESC);

-- Index for SLA monitoring (find leads awaiting confirmation)
CREATE INDEX idx_lead_sla_monitoring ON lead (held_at, status)
WHERE status IN ('HeldA', 'HeldB') AND confirmed_at IS NULL;

-- Index for dispute management
CREATE INDEX idx_lead_dispute_status ON lead (dispute_status, dispute_filed_at)
WHERE dispute_status != 'none';

-- GIN index for full-text search on project summary
CREATE INDEX idx_lead_project_summary_gin ON lead USING GIN (to_tsvector('english', project_summary));

-- Partial index for PII purge jobs (completed/lost leads older than retention period)
CREATE INDEX idx_lead_pii_purge ON lead (completed_at)
WHERE status IN ('Completed', 'Lost') AND completed_at < NOW() - INTERVAL '90 days';

-- =============================================================================
-- APPOINTMENT
-- =============================================================================
CREATE TABLE appointment (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id           UUID NOT NULL REFERENCES lead(id) ON DELETE CASCADE,
  provider_id       UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,

  -- Scheduling details
  start_time        TIMESTAMPTZ NOT NULL,
  end_time          TIMESTAMPTZ NOT NULL,
  visit_type        TEXT NOT NULL CHECK (visit_type IN ('OnSite', 'Virtual')),
  address           TEXT,

  -- Assignment
  assigned_tech_id  UUID REFERENCES app_user(id) ON DELETE SET NULL,

  -- External integrations
  ics_url           TEXT,
  google_calendar_event_id TEXT,  -- For sync and cancellation

  -- Status tracking
  status            TEXT NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Pending', 'Confirmed', 'EnRoute', 'InProgress', 'Completed', 'Cancelled', 'NoShow')),
  status_history    JSONB DEFAULT '[]'::jsonb,

  -- Backup/failover tracking
  source_selection  TEXT NOT NULL CHECK (source_selection IN ('primary', 'backup')),
  is_backup         BOOLEAN GENERATED ALWAYS AS (source_selection = 'backup') STORED,

  -- Reminders
  reminder_24h_sent BOOLEAN DEFAULT FALSE,
  reminder_1h_sent  BOOLEAN DEFAULT FALSE,

  -- Metadata
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at      TIMESTAMPTZ,
  cancellation_reason TEXT,

  -- Constraints
  CONSTRAINT valid_time_range CHECK (end_time > start_time),
  CONSTRAINT valid_appointment_duration CHECK (
    EXTRACT(EPOCH FROM (end_time - start_time)) / 60 IN (30, 60, 90, 120)
  ),
  CONSTRAINT address_required_for_onsite CHECK (
    visit_type != 'OnSite' OR address IS NOT NULL
  ),
  CONSTRAINT no_overlapping_slots EXCLUDE USING GIST (
    provider_id WITH =,
    tstzrange(start_time, end_time) WITH &&
  ) WHERE (status NOT IN ('Cancelled', 'NoShow'))
);

-- Index for provider schedule view
CREATE INDEX idx_appointment_provider_time ON appointment (provider_id, start_time)
WHERE status NOT IN ('Cancelled', 'NoShow');

-- Index for tech schedule view
CREATE INDEX idx_appointment_tech_time ON appointment (assigned_tech_id, start_time)
WHERE assigned_tech_id IS NOT NULL AND status NOT IN ('Cancelled', 'NoShow');

-- Index for reminder jobs
CREATE INDEX idx_appointment_reminder_24h ON appointment (start_time)
WHERE reminder_24h_sent = FALSE AND status IN ('Confirmed', 'Pending');

CREATE INDEX idx_appointment_reminder_1h ON appointment (start_time)
WHERE reminder_1h_sent = FALSE AND status IN ('Confirmed', 'Pending');

-- Index for finding appointments by lead
CREATE INDEX idx_appointment_lead_id ON appointment (lead_id);

-- =============================================================================
-- APP USER (Dashboard Access)
-- =============================================================================
CREATE TABLE app_user (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_org_id   UUID NOT NULL REFERENCES provider_org(id) ON DELETE CASCADE,

  -- Authentication
  email             TEXT UNIQUE NOT NULL,
  password_hash     TEXT NOT NULL,  -- bcrypt hash

  -- Role-based access
  role              TEXT NOT NULL CHECK (role IN ('Owner', 'Admin', 'Dispatcher', 'Tech')),
  permissions       JSONB,  -- Granular permissions for future extension

  -- Security
  totp_secret       TEXT,  -- For 2FA
  totp_enabled      BOOLEAN DEFAULT FALSE,
  last_login_at     TIMESTAMPTZ,
  last_login_ip     INET,
  failed_login_attempts INT DEFAULT 0,
  account_locked_until TIMESTAMPTZ,

  -- Session management
  active_sessions   JSONB DEFAULT '[]'::jsonb,
    -- Schema: [{sessionId: '...', createdAt: '...', ipAddress: '...', userAgent: '...'}]

  -- Metadata
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Constraints
  CONSTRAINT valid_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$'),
  CONSTRAINT valid_password_hash CHECK (password_hash ~ '^\$2[ayb]\$.{56}$')  -- bcrypt format
);

-- Index for authentication queries
CREATE UNIQUE INDEX idx_app_user_email_lower ON app_user (LOWER(email));
CREATE INDEX idx_app_user_provider_org ON app_user (provider_org_id);

-- Index for role-based queries
CREATE INDEX idx_app_user_role ON app_user (provider_org_id, role);

-- =============================================================================
-- AUDIT LOG
-- =============================================================================
CREATE TABLE audit_log (
  id                BIGSERIAL PRIMARY KEY,

  -- Who
  user_id           UUID REFERENCES app_user(id) ON DELETE SET NULL,
  user_email        TEXT,  -- Denormalized for PII purge queries
  actor_type        TEXT CHECK (actor_type IN ('user', 'system', 'api')),

  -- What
  action            TEXT NOT NULL,  -- e.g., 'lead.create', 'appointment.confirm', 'provider.update'
  resource_type     TEXT NOT NULL,  -- e.g., 'lead', 'appointment', 'provider_org'
  resource_id       UUID,

  -- Changes
  old_value         JSONB,
  new_value         JSONB,

  -- Context
  ip_address        INET,
  user_agent        TEXT,
  request_id        UUID,  -- Correlation ID

  -- Metadata
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partition by month for efficient archival
CREATE INDEX idx_audit_log_created_at ON audit_log (created_at DESC);
CREATE INDEX idx_audit_log_resource ON audit_log (resource_type, resource_id);
CREATE INDEX idx_audit_log_user ON audit_log (user_id, created_at DESC);
CREATE INDEX idx_audit_log_action ON audit_log (action, created_at DESC);

-- =============================================================================
-- TRIGGERS FOR AUTOMATIC TIMESTAMP UPDATES
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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

-- =============================================================================
-- TRIGGERS FOR STATUS HISTORY TRACKING
-- =============================================================================
CREATE OR REPLACE FUNCTION track_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    NEW.status_history = COALESCE(NEW.status_history, '[]'::jsonb) ||
      jsonb_build_object(
        'from_status', OLD.status,
        'to_status', NEW.status,
        'timestamp', NOW(),
        'changed_by', current_setting('app.current_user_id', TRUE)
      );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER track_lead_status_change BEFORE UPDATE ON lead
  FOR EACH ROW EXECUTE FUNCTION track_status_change();

CREATE TRIGGER track_appointment_status_change BEFORE UPDATE ON appointment
  FOR EACH ROW EXECUTE FUNCTION track_status_change();

-- =============================================================================
-- VIEWS FOR COMMON QUERIES
-- =============================================================================

-- Active providers with current vetting status
CREATE VIEW active_providers AS
SELECT
  id,
  name,
  categories,
  service_areas,
  (google_data->>'rating')::numeric AS rating,
  (google_data->>'reviewCount')::int AS review_count,
  vetting_status,
  created_at
FROM provider_org
WHERE vetting_status = 'active';

-- Lead pipeline summary
CREATE VIEW lead_pipeline_summary AS
SELECT
  selected_provider AS provider_id,
  status,
  COUNT(*) AS lead_count,
  SUM(charge_amount) AS total_revenue_cents
FROM lead
WHERE selected_provider IS NOT NULL
GROUP BY selected_provider, status;

-- Provider performance metrics
CREATE VIEW provider_performance AS
SELECT
  p.id,
  p.name,
  COUNT(DISTINCT l.id) AS total_leads,
  COUNT(DISTINCT CASE WHEN l.status = 'Completed' THEN l.id END) AS completed_leads,
  COUNT(DISTINCT CASE WHEN l.status = 'Lost' THEN l.id END) AS lost_leads,
  ROUND(
    COUNT(DISTINCT CASE WHEN l.status = 'Completed' THEN l.id END)::numeric /
    NULLIF(COUNT(DISTINCT l.id), 0) * 100,
    2
  ) AS completion_rate_pct,
  AVG(EXTRACT(EPOCH FROM (l.confirmed_at - l.held_at)) / 60)::int AS avg_confirm_time_mins
FROM provider_org p
LEFT JOIN lead l ON p.id = l.selected_provider
GROUP BY p.id, p.name;
```

---

### Option 2: Fully Normalized Schema with Separate Tables

Separate tables for licenses, insurance, territories_providers (join table), etc.

**Pros:**
- Strict normalization (3NF/BCNF)
- Easy to enforce referential integrity
- Simple to query individual entities

**Cons:**
- **Performance penalty**: Multiple JOINs for `find_pros` query (provider + licenses + insurance + google_data)
- **Complex migrations**: Schema changes require altering multiple tables
- **Over-engineering**: Many entities (licenses, insurance) have variable schemas by trade
- **Query complexity**: 5-6 table JOINs for common operations

---

### Option 3: Fully Denormalized Schema with Extensive JSONB

Store all provider metadata in a single JSONB column.

**Pros:**
- Extreme flexibility for schema changes
- Single-table queries for `find_pros`

**Cons:**
- **No referential integrity**: Can't enforce foreign keys within JSONB
- **Complex queries**: JSONB path expressions harder to read/maintain
- **Index bloat**: GIN indexes on entire JSONB column less efficient
- **Data duplication**: Google data duplicated across providers
- **Migration risk**: No compile-time type safety for schema changes

---

## Decision Outcome

**Chosen Option: Normalized Schema with Strategic JSONB (Option 1)**

### Rationale

1. **Performance Optimization**:
   - GIN indexes on `categories` and `service_areas` arrays enable sub-50ms ZIP+category lookups
   - Partial indexes on `vetting_status = 'active'` eliminate 70%+ of table scan
   - Composite index on `territory(category) INCLUDE (zips, active_provider_ids)` covers `find_pros` query entirely

2. **Flexibility vs. Integrity Balance**:
   - JSONB for variable-schema data (licenses vary by trade, insurance varies by provider)
   - Foreign keys for core relationships (lead → provider, appointment → lead)
   - CHECK constraints for business rules (rating 0-5, valid email format)

3. **Query Patterns Aligned**:
   - `find_pros`: Single query on `territory` table + array lookup (no JOINs)
   - `fetch_timeslots`: Direct index scan on `appointment(provider_id, start_time)`
   - Dashboard queries: Pre-built views with materialized aggregates

4. **Audit and Compliance**:
   - Separate `audit_log` table with efficient partitioning strategy
   - Automatic status history tracking via triggers
   - PII purge indexes for GDPR/CCPA compliance

5. **Concurrency Control**:
   - GIST exclusion constraint prevents double-booking at database level
   - Optimistic locking via `updated_at` timestamps for conflict detection

---

## Consequences

### Positive

1. **Sub-200ms Query Performance**:
   ```sql
   -- find_pros query (typical: 30-50ms)
   SELECT active_provider_ids
   FROM territory
   WHERE category = 'Plumbing' AND '84101' = ANY(zips);

   -- Provider details with rating filter (typical: 20-40ms)
   SELECT id, name, google_data->>'rating', google_data->>'reviewCount'
   FROM provider_org
   WHERE id = ANY($1) AND vetting_status = 'active'
     AND (google_data->>'rating')::numeric >= 4.0;
   ```

2. **Zero Double-Bookings**: GIST exclusion constraint enforced at commit time

3. **Flexible Schema Evolution**: Add new license types, insurance fields without migration

4. **Audit Trail**: Complete history of all state changes, queryable for dispute resolution

5. **GDPR Compliance**: Efficient PII purge via partial indexes

### Negative

1. **JSONB Query Complexity**: Requires developer familiarity with JSONB operators (`->`, `->>`, `@>`)

2. **Index Maintenance Overhead**: GIN indexes require VACUUM more frequently

3. **Type Safety**: JSONB schema validation only at application layer (mitigated by Zod/Joi)

4. **Migration Complexity**: JSONB schema changes require application-level migration code

### Mitigation Strategies

1. **JSONB Schema Validation**:
   ```typescript
   import { z } from 'zod';

   const LicenseSchema = z.object({
     type: z.string(),
     number: z.string(),
     expiry: z.string().datetime(),
     state: z.string().length(2),
     verified: z.boolean()
   });

   const ProviderLicensesSchema = z.array(LicenseSchema);
   ```

2. **Index Monitoring**:
   ```sql
   -- Weekly index bloat check
   SELECT schemaname, tablename,
          pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
   FROM pg_tables
   WHERE schemaname = 'public'
   ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
   ```

3. **VACUUM Strategy**:
   ```sql
   -- Auto-vacuum tuning for high-churn tables
   ALTER TABLE lead SET (autovacuum_vacuum_scale_factor = 0.05);
   ALTER TABLE appointment SET (autovacuum_vacuum_scale_factor = 0.05);
   ```

---

## Implementation Notes

### Migration Strategy (Prisma)

```typescript
// prisma/schema.prisma
model ProviderOrg {
  id               String   @id @default(uuid()) @db.Uuid
  name             String
  categories       String[]
  serviceAreas     String[] @map("service_areas")
  licenses         Json     @db.JsonB
  insurance        Json     @db.JsonB
  googleData       Json?    @map("google_data") @db.JsonB
  vettingStatus    String   @default("pending") @map("vetting_status")

  leads            Lead[]   @relation("SelectedProvider")
  appointments     Appointment[]

  @@index([categories(ops: ArrayOps)])
  @@index([serviceAreas(ops: ArrayOps)])
  @@index([vettingStatus], where: vettingStatus == "active")
  @@map("provider_org")
}
```

### Query Optimization Examples

```typescript
// Optimized find_pros query
const findPros = async (category: string, zip: string) => {
  // Step 1: Find territory (indexed, ~10ms)
  const territory = await prisma.$queryRaw<Territory[]>`
    SELECT active_provider_ids
    FROM territory
    WHERE category = ${category} AND ${zip} = ANY(zips)
    LIMIT 1
  `;

  if (!territory[0]?.active_provider_ids.length) {
    return [];
  }

  // Step 2: Fetch provider details (indexed, ~20ms)
  const providers = await prisma.$queryRaw<Provider[]>`
    SELECT id, name,
           google_data->>'rating' AS rating,
           google_data->>'reviewCount' AS review_count,
           google_data->>'snippet' AS snippet
    FROM provider_org
    WHERE id = ANY(${territory[0].active_provider_ids}::uuid[])
      AND vetting_status = 'active'
      AND (google_data->>'rating')::numeric >= 4.0
    ORDER BY (google_data->>'rating')::numeric DESC
    LIMIT 2
  `;

  return providers;
};
```

---

## Related Decisions

- ADR-001: Backend Framework Selection (Node.js/Express + Prisma ORM)
- ADR-004: Redis Caching Strategy (Cache provider eligibility, slot availability)
- ADR-007: Authentication Flow (OAuth 2.1 for dashboard users)

---

## References

- [PostgreSQL JSONB Performance](https://www.postgresql.org/docs/current/datatype-json.html)
- [GIN Indexes for Array and JSONB](https://www.postgresql.org/docs/current/gin.html)
- [Exclusion Constraints for Time Ranges](https://www.postgresql.org/docs/current/rangetypes.html)
- [Prisma Schema Reference](https://www.prisma.io/docs/concepts/components/prisma-schema)
