# LocalFix.ai System Architecture Diagram

**Version:** 1.0.0
**Date:** 2025-10-22
**Status:** Current

---

## High-Level System Overview

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           LOCALFIX.AI SYSTEM ARCHITECTURE                        │
│                                                                                  │
│  ┌────────────────┐        ┌─────────────────┐        ┌──────────────────┐    │
│  │   CONSUMER     │        │    PROVIDER     │        │    EXTERNAL      │    │
│  │   (ChatGPT)    │        │   DASHBOARD     │        │    SERVICES      │    │
│  └────────────────┘        └─────────────────┘        └──────────────────┘    │
│          │                          │                           │               │
│          │                          │                           │               │
│          ▼                          ▼                           ▼               │
│  ┌────────────────────────────────────────────────────────────────────────┐   │
│  │                         API GATEWAY / LOAD BALANCER                     │   │
│  │                        (AWS ALB + Rate Limiting)                        │   │
│  └────────────────────────────────────────────────────────────────────────┘   │
│          │                          │                           │               │
│          │                          │                           │               │
│  ┌───────▼──────────┐      ┌───────▼──────────┐      ┌────────▼────────┐     │
│  │  MCP SERVER      │      │   DASHBOARD API  │      │  INTEGRATION    │     │
│  │  (Node.js/TS)    │      │   (Node.js/TS)   │      │    SERVICES     │     │
│  │                  │      │                  │      │                 │     │
│  │ - find_pros      │      │ - Lead Mgmt      │      │ - Google APIs   │     │
│  │ - fetch_slots    │      │ - Schedule       │      │ - Stripe        │     │
│  │ - capture_lead   │      │ - Analytics      │      │ - Email/SMS     │     │
│  │ - create_appt    │      │ - Billing        │      │                 │     │
│  └──────────────────┘      └──────────────────┘      └─────────────────┘     │
│          │                          │                           │               │
│          └──────────────┬───────────┴───────────────┬───────────┘              │
│                         │                           │                          │
│                         ▼                           ▼                          │
│          ┌──────────────────────────┐    ┌─────────────────────┐             │
│          │   CACHING LAYER          │    │   DATA LAYER        │             │
│          │   (Redis/ElastiCache)    │    │   (PostgreSQL RDS)  │             │
│          │                          │    │                     │             │
│          │ - Slot availability      │    │ - provider_org      │             │
│          │ - Provider eligibility   │    │ - territory         │             │
│          │ - Soft-holds (30 min)    │    │ - lead              │             │
│          │ - Rate limits            │    │ - appointment       │             │
│          │ - Session state          │    │ - app_user          │             │
│          │ - Idempotency keys       │    │ - audit_log         │             │
│          └──────────────────────────┘    └─────────────────────┘             │
│                                                                                  │
│          ┌──────────────────────────┐    ┌─────────────────────┐             │
│          │   FILE STORAGE           │    │   MONITORING        │             │
│          │   (AWS S3)               │    │   (CloudWatch/X-Ray)│             │
│          │                          │    │                     │             │
│          │ - License docs           │    │ - Metrics           │             │
│          │ - Insurance docs         │    │ - Logs              │             │
│          │ - Provider logos         │    │ - Traces            │             │
│          └──────────────────────────┘    │ - Alerts            │             │
│                                           └─────────────────────┘             │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## Detailed Component Architecture

