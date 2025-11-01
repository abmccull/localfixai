1
Backend Infrastructure & Core APIs Setup
Set up the backend infrastructure with Node.js/Express or Python/FastAPI, implement core database schema, and create the foundational MCP server with authentication and security layers.

high
pending
Details
Implement the backend server using Node.js with Express or Python with FastAPI. Set up PostgreSQL database with tables for providers, appointments, leads, territories, and user data. Configure Redis for caching and soft holds. Implement OAuth 2.1 with PKCE for authentication, JWT token management, and API security middleware. Set up AWS S3 integration for document storage. Create base API endpoints structure with proper error handling, logging, and rate limiting. Configure environment variables and deployment settings.
Test Strategy
Unit tests for API endpoints, authentication middleware, and database operations. Integration tests for OAuth flow and external service connections. Load testing for API response times (<200ms requirement).
2
External API Integrations & Provider Management
Integrate with Google Places API, Google Calendar FreeBusy, and Stripe API. Implement provider vetting, compliance checking, and territory management systems.

high
pending
Details
Integrate Google Places API for provider discovery and ratings verification. Implement Google Calendar FreeBusy API integration for availability checking. Set up Stripe API for billing and payment processing with metered per-lead pricing. Create provider onboarding system with license/insurance upload to S3, compliance gating (≥4.0★ Google rating, ≥30 reviews), and nightly sync jobs. Implement territory management with ZIP-cluster definitions, provider caps (2-3 per trade/territory), waitlist logic, and fairness rotation. Add provider status tracking and probation system for ratings below 3.9★.
Test Strategy
Mock external API responses for unit tests. Integration tests with sandbox/test environments for Google and Stripe APIs. Automated tests for compliance checking logic and territory assignment algorithms.
3
ChatGPT Integration & MCP Tools Implementation
Implement the four core MCP tools (find_pros, fetch_timeslots, capture_lead, create_appointment) and integrate with OpenAI GPT-4 API for the chat interface.

high
pending
Details
Create the four MCP tools: find_pros (returns top 2 vetted providers by category + ZIP with metadata), fetch_timeslots (shows available 30/60-min slots 7-14 days ahead), capture_lead (captures user contact, project summary, consent), and create_appointment (books appointment with primary/backup logic). Implement OpenAI GPT-4 API integration with proper prompt engineering for category parsing and ZIP extraction. Add backup provider workflow with SLA monitoring (15 min emergency/2 h standard) and auto-offer logic. Implement soft-hold system (30 min) with optimistic locking to prevent slot contention races.
Test Strategy
Unit tests for each MCP tool with various input scenarios. Integration tests with OpenAI API using test prompts. End-to-end tests for complete booking flow including backup provider scenarios. Performance tests to ensure slot render latency <500ms.
4
Frontend Dashboard & Chat Widgets Development
Build the React/Next.js provider dashboard with role-based access and create the in-chat booking widgets for the ChatGPT interface.

medium
pending
Details
Develop the provider web dashboard using React + Next.js with TypeScript. Implement role-based access control (Owner/Admin, Dispatcher, Tech) with different permission levels. Create schedule management interface (day/week view, buffers, arrival windows, holds), leads pipeline (New, Held, Confirmed, Booked, Completed, Lost), analytics dashboard (CTR, booking rates, revenue/lead, dispute rate), and billing interface with Stripe integration. Build chat widgets (recommendations.html, scheduler.html) using CSS-in-JS or Tailwind with design tokens. Implement widget components with CSP sandboxing, widgetPrefersBorder, and widgetDomain=LocalFix.ai settings. Add mobile-responsive design with WCAG AA compliance.
Test Strategy
Component unit tests with Jest and React Testing Library. Visual regression tests for UI components. Accessibility testing with automated tools and manual keyboard navigation tests. Cross-browser compatibility testing. Widget integration tests in ChatGPT environment.
5
Notifications, Analytics & Production Deployment
Implement notification system, analytics tracking, monitoring, and deploy the complete system to production with proper observability and security measures.

medium
pending
Details
Implement notification system with ICS calendar links, email/SMS reminders (24h & 1h before appointments). Set up analytics tracking for key metrics (discovery precision/recall ≥90%/70%, card CTR ≥40%, booking success ≥85%). Implement comprehensive logging and monitoring with audit logs for all write operations, PII redaction/retention policies, and telemetry for tool calls, latencies, and errors. Set up CI/CD pipelines with GitHub Actions for automated testing and deployment. Configure production environment on AWS with auto-scaling, 99.9% uptime monitoring, and security hardening. Implement rate limiting, CSP headers, and other security measures. Add error handling and fallback scenarios for no-result cases.
Test Strategy
Integration tests for notification delivery. Analytics data validation tests. Load testing for production readiness. Security penetration testing. End-to-end production smoke tests. Monitoring and alerting validation.