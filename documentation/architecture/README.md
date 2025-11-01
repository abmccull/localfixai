# LocalFix.ai Architecture Documentation

Welcome to the LocalFix.ai architecture documentation. This directory contains comprehensive technical documentation for the system architecture, design decisions, and integration patterns.

## Quick Navigation

### For New Team Members
Start here to understand the system:
1. [System Architecture Diagram](./system-architecture-diagram.md) - Visual overview of all components
2. [ADR Index](../adr/README.md) - Key architectural decisions and rationale
3. [Tech Stack Document](../tech_stack_document.md) - Technology choices overview

### For Developers
Implementation guides and technical details:
1. [Backend Structure Document](../backend_structure_document.md) - Backend architecture and API design
2. [Frontend Guidelines](../frontend_guidelines_document.md) - Frontend development standards
3. [Security Guidelines](../security_guideline_document.md) - Security best practices

### For Architects and Technical Leads
Strategic documentation:
1. [Architecture Decision Records (ADRs)](../adr/) - Detailed decision documentation
2. [System Architecture Diagram](./system-architecture-diagram.md) - Component interactions and data flow
3. [Implementation Plan](../implementationplan.md) - Phased rollout strategy

## Architecture Overview

LocalFix.ai is a ChatGPT-integrated service marketplace connecting consumers with vetted local service providers (plumbing, electrical, HVAC, roofing, flooring). The system consists of three primary components:

### 1. Consumer Interface (ChatGPT Integration)
- **Technology:** ChatGPT widgets with MCP (Model Context Protocol) server
- **Flow:** Discovery → Scheduling → Booking within chat interface
- **Key Features:**
  - Provider recommendations with ratings and reviews
  - Real-time slot availability
  - Inline booking with soft-hold management
  - Backup provider workflow if primary fails SLA

### 2. Provider Dashboard
- **Technology:** Next.js (React + TypeScript) with OAuth 2.1 authentication
- **Users:** Owners, Admins, Dispatchers, Technicians (RBAC)
- **Key Features:**
  - Lead pipeline management
  - Schedule and calendar integration (Google Calendar)
  - Analytics and performance metrics
  - Billing and invoicing (Stripe integration)
  - Compliance tracking (licenses, insurance)

### 3. Backend Services
- **Technology:** Node.js/Express with TypeScript
- **Data Layer:** PostgreSQL (relational data) + Redis (caching, soft-holds)
- **External APIs:** OpenAI, Google (Places, Calendar), Stripe, SendGrid, Twilio
- **Key Features:**
  - MCP server with 4 tools (find_pros, fetch_timeslots, capture_lead, create_appointment)
  - Multi-tier caching for sub-500ms performance
  - Comprehensive rate limiting and security controls
  - Full audit trail for compliance

## Architecture Decision Records (ADRs)

Key technical decisions documented with rationale:

| ADR | Decision | Impact |
|-----|----------|--------|
| [ADR-001](../adr/ADR-001-backend-framework-selection.md) | Node.js/Express with TypeScript | Unified stack, excellent I/O performance, rich ecosystem |
| [ADR-002](../adr/ADR-002-database-schema-design.md) | PostgreSQL with strategic JSONB | Sub-200ms queries, flexible schema, ACID compliance |
| [ADR-003](../adr/ADR-003-mcp-server-implementation.md) | Custom Express-based MCP server | Full control, type safety, easy extensibility |
| [ADR-004](../adr/ADR-004-redis-caching-strategy.md) | Multi-tier Redis caching | Sub-500ms slot rendering, zero double-bookings |
| [ADR-005](../adr/ADR-005-widget-sandboxing-csp.md) | Strict CSP with nonce-based scripts | Zero XSS risk, ChatGPT compatible |
| [ADR-006](../adr/ADR-006-api-design-rate-limiting.md) | RESTful API with tiered rate limiting | Abuse prevention, cost control |
| [ADR-007](../adr/ADR-007-authentication-oauth-pkce.md) | OAuth 2.1 with PKCE + JWT | Industry standard, stateless API |