### 1. Consumer Flow (ChatGPT → MCP Server → Backend)

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              CONSUMER BOOKING FLOW                                   │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐
│  ChatGPT     │  User: "I need a plumber in 84101"
│  Interface   │
└──────┬───────┘
       │
       │ (1) Tool Call: find_pros
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  MCP SERVER (Node.js/Express)                                                     │
│                                                                                   │
│  POST /api/v1/mcp/find_pros                                                       │
│  {                                                                                │
│    "category": "Plumbing",                                                        │
│    "zip": "84101",                                                                │
│    "urgency": "standard"                                                          │
│  }                                                                                │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Tool Handler: findProsTool                                               │    │
│  │                                                                           │    │
│  │ 1. Validate input (Zod schema)                                           │    │
│  │ 2. Check rate limit (Redis: 60 req/min per IP)                           │    │
│  │ 3. Query territory lookup (PostgreSQL or Redis cache)                    │    │
│  │    SELECT active_provider_ids FROM territory                             │    │
│  │    WHERE category = 'Plumbing' AND '84101' = ANY(zips)                   │    │
│  │                                                                           │    │
│  │ 4. Fetch provider details (PostgreSQL + Redis cache)                     │    │
│  │    SELECT id, name, google_data->>'rating', ...                          │    │
│  │    FROM provider_org                                                     │    │
│  │    WHERE id = ANY($1) AND vetting_status = 'active'                      │    │
│  │                                                                           │    │
│  │ 5. Apply fairness rotation (Redis impression tracking)                   │    │
│  │    HINCRBY territory:impressions:Plumbing:84101 {providerId} 1           │    │
│  │                                                                           │    │
│  │ 6. Render widget HTML with CSP nonce                                     │    │
│  │                                                                           │    │
│  │ 7. Return response:                                                      │    │
│  │    {                                                                     │    │
│  │      "type": "widget",                                                   │    │
│  │      "html": "<div>...</div>",                                           │    │
│  │      "metadata": {                                                       │    │
│  │        "widgetType": "provider_recommendations",                         │    │
│  │        "_meta": { "widgetDomain": "LocalFix.ai", ... }                   │    │
│  │      }                                                                   │    │
│  │    }                                                                     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (2) Widget rendered in ChatGPT iframe
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  CHATGPT IFRAME (Sandboxed Widget)                                               │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────┐            │
│  │ Provider Card 1                                                  │            │
│  │ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │            │
│  │ 🔧 Smith Plumbing                    ✓ Licensed & Insured        │            │
│  │ ★★★★★ 4.8 (142 reviews)                                          │            │
│  │ "Professional, on-time, fair pricing"                            │            │
│  │ 📍 Salt Lake City Metro                                          │            │
│  │                                                                   │            │
│  │ [ Choose & Schedule ]  ◄── User clicks                           │            │
│  └─────────────────────────────────────────────────────────────────┘            │
│                                                                                   │
│  CSP: script-src 'self' 'nonce-{NONCE}' https://cdn.skybridge.io                │
│       connect-src 'self' https://api.localfix.ai                                 │
│       frame-ancestors https://chat.openai.com                                    │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (3) User clicks "Choose & Schedule" → fetch_timeslots
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  MCP SERVER: POST /api/v1/mcp/fetch_timeslots                                    │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Tool Handler: fetchTimeslotsTool                                         │    │
│  │                                                                           │    │
│  │ 1. Check Redis cache (5-min TTL)                                         │    │
│  │    GET slots:{providerId}:{date}                                         │    │
│  │                                                                           │    │
│  │ 2. If cache miss, fetch in parallel:                                     │    │
│  │    a) Provider capacity settings (PostgreSQL)                            │    │
│  │    b) Google Calendar FreeBusy (External API)                            │    │
│  │    c) Existing appointments (PostgreSQL)                                 │    │
│  │                                                                           │    │
│  │    Promise.all([                                                         │    │
│  │      providerService.getById(providerId),                                │    │
│  │      googleCalendarService.getFreeBusy(providerId, startDate, 7),        │    │
│  │      appointmentService.getProviderAppointments(providerId, ...)         │    │
│  │    ])                                                                    │    │
│  │                                                                           │    │
│  │ 3. Generate available slots:                                             │    │
│  │    - Apply travel buffer (15 min)                                        │    │
│  │    - Apply setup buffer (10 min)                                         │    │
│  │    - Filter out FreeBusy blocked times                                   │    │
│  │    - Filter out existing appointments                                    │    │
│  │    - Check soft-holds (Redis)                                            │    │
│  │                                                                           │    │
│  │ 4. Cache result (5-min TTL)                                              │    │
│  │    SETEX slots:{providerId}:{date} 300 {slotsJson}                       │    │
│  │                                                                           │    │
│  │ 5. Render scheduler widget HTML                                          │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (4) User selects slot → soft-hold acquired
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  REDIS: Atomic Soft-Hold                                                         │
│                                                                                   │
│  SET soft-hold:{slotId} {sessionData} NX EX 1800                                 │
│  ↳ NX: Only set if key doesn't exist (atomic check-and-set)                      │
│  ↳ EX 1800: Expire in 30 minutes                                                 │
│                                                                                   │
│  If successful → User fills lead capture form                                    │
│  If conflict → Display "Slot no longer available"                                │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (5) User submits form → capture_lead
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  MCP SERVER: POST /api/v1/mcp/capture_lead                                       │
│                                                                                   │
│  Headers: Idempotency-Key: {uuid}                                                │
│                                                                                   │
│  1. Check idempotency (Redis)                                                    │
│     GET idempotency:{uuid} → If exists, return cached response                   │
│                                                                                   │
│  2. Validate PII (Zod schema: email, phone, consent)                             │
│                                                                                   │
│  3. Create lead (PostgreSQL transaction)                                         │
│     INSERT INTO lead (user_name, user_email, ... status='New')                   │
│                                                                                   │
│  4. Log audit event (PostgreSQL)                                                 │
│     INSERT INTO audit_log (action='lead.create', ...)                            │
│                                                                                   │
│  5. Cache response (Redis, 24h)                                                  │
│     SETEX idempotency:{uuid} 86400 {responseJson}                                │
│                                                                                   │
│  6. Return: { leadId, status: 'New' }                                            │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (6) User clicks "Book" → create_appointment
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  MCP SERVER: POST /api/v1/mcp/create_appointment                                 │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ PostgreSQL Transaction:                                                   │    │
│  │                                                                           │    │
│  │ BEGIN;                                                                    │    │
│  │                                                                           │    │
│  │ 1. Check slot conflict (exclusion constraint will catch at commit)       │    │
│  │    SELECT * FROM appointment                                             │    │
│  │    WHERE provider_id = $1                                                │    │
│  │      AND tstzrange(start_time, end_time) && tstzrange($2, $3)            │    │
│  │      AND status NOT IN ('Cancelled', 'NoShow')                            │    │
│  │                                                                           │    │
│  │ 2. Create appointment                                                    │    │
│  │    INSERT INTO appointment (lead_id, provider_id, start_time, ...)       │    │
│  │    VALUES ($1, $2, $3, ...) RETURNING id                                 │    │
│  │                                                                           │    │
│  │ 3. Update lead status                                                    │    │
│  │    UPDATE lead SET status = 'HeldA', held_at = NOW()                     │    │
│  │    WHERE id = $1                                                         │    │
│  │                                                                           │    │
│  │ 4. Generate ICS link                                                     │    │
│  │    UPDATE appointment SET ics_url = $1 WHERE id = $2                     │    │
│  │                                                                           │    │
│  │ COMMIT; ◄── Exclusion constraint enforced here                           │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│                                                                                   │
│  Post-Transaction:                                                                │
│  - Release soft-hold (Redis): DEL soft-hold:{slotId}                              │
│  - Invalidate slot cache (Redis): DEL slots:{providerId}:{date}                  │
│  - Send confirmation email/SMS (async, non-blocking)                              │
│  - Start SLA timer (15 min emergency / 120 min standard)                          │
│  - Cache idempotent response (Redis, 24h)                                         │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (7) Confirmation displayed in chat
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  ChatGPT: "✓ Appointment Booked!"                                                │
│                                                                                   │
│  📅 Tuesday, Oct 24 at 2:00 PM                                                   │
│  🔧 Smith Plumbing                                                                │
│  📍 123 Main St, Salt Lake City                                                   │
│                                                                                   │
│  [ Add to Calendar ]  [ Message Provider ]  [ Change Time ]                      │
│                                                                                   │
│  Check your email for confirmation and reminders (24h & 1h before).              │
└───────────────────────────────────────────────────────────────────────────────────┘
```

---

### 2. Provider Dashboard Flow

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                            PROVIDER DASHBOARD FLOW                                   │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐
│  Provider    │  Opens https://dashboard.localfix.ai
│  (Browser)   │
└──────┬───────┘
       │
       │ (1) OAuth 2.1 with PKCE Login
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  DASHBOARD API: GET /auth/authorize                                              │
│                                                                                   │
│  Frontend generates PKCE:                                                         │
│  - code_verifier = random(32 bytes)                                              │
│  - code_challenge = SHA256(code_verifier)                                        │
│                                                                                   │
│  Redirects to: /auth/authorize?                                                  │
│    response_type=code                                                            │
│    &client_id=dashboard-client                                                   │
│    &redirect_uri=https://dashboard.localfix.ai/auth/callback                     │
│    &scope=profile email calendar                                                 │
│    &code_challenge={SHA256}                                                      │
│    &code_challenge_method=S256                                                   │
│    &state={CSRF token}                                                           │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (2) Display login form
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  Login Page                                                                       │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│  Email:    [owner@smithplumbing.com              ]                               │
│  Password: [••••••••••••••••]                                                    │
│                                                                                   │
│  [ Sign In ]                                                                      │
│                                                                                   │
│  Forgot password?                                                                 │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (3) POST /auth/login
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  Authentication Service                                                           │
│                                                                                   │
│  1. Rate limit check (5 attempts per 15 min per IP)                              │
│                                                                                   │
│  2. Find user in PostgreSQL:                                                     │
│     SELECT * FROM app_user WHERE email = $1                                      │
│                                                                                   │
│  3. Verify password:                                                             │
│     bcrypt.compare(password, user.password_hash)                                 │
│                                                                                   │
│  4. Check account lock:                                                          │
│     IF failed_login_attempts >= 5 → Lock for 15 min                              │
│                                                                                   │
│  5. Verify 2FA if enabled:                                                       │
│     TOTP.verify(totp_code, user.totp_secret)                                     │
│                                                                                   │
│  6. Generate authorization code:                                                 │
│     auth_code = random(32 bytes)                                                 │
│     SETEX auth_code:{code} 600 {userId, codeChallenge}                           │
│                                                                                   │
│  7. Redirect:                                                                    │
│     https://dashboard.localfix.ai/auth/callback?code={code}&state={state}        │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (4) Exchange code for tokens
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  POST /auth/token                                                                 │
│                                                                                   │
│  {                                                                                │
│    "grant_type": "authorization_code",                                           │
│    "code": "{auth_code}",                                                        │
│    "code_verifier": "{original verifier}",                                       │
│    "client_id": "dashboard-client",                                              │
│    "redirect_uri": "https://dashboard.localfix.ai/auth/callback"                 │
│  }                                                                                │
│                                                                                   │
│  Verify:                                                                         │
│  - SHA256(code_verifier) === stored code_challenge                               │
│  - auth_code not expired (< 10 min old)                                          │
│  - client_id and redirect_uri match                                              │
│                                                                                   │
│  Generate Tokens:                                                                │
│  - access_token (JWT, 15 min expiry):                                            │
│    {                                                                             │
│      sub: user.id,                                                               │
│      email: user.email,                                                          │
│      role: 'Owner',                                                              │
│      providerId: user.provider_org_id,                                           │
│      exp: now + 15min                                                            │
│    }                                                                             │
│                                                                                   │
│  - refresh_token (opaque, 30 day expiry):                                        │
│    SETEX refresh_token:{token} 2592000 {userId, scope}                           │
│                                                                                   │
│  Response:                                                                       │
│  {                                                                               │
│    "access_token": "eyJhbGc...",                                                 │
│    "token_type": "Bearer",                                                       │
│    "expires_in": 900,                                                            │
│    "refresh_token": "Ab3fG...",                                                  │
│    "scope": "profile email calendar"                                             │
│  }                                                                               │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (5) Access dashboard with JWT
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  GET /api/v1/dashboard/leads                                                     │
│  Authorization: Bearer eyJhbGc...                                                 │
│                                                                                   │
│  Middleware:                                                                     │
│  1. JWT validation:                                                              │
│     jwt.verify(token, JWT_SECRET, { alg: 'HS256', iss: 'localfix.ai' })          │
│                                                                                   │
│  2. Extract claims:                                                              │
│     req.user = { id, email, role, providerId, scope }                            │
│                                                                                   │
│  3. RBAC authorization:                                                          │
│     authorize(['Owner', 'Admin', 'Dispatcher']) ✓                                │
│                                                                                   │
│  4. Rate limit (200 req/min per user):                                           │
│     ZADD rate-limit:{userId} {timestamp} {requestId}                             │
│     ZCOUNT rate-limit:{userId} {now-60s} {now} <= 200 ✓                          │
│                                                                                   │
│  Query leads:                                                                    │
│  SELECT * FROM lead                                                              │
│  WHERE selected_provider = $1  -- req.user.providerId                            │
│    AND status = $2             -- 'New' from query params                        │
│  ORDER BY created_at DESC                                                        │
│  LIMIT 25 OFFSET 0             -- Pagination                                     │
│                                                                                   │
│  Response:                                                                       │
│  {                                                                               │
│    "leads": [...],                                                               │
│    "pagination": { page: 1, total: 42, ... }                                     │
│  }                                                                               │
└───────────────────────────────────────────────────────────────────────────────────┘
       │
       │ (6) Provider confirms lead
       ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  POST /api/v1/dashboard/appointments/:id/confirm                                 │
│  Authorization: Bearer eyJhbGc...                                                 │
│                                                                                   │
│  {                                                                               │
│    "appointmentId": "uuid",                                                      │
│    "assignedTechId": "uuid",                                                     │
│    "notes": "Customer requested morning slot"                                    │
│  }                                                                               │
│                                                                                   │
│  Transaction:                                                                    │
│  1. Update appointment:                                                          │
│     UPDATE appointment                                                           │
│     SET status = 'Confirmed', assigned_tech_id = $1                              │
│     WHERE id = $2 AND provider_id = $3  -- RBAC check                            │
│                                                                                   │
│  2. Update lead:                                                                 │
│     UPDATE lead SET status = 'Booked', confirmed_at = NOW()                      │
│     WHERE id = (SELECT lead_id FROM appointment WHERE id = $1)                   │
│                                                                                   │
│  3. Sync to Google Calendar:                                                     │
│     POST https://www.googleapis.com/calendar/v3/calendars/primary/events         │
│                                                                                   │
│  4. Send notification to consumer:                                               │
│     Email: "Your appointment with Smith Plumbing has been confirmed!"            │
│     SMS: "Confirmed: Oct 24 @ 2:00 PM with Smith Plumbing"                       │
│                                                                                   │
│  5. Audit log:                                                                   │
│     INSERT INTO audit_log (action='appointment.confirmed', ...)                  │
└───────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                                  DATA FLOW                                           │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐          ┌──────────────┐          ┌──────────────┐
│   Consumer   │          │   Provider   │          │   External   │
│   (ChatGPT)  │          │  Dashboard   │          │   Services   │
└──────┬───────┘          └──────┬───────┘          └──────┬───────┘
       │                         │                         │
       │ (A) Discovery           │                         │
       │ find_pros               │                         │
       ├────────────────────────────────────┐              │
       │                         │          │              │
       │                         │          ▼              │
       │                    ┌─────────────────────┐        │
       │                    │  Territory Service  │        │
       │                    │                     │        │
       │                    │  1. Lookup ZIP      │        │
       │                    │     cluster in      │        │
       │                    │     PostgreSQL      │        │
       │                    │                     │        │
       │                    │  2. Get active      │        │
       │                    │     provider IDs    │        │
       │                    │                     │        │
       │                    │  3. Check Redis     │        │
       │                    │     cache for       │        │
       │                    │     eligibility     │        │
       │                    └──────────┬──────────┘        │
       │                               │                   │
       │                               ▼                   │
       │                    ┌─────────────────────┐        │
       │                    │  Provider Service   │        │
       │                    │                     │        │
       │                    │  1. Fetch provider  │        │
       │                    │     details from    │        │
       │                    │     PostgreSQL      │        │
       │                    │                     │        │
       │                    │  2. Filter by       │        │
       │                    │     vetting status  │        │
       │                    │     (active only)   │        │
       │                    │                     │        │
       │                    │  3. Sort by rating  │        │
       │                    │     + fairness      │        │
       │                    │     rotation        │        │
       │                    └──────────┬──────────┘        │
       │◄───────────────────────────────┘                  │
       │ Widget HTML                   │                   │
       │                               │                   │
       │ (B) Scheduling                │                   │
       │ fetch_timeslots               │                   │
       ├────────────────────────────────────────┐          │
       │                         │              │          │
       │                         │              ▼          │
       │                    ┌─────────────────────┐        │
       │                    │   Slot Service      │        │
       │                    │                     │        │
       │                    │  1. Check Redis     │        │
       │                    │     cache (5 min)   │        │
       │                    │                     │        │
       │                    │  2. If miss:        │        │
       │                    │     ┌──────────────────────┐ │
       │                    │     │ Parallel fetch:      │ │
       │                    │     │ - Provider capacity  │ │
       │                    │     │ - Google FreeBusy ───┼─┼─► Google Calendar API
       │                    │     │ - Appointments (PG)  │ │
       │                    │     └──────────────────────┘ │
       │                    │                     │        │
       │                    │  3. Generate slots: │        │
       │                    │     - 30/60 min     │        │
       │                    │     - Apply buffers │        │
       │                    │     - Check holds   │        │
       │                    │                     │        │
       │                    │  4. Cache result    │        │
       │                    └──────────┬──────────┘        │
       │◄───────────────────────────────┘                  │
       │ Scheduler widget             │                   │
       │                               │                   │
       │ (C) Booking                   │                   │
       │ create_appointment            │                   │
       ├────────────────────────────────────────┐          │
       │                         │              │          │
       │                         │              ▼          │
       │                    ┌─────────────────────┐        │
       │                    │ Appointment Service │        │
       │                    │                     │        │
       │                    │  1. Acquire         │        │
       │                    │     soft-hold       │        │
       │                    │     (Redis NX)      │        │
       │                    │                     │        │
       │                    │  2. PostgreSQL      │        │
       │                    │     transaction:    │        │
       │                    │     - INSERT appt   │        │
       │                    │     - UPDATE lead   │        │
       │                    │     - Exclusion ✓   │        │
       │                    │                     │        │
       │                    │  3. Generate ICS    │        │
       │                    │                     │        │
       │                    │  4. Send email/SMS ─┼────────┼─► SendGrid/Twilio
       │                    │                     │        │
       │                    │  5. Start SLA       │        │
       │                    │     timer           │        │
       │                    └──────────┬──────────┘        │
       │◄───────────────────────────────┘                  │
       │ Confirmation                 │                   │
       │                               │                   │
       │                               │ (D) Provider      │
       │                               │ confirms          │
       │                               ├───────────────────┼─► Google Calendar API
       │                               │                   │    (create event)
       │                               │                   │
       │                               ├───────────────────┼─► Stripe API
       │                               │                   │    (charge lead fee)
       │                               │                   │
       │◄──────────────────────────────┤                   │
       │ Email: "Confirmed by          │                   │
       │  provider"                    │                   │
       │                               │                   │
```

