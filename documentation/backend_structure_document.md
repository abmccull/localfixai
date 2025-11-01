# Backend Structure Document

## 1. Backend Architecture

Overall, the backend is designed as a modular, service-oriented API server that handles chat requests, provider lookups, lead captures, and appointment bookings. It follows a clean separation of concerns:

- **API Layer (Controllers/Routers):** Receives HTTP requests, authenticates them, and forwards validated input to service methods.
- **Service Layer (Business Logic):** Implements chat orchestration (calling OpenAI tools), provider matching, backup workflows, and billing logic.
- **Data Access Layer (Repositories/DAOs):** Encapsulates database queries for PostgreSQL and caching calls to Redis.
- **Third-Party Integrations:** Wrappers for OpenAI API, Google Places & Calendar, Stripe, and AWS S3.

Key design patterns and frameworks:

- **Express.js with TypeScript** for clear typing, dependency injection, and request validation.
- **Repository Pattern** to keep SQL queries isolated from business logic.
- **Factory/Strategy Pattern** for matching and ranking algorithms (plug in alternate scoring methods in the future).

How it supports project goals:

- **Scalability:** Containerized via Docker, deployable on AWS ECS/EKS with auto-scaling groups.
- **Maintainability:** Layered structure and TypeScript interfaces make it easy to add new features or swap tools.
- **Performance:** Redis caching for frequent lookups (e.g., provider eligibility), connection pooling for PostgreSQL, and asynchronous I/O for external API calls.

## 2. Database Management

We use two primary data stores:

- **PostgreSQL** (relational):
  • Stores core entities (providers, territories, leads, appointments, users).  
  • Enforces data integrity with constraints, foreign keys, and indexes.  
- **Redis** (in-memory cache):
  • Caches provider eligibility results and time-slot queries.  
  • Stores short-lived session data or rate-limit counters.

Data practices:

- **Connection Pooling:** Managed via a library like `pg-pool` in Node or `asyncpg` in Python.  
- **Migrations:** Handled by a tool such as TypeORM’s migrations or Flyway, tracked in version control.  
- **Backups:** Automated nightly RDS snapshots; point-in-time recovery enabled.

## 3. Database Schema

We’re using PostgreSQL. Below is a high-level, human-readable breakdown followed by SQL DDL.

Entities and relationships:

• **ProviderOrg** holds business and Google metadata.  
• **Territory** groups ZIP clusters per trade category.  
• **Lead** captures consumer interest and chosen provider.  
• **Appointment** ties a lead to a scheduled time slot.  
• **User** for provider dashboard access (role-based).

SQL schema (PostgreSQL dialect):

```sql
-- Provider organization
CREATE TABLE provider_org (
  id                UUID PRIMARY KEY,
  name              TEXT NOT NULL,
  categories        TEXT[] NOT NULL,
  service_areas     TEXT[] NOT NULL,
  licenses          JSONB,               -- array of {type, number, expiry}
  insurance         JSONB,               -- array of {provider, policyNumber, expiry}
  google_data       JSONB,               -- {placeId, rating, reviewCount, lastSync}
  availability      JSONB,               -- {integration, resourceId, timeZone}
  capacity          JSONB,               -- {slotLengthMins, maxDailyEstimates, buffers}
  billing           JSONB,               -- {stripeCustomerId, plan, leadFee}
  notify_settings   JSONB,               -- {email, sms, webhookUrl}
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Territory
CREATE TABLE territory (
  id                UUID PRIMARY KEY,
  name              TEXT NOT NULL,
  zips              TEXT[] NOT NULL,
  category          TEXT NOT NULL,
  max_providers     INT NOT NULL,
  active_provider_ids UUID[] DEFAULT '{}',
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Lead
CREATE TABLE lead (
  id                UUID PRIMARY KEY,
  user_name         TEXT,
  user_email        TEXT,
  user_phone        TEXT,
  category          TEXT NOT NULL,
  zip               TEXT NOT NULL,
  project_summary   TEXT,
  selected_provider UUID REFERENCES provider_org(id),
  consent_at        TIMESTAMPTZ,
  status            TEXT CHECK (status IN ('HeldA','OfferB','HeldB','Booked','Completed','Lost')),
  territory_id      UUID REFERENCES territory(id),
  dispute_status    TEXT,
  invoice_line_id   TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Appointment
CREATE TABLE appointment (
  id                UUID PRIMARY KEY,
  lead_id           UUID REFERENCES lead(id),
  provider_id       UUID REFERENCES provider_org(id),
  start_time        TIMESTAMPTZ NOT NULL,
  end_time          TIMESTAMPTZ NOT NULL,
  visit_type        TEXT CHECK (visit_type IN ('OnSite','Virtual')),
  address           TEXT,
  ics_url           TEXT,
  status            TEXT CHECK (status IN ('Pending','Confirmed','Cancelled','Completed')),
  source_selection  TEXT CHECK (source_selection IN ('primary','backup')),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Dashboard users (role-based)
CREATE TABLE app_user (
  id                UUID PRIMARY KEY,
  provider_org_id   UUID REFERENCES provider_org(id),
  email             TEXT UNIQUE NOT NULL,
  password_hash     TEXT NOT NULL,
  role              TEXT CHECK (role IN ('Owner','Admin','Dispatcher','Tech')),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);
```  