## System Components

### Data Flow
```
Consumer (ChatGPT)
    ↓
MCP Server (find_pros, fetch_timeslots, capture_lead, create_appointment)
    ↓
Business Logic Layer (matching, scheduling, SLA management)
    ↓
Data Layer (PostgreSQL + Redis)
    ↓
External APIs (Google, Stripe, SendGrid, Twilio)
```

### Technology Stack Summary

**Frontend:**
- React 18 with TypeScript
- Next.js for dashboard
- CSS-in-JS (Emotion) with design tokens
- React Query for state management

**Backend:**
- Node.js 20 with Express
- TypeScript for type safety
- Prisma ORM for database access
- ioredis for caching

**Data:**
- PostgreSQL 15 (AWS RDS Multi-AZ)
- Redis 7 (AWS ElastiCache with replication)
- AWS S3 for document storage

**Infrastructure:**
- AWS ECS Fargate for containerized services
- Application Load Balancer with WAF
- CloudWatch for monitoring
- X-Ray for distributed tracing

**External Services:**
- OpenAI API (GPT-4 for chat)
- Google Places API (ratings, reviews)
- Google Calendar API (availability)
- Stripe API (billing)
- SendGrid (email)
- Twilio (SMS)

## Performance Requirements

| Metric | Target | Implementation |
|--------|--------|----------------|
| Slot render latency | < 500ms (P95) | Redis caching (5-min TTL), parallel API calls |
| API response time | < 200ms (P95) | Database indexing, Redis eligibility cache |
| Discovery precision | ≥ 90% | Territory-based matching, vetting filters |
| Discovery recall | ≥ 70% | ZIP cluster expansion, fairness rotation |
| Booking success rate | ≥ 85% | Soft-hold system (30 min), SLA monitoring |
| System uptime | 99.9% | Multi-AZ deployment, auto-scaling, health checks |

## Security Architecture

**Defense in Depth:**
1. **Perimeter:** AWS WAF, DDoS protection, geo-blocking
2. **Transport:** TLS 1.3, certificate pinning
3. **Application:** Input validation (Zod), output sanitization (DOMPurify), CSP
4. **Authentication:** OAuth 2.1 with PKCE, JWT (15-min expiry), 2FA (TOTP)
5. **Authorization:** Role-based access control (RBAC), least-privilege
6. **Data:** Encryption at rest (AES-256), encryption in transit (TLS 1.2+)
7. **Audit:** Comprehensive logging, PII access tracking

**Key Security Controls:**
- Rate limiting (tiered by operation type)
- Idempotency keys (prevent double-booking)
- Soft-hold atomic operations (Redis NX)
- Database exclusion constraints (prevent conflicts)
- CSP with nonce-based script whitelisting
- Account lockout (5 failed attempts = 15 min)
- Password complexity requirements (12+ chars, mixed case, numbers, symbols)
- TOTP 2FA for Owner/Admin roles

## Scalability Design

**Horizontal Scaling:**
- ECS Fargate auto-scaling (2-10 instances based on CPU/memory/requests)
- Stateless application servers (JWT-based auth, no session storage)
- Redis connection pooling
- PostgreSQL read replicas (future enhancement)

**Vertical Scaling:**
- Database instance upgrades (db.t3.medium → db.r5.large)
- Redis node type upgrades (cache.t3.small → cache.r5.large)

**Performance Optimizations:**
- Multi-tier caching strategy (6 cache tiers with different TTLs)
- Database indexing (GIN, BTREE, partial indexes)
- Connection pooling (PostgreSQL: 100 connections, Redis: unlimited)
- CDN for static assets (CloudFront)
- Lazy loading and code splitting (frontend)

## Observability

**Metrics:**
- API latency (P50, P95, P99 by endpoint)
- Error rates (by status code, endpoint)
- Cache hit rates (by tier)
- External API call rates and latencies
- Database query performance
- Rate limit violation counts