---

## 4. Security Boundaries

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              SECURITY ARCHITECTURE                                   │
└─────────────────────────────────────────────────────────────────────────────────────┘

TRUST BOUNDARIES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

┌─────────────────────────────────────────────────────────────────────────────────┐
│ UNTRUSTED (Internet)                                                             │
│                                                                                  │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────┐                    │
│  │  ChatGPT     │     │  Provider    │     │  Malicious   │                    │
│  │  (OpenAI)    │     │  Browser     │     │  Actors      │                    │
│  └──────┬───────┘     └──────┬───────┘     └──────┬───────┘                    │
│         │                    │                    │                             │
└─────────┼────────────────────┼────────────────────┼─────────────────────────────┘
          │                    │                    │
          │                    │                    │
┌─────────▼────────────────────▼────────────────────▼─────────────────────────────┐
│ PERIMETER (AWS ALB + WAF)                                                        │
│                                                                                  │
│  Security Controls:                                                              │
│  ✓ TLS 1.3 termination                                                          │
│  ✓ Rate limiting (WAF): 100 req/min per IP                                      │
│  ✓ DDoS protection (AWS Shield)                                                 │
│  ✓ Geo-blocking (US only for MVP)                                               │
│  ✓ SQL injection detection (WAF rules)                                          │
│  ✓ XSS detection (WAF rules)                                                    │
│                                                                                  │
└──────────────────────────────────┬───────────────────────────────────────────────┘
                                   │
                                   │
