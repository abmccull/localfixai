# Tech Stack Document for LocalFix.ai

This document explains, in everyday language, the technology choices behind LocalFix.ai. It shows how each part works together to power a smooth experience for both consumers and service providers.

## Frontend Technologies

We use modern web tools to create a fast, accessible, and visually consistent interface for chat widgets and the provider dashboard.

- **React & TypeScript**
  • React lets us build reusable UI pieces (cards, buttons, schedules) that load quickly.
  • TypeScript adds clear typing, reducing bugs and making it easier to maintain code.

- **Component Bundling (Webpack/Babel)**
  • We bundle and transpile our code so it runs on all modern browsers without hiccups.

- **CSS-in-JS (e.g., Emotion or Styled-Components)**
  • Keeps design tokens (colors, spacing, typography) close to components.
  • Enables theming and automatic CSS scoping, so styles don’t leak.

- **Design Tokens & Figma Integration**
  • We export colors, fonts, spacings from Figma to a shared JSON token set.
  • Ensures the web app exactly matches the design system (blue 600 for primary actions, Inter font, 8-pt grid, etc.).

- **Accessibility & Responsiveness**
  • High contrast (AA level), visible focus rings, and keyboard navigation.
  • Mobile-friendly layouts (cards stack, tap targets ≥44px).

## Backend Technologies

The server side handles data storage, business logic, integrations, and the AI-powered recommendation flow.

- **Node.js & Python Microservices**
  • **Node.js (TypeScript)** for the main API and web dashboard endpoints (fast I/O, rich library ecosystem).
  • **Python (FastAPI)** for specialized Machine-Control-Plane (MCP) services, discovery tools, and AI orchestration.

- **Database: PostgreSQL**
  • Stores structured data: providers, territories, leads, appointments.
  • Offers reliable transactions, indexing, and geospatial queries for ZIP-cluster logic.

- **Caching: Redis**
  • Accelerates read-heavy operations like slot availability and repeated discovery calls.
  • Manages soft-holds on time slots and short-lived state.

- **File Storage: AWS S3**
  • Holds uploaded license/insurance documents and logo assets.
  • Scales automatically with built-in durability.

- **Authentication & Authorization**
  • **OAuth 2.1 with PKCE** for user-based flows (provider dashboard login).
  • **JWT** tokens guard every API call (per-organization RBAC, least-privilege).

- **Core APIs & Integrations**
  • **OpenAI API** drives the conversational discovery (`find_pros`).
  • **Google Places API** syncs ratings, review counts, and snippets nightly.
  • **Google Calendar FreeBusy API** reads provider availability.
  • **Stripe API** manages metered per-lead billing and invoicing.

## Infrastructure and Deployment

Our choices here ensure LocalFix.ai is reliable, scalable, and easy to update.

- **Cloud Hosting: AWS**
  • **ECS or EKS** for containerized microservices, auto-scaling based on load.
  • **RDS (PostgreSQL)** managed database clusters with automated backups.
  • **ElastiCache (Redis)** managed cache with high availability.

- **CI/CD Pipeline**
  • **GitHub Actions** for automated build, test, and deployment steps.
  • Runs unit tests (Jest for Node, pytest for Python), linting, and security scans on every commit.
  • Auto-deploys to staging for review, and to production on approval.

- **Version Control & Collaboration**
  • **GitHub** hosts code, issue tracking, and pull requests.
  • Branch protection rules enforce code reviews and test passing.

- **CDN & Edge Delivery**
  • **Amazon CloudFront** serves static assets (JS bundles, CSS, images) close to users.
  • Reduces load times for widget cards and dashboard UI.

## Third-Party Integrations

These services extend our functionality without reinventing the wheel.

- **OpenAI** powers the chat interface and recommendation logic.
- **Google Places** keeps provider ratings and reviews up to date.
- **Google Calendar FreeBusy** ensures real-time slot availability.
- **Stripe** handles secure billing, payment records, and invoicing.
- **Email & SMS (e.g., SendGrid + Twilio)**
  • Sends consumer reminders 24 h and 1 h before appointments.
  • Sends provider reminders plus job details and status links.
- **Generic Webhooks**
  • Allows providers to receive lead events in their own CRM via HTTP POST.

## Security and Performance Considerations

We’ve built in multiple layers of protection and speed-ups.

- **Authentication & Data Protection**
  • OAuth 2.1/PKCE and scoped JWTs prevent unauthorized access.
  • All API traffic over TLS, with strict Content Security Policy (CSP) for widgets.
  • PII is encrypted at rest and redacted from logs; audit trails record every write.

- **Input Validation & Rate Limiting**
  • Server-side checks on all parameters to avoid injection or malformed data.
  • Global and per-endpoint limits prevent abuse of discovery and booking calls.

- **Performance Optimizations**
  • Redis caching for hot reads (slots, top-2 provider results).
  • Database indexing on ZIP clusters and status fields for quick lookups.
  • Bundled and minified frontend assets served via CDN.
  • Monitoring of slot-render times, aiming for < 500 ms end-to-end.

- **Observability**
  • Centralized logging (CloudWatch or Datadog) with correlation IDs for widget calls.
  • Real-time metrics on discovery precision/recall, CTR, booking rates.
  • Automated alerts on SLA violations (e.g., slot rendering, primary confirm time).

## Conclusion and Tech Stack Summary

LocalFix.ai’s technology choices are designed to meet our goals for speed, reliability, and ease of use:

- **React & TypeScript** + **CSS-in-JS** for a consistent, accessible user interface.
- **Node.js & Python** microservices with **PostgreSQL**, **Redis**, and **AWS S3** for robust backend data handling.
- **AWS**, **GitHub Actions**, and **Docker** for scalable, automated deployment.
- **OpenAI**, **Google APIs**, **Stripe**, and **Twilio/SendGrid** to deliver AI-driven recommendations, calendar syncing, billing, and communications out of the box.
- **OAuth 2.1/PKCE**, **JWT**, CSP, and encryption to keep data safe.
- CDN caching and monitoring to ensure fast response times and proactive issue tracking.

This stack aligns with our goals for a 90%+ discovery precision, sub-500 ms slot loads, and an 85%+ booking success rate—all while keeping the user experience simple and the system easy to maintain.