Indexes would be added on foreign keys, JSONB fields (GIN), and status columns for performance.

## 4. API Design and Endpoints

We follow a **RESTful** approach, with JSON payloads over HTTPS. All endpoints require a valid JWT (except public OAuth callbacks).

Key endpoints:

- **Authentication & OAuth**
  • POST /auth/login → initiates OAuth PKCE flow  
  • GET /auth/callback → exchanges code for JWT  

- **Provider Discovery Tools**
  • GET /tools/find_pros?category=&zip= → returns two vetted providers  
  • GET /tools/fetch_timeslots?providerId=&startDate=&days=&visitType=&zip= → returns available slots

- **Lead & Appointment**
  • POST /leads/capture  → captures user info and lead, returns leadId & status  
  • POST /appointments/create  → books an appointment, returns appointmentId & icsUrl  
  • PUT /appointments/:id/reschedule  → updates start/end times  

- **Dashboard (Providers)**
  • GET /dashboard/leads  → list leads for provider  
  • GET /dashboard/appointments  → provider’s schedule  
  • GET /dashboard/analytics  → booking & conversion metrics  
  • POST /dashboard/billing → manage Stripe billing settings  

Each route uses middleware for:

- **Authentication:** Validate JWT, extract user context.  
- **Authorization:** Check user role vs. resource.  
- **Input Validation:** Using Joi or class-validators.  

## 5. Hosting Solutions

We host entirely on AWS to leverage managed services:

• **Compute:** AWS ECS on Fargate (containerized Node.js service) with auto-scaling.  
• **Database:** Amazon RDS for PostgreSQL with Multi-AZ for high availability.  
• **Cache:** Amazon ElastiCache for Redis.  
• **Storage:** AWS S3 for document uploads (licenses, insurance).  
• **DNS & CDN:** Route 53 for domain, CloudFront for static assets (widget HTML/CSS).  
• **Certificates:** AWS Certificate Manager for TLS termination.

Benefits:

- **Reliability:** Multi-AZ and auto-healing.  
- **Scalability:** Pod autoscaling on load, serverless for bursty traffic.  
- **Cost-effectiveness:** Pay-as-you-go for each service.

## 6. Infrastructure Components

- **Load Balancer:** Application Load Balancer (ALB) distributes traffic across ECS tasks.  
- **API Gateway (optional):** Can front the Express application for throttling and caching.  
- **Redis Cache:** Speeds up frequent reads (e.g., provider eligibility, time-slot data).  
- **Content Delivery Network:** CloudFront accelerates downloads of widget HTML/CSS and JS.  
- **Job Scheduler:** AWS EventBridge (formerly CloudWatch Events) triggers nightly sync jobs (e.g., Google Places refresh, vetting jobs).
- **Secrets Management:** AWS Secrets Manager for DB credentials, OAuth secrets, and API keys.  

These components ensure fast responses, fault tolerance, and efficient use of resources.

## 7. Security Measures

- **Authentication & Authorization:** OAuth 2.1 with PKCE for dashboard; JWTs for API calls.  
- **CSP Sandbox:** Widget HTML served with strict Content Security Policy headers to prevent XSS.  
- **Transport Security:** TLS everywhere (HTTPS enforced by ALB).  
- **Data Encryption:**
  • At rest: RDS & S3 encryption (AES-256).  
  • In transit: TLS.  
- **Role-Based Access Control (RBAC):** Enforced in middleware for dashboard users.  
- **Audit Logs:** Every action (lead capture, booking, reschedule) is logged with user and timestamp.  
- **PII Retention Policy:** PII stored only for required period; purge jobs remove stale data per policy.  

## 8. Monitoring and Maintenance

- **Monitoring:**
  • AWS CloudWatch metrics (CPU, memory, DB connections).  
  • Application logs shipped to CloudWatch Logs or a logging service (e.g., Datadog).  
  • Custom metrics: API latency, error rates, tool call durations.  
- **Alerting:** CloudWatch Alarms for high error rates, latency spikes, low cache hit ratio.  
- **Tracing:** Distributed tracing (AWS X-Ray or OpenTelemetry) for slow requests.  
- **Maintenance:**
  • Automated backups of RDS with retention policy.  
  • Regular dependency updates and vulnerability scans.  
  • Database vacuuming and index maintenance via scheduled jobs.  
  • Migrations managed via versioned scripts; rollbacks tested in staging.

## 9. Conclusion and Overall Backend Summary

LocalFix.ai’s backend is a robust, scalable, and secure service built on proven AWS managed components. It uses a layered Express.js/TypeScript architecture to orchestrate chat flows, provider matching, and bookings, backed by PostgreSQL for reliable data storage and Redis for high-speed caching. Third-party integrations (OpenAI GPT-4, Google APIs, Stripe) are isolated behind well-defined wrappers. Comprehensive security (OAuth 2.1/PKCE, JWT, CSP) and monitoring (CloudWatch, X-Ray) ensure data protection and operational visibility. 

This setup meets our MVP goals of fast slot rendering, high discovery precision, and reliable booking workflows, while remaining maintainable and ready to scale for future enhancements.