┌──────────────────────────────────▼───────────────────────────────────────────────┐
│ DMZ (Application Layer - ECS Tasks in Public Subnets)                            │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │ MCP SERVER (Node.js)                                                     │   │
│  │                                                                           │   │
│  │ Security Controls:                                                        │   │
│  │ ✓ Input validation (Zod schemas)                                         │   │
│  │ ✓ Output sanitization (DOMPurify)                                        │   │
│  │ ✓ CSP headers (nonce-based)                                              │   │
│  │ ✓ Rate limiting (Redis): 60-100 req/min per endpoint                     │   │
│  │ ✓ Request ID tracking (distributed tracing)                              │   │
│  │ ✓ No PII in logs (masked)                                                │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │ DASHBOARD API (Node.js)                                                  │   │
│  │                                                                           │   │
│  │ Security Controls:                                                        │   │
│  │ ✓ OAuth 2.1 + PKCE authentication                                        │   │
│  │ ✓ JWT signature verification (HS256)                                     │   │
│  │ ✓ Role-based access control (RBAC)                                       │   │
│  │ ✓ CSRF protection (state parameter)                                      │   │
│  │ ✓ Session invalidation on logout                                         │   │
│  │ ✓ Password hashing (bcrypt, 12 rounds)                                   │   │
│  │ ✓ 2FA (TOTP) for Owner/Admin roles                                       │   │
│  │ ✓ Account lockout (5 failed attempts = 15 min lock)                      │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                  │
└──────────────────────────────────┬───────────────────────────────────────────────┘
                                   │
                                   │ (VPC Security Groups)
                                   │