**Logging:**
- Structured JSON logs (CloudWatch)
- Correlation IDs for distributed tracing (X-Ray)
- PII masking in logs
- Audit logs for compliance

**Alerting:**
- High error rate (> 5% for 5 min)
- High latency (P95 > 500ms for 5 min)
- Low cache hit rate (< 80%)
- Failed authentication (> 5 per IP in 5 min)
- External API failures
- Database connection pool exhaustion

## Cost Estimation (MVP Scale)

**Monthly AWS Costs (~$500-800):**
- ECS Fargate (2-4 tasks): $50-100
- RDS PostgreSQL (db.t3.medium): $100-150
- ElastiCache Redis (cache.t3.small): $40-60
- S3 + CloudFront: $20-40
- ALB + data transfer: $50-100
- CloudWatch + X-Ray: $30-50
- NAT Gateway: $50-80
- Backup storage: $20-40

**External API Costs (~$200-400):**
- OpenAI API (GPT-4): $100-200
- Google Places API: $50-100
- Google Calendar API: Free (within quota)
- Stripe: 2.9% + $0.30 per transaction
- SendGrid: $15-30 (40k emails/month)
- Twilio SMS: $50-100 (1000 messages)

**Total Estimated Cost: $700-1200/month at MVP scale**

## Disaster Recovery

**Backup Strategy:**
- PostgreSQL: Daily automated backups (30-day retention)
- Point-in-time recovery (PITR) enabled
- S3 versioning enabled (90-day lifecycle)
- Redis: Daily snapshots (5-day retention)

**High Availability:**
- Multi-AZ database (automatic failover < 2 min)
- Redis replication group (automatic failover < 30 sec)
- ECS tasks across multiple availability zones
- Health checks and automatic task replacement

**Recovery Time Objectives (RTO):**
- Database failure: < 2 minutes (automatic Multi-AZ failover)
- Cache failure: < 30 seconds (automatic replica promotion)
- Application failure: < 1 minute (ECS health check + restart)
- Regional failure: < 4 hours (manual recovery from backups)

**Recovery Point Objectives (RPO):**
- Database: < 5 minutes (continuous backup)
- Documents (S3): 0 (versioned, replicated)
- Cache: Acceptable data loss (ephemeral by design)

## Future Architecture Enhancements

**Phase 2 (Months 4-6):**
- GraphQL API for flexible client queries
- WebSocket support for real-time dashboard updates
- PostgreSQL read replicas for read-heavy workload
- Elasticsearch for full-text search (leads, providers)

**Phase 3 (Months 7-12):**
- Multi-region deployment (disaster recovery)
- Machine learning for provider matching optimization
- Predictive analytics for slot availability
- Video consultation support (WebRTC)

## Getting Started

**For Developers:**
1. Read [Tech Stack Document](../tech_stack_document.md)
2. Review [Backend Structure](../backend_structure_document.md)
3. Study [Security Guidelines](../security_guideline_document.md)
4. Check [Implementation Plan](../implementationplan.md)

**For Architects:**
1. Review [System Architecture Diagram](./system-architecture-diagram.md)
2. Read all [ADRs](../adr/)
3. Understand [Data Flow](./system-architecture-diagram.md#3-data-flow-diagram)
4. Review [Security Boundaries](./system-architecture-diagram.md#4-security-boundaries)

## Contributing

When proposing architectural changes:

1. **Document the decision**: Create a new ADR following the established format
2. **Show alternatives**: Document all options considered with pros/cons
3. **Measure impact**: Include performance, cost, and security implications
4. **Update diagrams**: Ensure architecture diagrams reflect changes
5. **Get review**: Architecture changes require review by tech lead + senior engineers

## Contacts

- **Architecture Questions:** System Architecture Team
- **Security Questions:** Security Team
- **Infrastructure Questions:** DevOps Team
- **General Questions:** Check existing documentation first, then open a discussion

---

**Last Updated:** 2025-10-22
**Version:** 1.0.0
**Status:** Production-Ready for MVP Launch
