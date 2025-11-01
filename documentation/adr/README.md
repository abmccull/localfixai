# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for LocalFix.ai, documenting key architectural choices and their rationale.

## Overview

Architecture Decision Records (ADRs) are documents that capture important architectural decisions made along with their context and consequences. They serve as a historical record of why certain technical choices were made and help future team members understand the reasoning behind the current architecture.

## Index of ADRs

### Core Infrastructure

- **[ADR-001: Backend Framework Selection](./ADR-001-backend-framework-selection.md)**
  - **Decision:** Node.js with Express and TypeScript
  - **Status:** Accepted
  - **Summary:** Chose Node.js/Express over Python/FastAPI and Go for the MCP server and API backend due to excellent async I/O performance, rich ecosystem for integrations, and alignment with frontend TypeScript stack.
  - **Key Benefits:** Sub-500ms latency, type safety, unified stack, lightweight containers

### Data Layer

- **[ADR-002: Database Schema Design](./ADR-002-database-schema-design.md)**
  - **Decision:** Normalized PostgreSQL schema with strategic JSONB for semi-structured data
  - **Status:** Accepted
  - **Summary:** Hybrid approach combining normalized relational design with JSONB columns for flexible metadata (licenses, insurance, capacity settings). Comprehensive indexing strategy for sub-200ms query performance.
  - **Key Benefits:** Sub-200ms queries, ACID compliance, flexible schema evolution, audit trails

- **[ADR-004: Redis Caching Strategy](./ADR-004-redis-caching-strategy.md)**
  - **Decision:** Multi-tier Redis caching with different TTLs per data type
  - **Status:** Accepted
  - **Summary:** Implements six caching tiers (provider eligibility, territory lookup, slot availability, soft-holds, rate limiting, session state) with atomic operations for soft-hold management.
  - **Key Benefits:** Sub-500ms slot rendering, zero double-bookings, 80% reduction in external API calls

### Application Layer

- **[ADR-003: MCP Server Implementation](./ADR-003-mcp-server-implementation.md)**
  - **Decision:** Custom Express-based MCP server with OpenAI function calling
  - **Status:** Accepted
  - **Summary:** Built custom MCP tool registry with type-safe tool definitions (find_pros, fetch_timeslots, capture_lead, create_appointment) integrated with OpenAI's function calling API.
  - **Key Benefits:** Full control over performance, type safety, comprehensive observability, easy extensibility

- **[ADR-006: API Design Patterns and Rate Limiting](./ADR-006-api-design-rate-limiting.md)**
  - **Decision:** RESTful API with tiered rate limiting
  - **Status:** Accepted
  - **Summary:** Resource-oriented REST API with different rate limits for read vs. write operations (60-200 req/min), idempotency support via headers, and comprehensive error handling.
  - **Key Benefits:** Clear contracts, abuse prevention, cost control, developer-friendly

### Security

- **[ADR-005: Widget Sandboxing and CSP Configuration](./ADR-005-widget-sandboxing-csp.md)**
  - **Decision:** Strict CSP with nonce-based script whitelisting
  - **Status:** Accepted
  - **Summary:** Comprehensive Content Security Policy with cryptographically secure nonces for inline scripts, DOMPurify sanitization for user content, and strict domain whitelisting.
  - **Key Benefits:** Zero XSS vulnerabilities, ChatGPT integration compatible, WCAG AA compliant

- **[ADR-007: Authentication Flow](./ADR-007-authentication-oauth-pkce.md)**
  - **Decision:** OAuth 2.1 with PKCE and JWT access tokens
  - **Status:** Accepted
  - **Summary:** Modern OAuth 2.1 flow with PKCE for provider dashboard authentication, 15-minute JWT access tokens, 30-day refresh tokens, and TOTP-based 2FA for high-privilege roles.
  - **Key Benefits:** Industry standard security, stateless API, multi-device support, comprehensive audit trail

## Architecture Overview

For a comprehensive view of how these decisions work together, see the [System Architecture Diagram](../architecture/system-architecture-diagram.md).

## ADR Format

Each ADR follows this structure:

1. **Status**: Proposed | Accepted | Deprecated | Superseded
2. **Date**: When the decision was made
3. **Context and Problem Statement**: What situation led to this decision
4. **Decision Drivers**: Factors influencing the decision
5. **Considered Options**: Alternative approaches with pros/cons
6. **Decision Outcome**: Chosen option with rationale
7. **Consequences**: Positive and negative impacts
8. **Implementation Notes**: Practical guidance for implementation
9. **Related Decisions**: Links to related ADRs
10. **References**: External resources and documentation

## Contributing New ADRs

When making new architectural decisions:

1. **Create a new ADR**: Use the next sequential number (ADR-008, ADR-009, etc.)
2. **Follow the format**: Use existing ADRs as templates
3. **Document alternatives**: Always show what other options were considered
4. **Be specific**: Include code examples, metrics, and concrete rationale
5. **Update this index**: Add a summary entry to this README
6. **Cross-reference**: Link to related ADRs and update those documents

## Decision History

### October 2025

- **ADR-001 through ADR-007**: Initial architectural decisions for LocalFix.ai MVP
  - Established Node.js/TypeScript stack
  - Defined data layer strategy (PostgreSQL + Redis)
  - Specified MCP server implementation
  - Set security standards (OAuth 2.1, CSP, rate limiting)
  - Created comprehensive caching strategy

## Key Principles

All architectural decisions in this project follow these principles:

1. **Performance First**: Sub-500ms response times for critical paths
2. **Security by Default**: Defense-in-depth, least-privilege access
3. **Scalability**: Designed for horizontal scaling from day one
4. **Developer Experience**: Type safety, clear contracts, comprehensive docs
5. **Observability**: Metrics, logging, and tracing built into every component
6. **Cost Efficiency**: Optimize for cloud costs while meeting performance requirements
7. **Maintainability**: Clear code structure, consistent patterns, automated testing

## Related Documentation

- [Project Requirements Document](../project_requirements_document.md): Business requirements and scope
- [Tech Stack Document](../tech_stack_document.md): Technology choices overview
- [Backend Structure Document](../backend_structure_document.md): Backend architecture details
- [Security Guidelines](../security_guideline_document.md): Security best practices
- [Implementation Plan](../implementationplan.md): Phased development approach
- [System Architecture Diagram](../architecture/system-architecture-diagram.md): Visual system overview

## Questions or Feedback

For questions about these architectural decisions or to propose new ADRs, please:

1. Review existing ADRs to understand current rationale
2. Open a discussion with the architecture team
3. Draft a new ADR for significant changes
4. Update existing ADRs if context or consequences change

---

**Last Updated:** 2025-10-22
**Maintainer:** LocalFix.ai System Architecture Team