┌──────────────────────────────────▼───────────────────────────────────────────────┐
│ PRIVATE NETWORK (Data Layer - Private Subnets, No Internet Access)               │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │ PostgreSQL RDS (Multi-AZ)                                                │   │
│  │                                                                           │   │
│  │ Security Controls:                                                        │   │
│  │ ✓ Encryption at rest (AES-256)                                           │   │
│  │ ✓ Encryption in transit (TLS 1.2+)                                       │   │
│  │ ✓ Network isolation (private subnet, no public IP)                       │   │
│  │ ✓ Least-privilege IAM roles (apps can only read/write)                   │   │
│  │ ✓ Automated backups (daily, 30-day retention)                            │   │
│  │ ✓ Connection pooling (max 100 connections)                               │   │
│  │ ✓ Row-level security (providers can only see own data)                   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │ Redis ElastiCache (Replication Group)                                    │   │
│  │                                                                           │   │
│  │ Security Controls:                                                        │   │
│  │ ✓ Encryption in transit (TLS)                                            │   │
│  │ ✓ Auth token required                                                    │   │
│  │ ✓ Network isolation (private subnet)                                     │   │
│  │ ✓ Automatic failover (primary + replica)                                 │   │
│  │ ✓ TTL-based expiration (no stale data)                                   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                  │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │ AWS S3 (Document Storage)                                                │   │
│  │                                                                           │   │
│  │ Security Controls:                                                        │   │
│  │ ✓ Server-side encryption (SSE-KMS)                                       │   │
│  │ ✓ Bucket policies (least-privilege)                                      │   │
│  │ ✓ Block public access (enabled)                                          │   │
│  │ ✓ Versioning (enabled)                                                   │   │
│  │ ✓ Lifecycle policies (auto-delete after 90 days)                         │   │
│  │ ✓ Pre-signed URLs (15-min expiry for uploads)                            │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                  │
└──────────────────────────────────────────────────────────────────────────────────┘

SECURITY MONITORING:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

┌─────────────────────────────────────────────────────────────────────────────────┐
│  CloudWatch + X-Ray + GuardDuty                                                  │
│                                                                                  │
│  Monitoring:                                                                     │
│  • API latency (P50, P95, P99)                                                  │
│  • Error rates (by endpoint, by status code)                                    │
│  • Authentication failures (by IP, by user)                                     │
│  • Rate limit violations                                                        │
│  • Database connection pool exhaustion                                          │
│  • Cache hit rates                                                              │
│                                                                                  │
│  Alerts:                                                                         │
│  • >5 failed logins in 5 min → Investigate potential brute force               │
│  • >10% rate limit hit rate → Adjust limits or investigate abuse               │
│  • >500ms P95 latency → Performance degradation                                │
│  • Unusual AWS API calls → GuardDuty security finding                          │
│                                                                                  │
│  Audit Logging:                                                                  │
│  • All authentication events (login, logout, token refresh)                     │
│  • All write operations (lead create, appointment book)                         │
│  • All PII access (lead view, appointment view)                                 │
│  • All admin actions (provider suspension, territory changes)                   │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. External API Integration Patterns

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                         EXTERNAL API INTEGRATIONS                                    │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────────┐
│ GOOGLE APIS                                                                       │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Google Places API (Provider Vetting)                                     │    │
│  │                                                                           │    │
│  │ Frequency: Nightly sync job                                              │    │
│  │                                                                           │    │
│  │ Request:                                                                 │    │
│  │   GET https://maps.googleapis.com/maps/api/place/details/json            │    │
│  │   ?place_id={placeId}                                                    │    │
│  │   &fields=rating,user_ratings_total,reviews                              │    │
│  │   &key={API_KEY}                                                         │    │
│  │                                                                           │    │
│  │ Response Caching:                                                        │    │
│  │   Redis: provider:google:{placeId} TTL=24h                               │    │
│  │   PostgreSQL: provider_org.google_data (JSONB)                           │    │
│  │                                                                           │    │
│  │ Error Handling:                                                          │    │
│  │   - Quota exceeded → Use cached data, alert ops team                     │    │
│  │   - API timeout → Retry with exponential backoff (3 attempts)            │    │
│  │   - Invalid place_id → Mark provider for manual review                   │    │
│  │                                                                           │    │
│  │ Security:                                                                │    │
│  │   - API key rotation (90 days)                                           │    │
│  │   - IP restrictions (AWS NAT Gateway IPs only)                           │    │
│  │   - Quota monitoring (alert at 80% daily quota)                          │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Google Calendar FreeBusy API (Slot Availability)                         │    │
│  │                                                                           │    │
│  │ Frequency: On-demand (per fetch_timeslots call)                          │    │
│  │                                                                           │    │
│  │ Request:                                                                 │    │
│  │   POST https://www.googleapis.com/calendar/v3/freeBusy                   │    │
│  │   {                                                                      │    │
│  │     "timeMin": "2025-10-22T00:00:00Z",                                   │    │
│  │     "timeMax": "2025-10-29T23:59:59Z",                                   │    │
│  │     "items": [{ "id": "{calendarId}" }]                                  │    │
│  │   }                                                                      │    │
│  │                                                                           │    │
│  │ Response Caching:                                                        │    │
│  │   Redis: freebusy:{providerId}:{date} TTL=5min                           │    │
│  │                                                                           │    │
│  │ Authentication:                                                          │    │
│  │   - OAuth 2.0 refresh token (per provider)                               │    │
│  │   - Automatic refresh on 401 response                                    │    │
│  │                                                                           │    │
│  │ Error Handling:                                                          │    │
│  │   - Token expired → Refresh and retry                                    │    │
│  │   - Calendar deleted → Disable provider, notify owner                    │    │
│  │   - Timeout → Return empty slots, log error                              │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────────┐
│ STRIPE API (Billing)                                                              │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Metered Billing (Per-Lead Charge)                                        │    │
│  │                                                                           │    │
│  │ Trigger: On appointment confirmation                                     │    │
│  │                                                                           │    │
│  │ Request:                                                                 │    │
│  │   POST https://api.stripe.com/v1/subscription_items/{id}/usage_records   │    │
│  │   {                                                                      │    │
│  │     "quantity": 1,                                                       │    │
│  │     "timestamp": 1697817600,                                             │    │
│  │     "action": "increment"                                                │    │
│  │   }                                                                      │    │
│  │                                                                           │    │
│  │ Idempotency:                                                             │    │
│  │   Header: Idempotency-Key: {appointmentId}                               │    │
│  │                                                                           │    │
│  │ Webhook Handling:                                                        │    │
│  │   POST /webhooks/stripe                                                  │    │
│  │   Events:                                                                │    │
│  │   - invoice.payment_succeeded → Mark lead as paid                        │    │
│  │   - invoice.payment_failed → Suspend provider, notify billing team       │    │
│  │   - customer.subscription.deleted → Deactivate provider                  │    │
│  │                                                                           │    │
│  │ Security:                                                                │    │
│  │   - Verify webhook signature (Stripe-Signature header)                   │    │
│  │   - Use restricted API keys (least-privilege)                            │    │
│  │   - PCI scope minimization (Stripe Elements for card input)              │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────────────────┐
│ SENDGRID + TWILIO (Notifications)                                                │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ SendGrid (Email)                                                         │    │
│  │                                                                           │    │
│  │ Templates:                                                               │    │
│  │   - appointment_confirmation (to consumer)                               │    │
│  │   - appointment_reminder_24h                                             │    │
│  │   - appointment_reminder_1h                                              │    │
│  │   - provider_lead_notification (to provider)                             │    │
│  │   - password_reset                                                       │    │
│  │                                                                           │    │
│  │ Request:                                                                 │    │
│  │   POST https://api.sendgrid.com/v3/mail/send                             │    │
│  │   {                                                                      │    │
│  │     "personalizations": [{                                               │    │
│  │       "to": [{ "email": "user@example.com" }],                           │    │
│  │       "dynamic_template_data": {                                         │    │
│  │         "appointmentDate": "Oct 24, 2025",                               │    │
│  │         "providerName": "Smith Plumbing"                                 │    │
│  │       }                                                                  │    │
│  │     }],                                                                  │    │
│  │     "template_id": "d-1234..."                                           │    │
│  │   }                                                                      │    │
│  │                                                                           │    │
│  │ Retry Strategy:                                                          │    │
│  │   - Max 3 attempts with exponential backoff                              │    │
│  │   - Queue failed emails for manual review                                │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│                                                                                   │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │ Twilio (SMS)                                                             │    │
│  │                                                                           │    │
│  │ Request:                                                                 │    │
│  │   POST https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json    │    │
│  │   {                                                                      │    │
│  │     "To": "+18015551234",                                                │    │
│  │     "From": "+18015559876",                                              │    │
│  │     "Body": "Reminder: Appt with Smith Plumbing tomorrow at 2:00 PM"     │    │
│  │   }                                                                      │    │
│  │                                                                           │    │
│  │ Rate Limiting:                                                           │    │
│  │   - Max 10 SMS per consumer per day (spam protection)                    │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────────────────────────────────────────────────────┘
```

---

## 6. Deployment Architecture (AWS)

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                          AWS INFRASTRUCTURE DIAGRAM                                  │
└─────────────────────────────────────────────────────────────────────────────────────┘

                                  ┌──────────────┐
                                  │  Route 53    │
                                  │  (DNS)       │
                                  └──────┬───────┘
                                         │
                                         ▼
                          ┌──────────────────────────────┐
                          │  CloudFront (CDN)            │
                          │  - Static widget assets      │
                          │  - Edge caching              │
                          └──────────┬───────────────────┘
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────────────────┐
│  VPC (10.0.0.0/16)                                                                  │
│                                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────┐  │
│  │  PUBLIC SUBNETS (10.0.1.0/24, 10.0.2.0/24)                                   │  │
│  │                                                                               │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐       │  │
│  │  │  Application Load Balancer (ALB)                                  │       │  │
│  │  │  - TLS termination                                                │       │  │
│  │  │  - Health checks                                                  │       │  │
│  │  │  - Target groups: MCP Server, Dashboard API                       │       │  │
│  │  └─────────────────────────┬────────────────────────────────────────┘       │  │
│  │                            │                                                 │  │
│  │                            ▼                                                 │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐       │  │
│  │  │  ECS Fargate Tasks (Auto-scaling 2-10 instances)                 │       │  │
│  │  │                                                                   │       │  │
│  │  │  ┌────────────────────┐      ┌────────────────────┐             │       │  │
│  │  │  │  MCP Server        │      │  Dashboard API     │             │       │  │
│  │  │  │  (Node.js)         │      │  (Node.js)         │             │       │  │
│  │  │  │  Port 3000         │      │  Port 3001         │             │       │  │
│  │  │  │  CPU: 0.5 vCPU     │      │  CPU: 0.5 vCPU     │             │       │  │
│  │  │  │  RAM: 1 GB         │      │  RAM: 1 GB         │             │       │  │
│  │  │  └────────────────────┘      └────────────────────┘             │       │  │
│  │  │                                                                   │       │  │
│  │  │  Auto-scaling triggers:                                          │       │  │
│  │  │  - CPU > 70% → Scale up                                          │       │  │
│  │  │  - Memory > 80% → Scale up                                       │       │  │
│  │  │  - Request count > 1000/min → Scale up                           │       │  │
│  │  └──────────────────────────────────────────────────────────────────┘       │  │
│  │                                                                               │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐       │  │
│  │  │  NAT Gateway (for outbound internet access)                      │       │  │
│  │  └──────────────────────────────────────────────────────────────────┘       │  │
│  └─────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────┐  │
│  │  PRIVATE SUBNETS (10.0.10.0/24, 10.0.11.0/24) - No Internet Access          │  │
│  │                                                                               │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐       │  │
│  │  │  RDS PostgreSQL (Multi-AZ)                                        │       │  │
│  │  │  - Primary: us-west-2a                                            │       │  │
│  │  │  - Standby: us-west-2b                                            │       │  │
│  │  │  - Instance: db.t3.medium (2 vCPU, 4 GB RAM)                      │       │  │
│  │  │  - Storage: 100 GB SSD (auto-scaling to 500 GB)                   │       │  │
│  │  │  - Backups: Daily, 30-day retention                               │       │  │
│  │  └──────────────────────────────────────────────────────────────────┘       │  │
│  │                                                                               │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐       │  │
│  │  │  ElastiCache Redis (Replication Group)                            │       │  │
│  │  │  - Primary: us-west-2a                                            │       │  │
│  │  │  - Replica: us-west-2b                                            │       │  │
│  │  │  - Node type: cache.t3.small (2 vCPU, 1.5 GB RAM)                 │       │  │
│  │  │  - Automatic failover enabled                                     │       │  │
│  │  └──────────────────────────────────────────────────────────────────┘       │  │
│  └─────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────┐  │
│  │  S3 Buckets (Region-replicated)                                              │  │
│  │  - localfix-documents-prod (licenses, insurance)                             │  │
│  │  - localfix-assets-prod (logos, images)                                      │  │
│  └─────────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────────────┐
│  MONITORING & LOGGING                                                               │
│                                                                                     │
│  ┌────────────────────┐   ┌────────────────────┐   ┌────────────────────┐         │
│  │  CloudWatch Logs   │   │  X-Ray Tracing     │   │  GuardDuty         │         │
│  │  - Application     │   │  - Request flows   │   │  - Threat detection│         │
│  │  - Database        │   │  - Latency heat    │   │  - Anomaly alerts  │         │
│  │  - Access logs     │   │    maps            │   │                    │         │
│  └────────────────────┘   └────────────────────┘   └────────────────────┘         │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Summary

This architecture provides:

1. **High Availability**: Multi-AZ database, Redis replication, auto-scaling ECS tasks
2. **Performance**: Redis caching, CDN for static assets, optimized database indexes
3. **Security**: Defense-in-depth with WAF, CSP, OAuth 2.1, encryption at rest/transit
4. **Scalability**: Horizontal scaling for compute (ECS), vertical scaling for data (RDS)
5. **Observability**: Comprehensive logging, metrics, tracing, and alerting
6. **Cost Efficiency**: Auto-scaling based on demand, reserved instances for baseline
7. **Disaster Recovery**: Automated backups, Multi-AZ deployments, S3 versioning

**Key Metrics:**
- Latency: < 200ms (find_pros), < 500ms (fetch_timeslots)
- Availability: 99.9% uptime
- Scalability: 1000+ concurrent users
- Cost: ~$500-800/month at MVP scale (2-10 ECS tasks, db.t3.medium, cache.t3.small)
