# Project Requirements Document (PRD)

## 1. Project Overview

LocalFix.ai is a ChatGPT-based service that helps consumers instantly find, compare, and book estimates with two pre-vetted local professionals (plumbing, roofing, electrical, HVAC, flooring, etc.). When a user describes their need in chat, the system fetches two licensed, insured pros—showing Google star ratings, review counts, snippets, and service areas—and lets the user pick a time slot and book an on-site or virtual appointment without ever leaving the conversation. If the primary provider can’t confirm within the SLA window, a backup provider is auto-offered in the same slot.

On the provider side, LocalFix.ai offers a web dashboard (LocalFix.ai) with role-based access (Owner/Admin, Dispatcher, Tech). Providers can set territories and availability (via Google Calendar FreeBusy), view and manage leads, confirm or reschedule jobs, track analytics (impressions→bookings→revenue), and handle billing through Stripe. The MVP focuses on the Salt Lake City metro area, five trades, and English-only support, targeting key metrics like discovery precision/recall ≥ 90%/70%, card CTR ≥ 40%, booking success ≥ 85%, and slot render latency < 500 ms.

## 2. In-Scope vs. Out-of-Scope

### In-Scope (MVP)

*   Chat interface with in-chat widgets for:

    *   `find_pros`: returns top 2 vetted providers by category + ZIP.
    *   `fetch_timeslots`: shows available 30/60-min slots (7–14 days ahead).
    *   `capture_lead`: captures user contact, project summary, consent.
    *   `create_appointment`: books appointment (primary/backup).

*   Backup workflow: auto-offer second provider if primary misses SLA.

*   Provider web dashboard:

    *   Schedule view (day/week, buffers, arrival windows)
    *   Leads pipeline (New, Held, Confirmed, Booked, Completed, Lost)
    *   Analytics (CTR, booking rates, revenue/lead, dispute rate)
    *   Billing (Stripe metered per-lead; weekly invoicing; credits/refunds)
    *   Compliance gating (license/insurance upload, expiry tracking)

*   Territory management: ZIP-cluster definitions; max 2–3 providers/trade/territory; waitlist.

*   Basic notifications: ICS link + email/SMS reminders (24 h & 1 h before).

*   English-only.

### Out-of-Scope (Phase 2+)

*   Consumer registration or persistent user accounts.
*   Quotes or full payment processing in chat.
*   Multi-sell auctions or lead bidding.
*   Multi-language/localization.
*   In-chat chatbots beyond booking flow.
*   Complex CRM integrations (first cut: generic HTTP POST).

## 3. User Flow

When a consumer opens the ChatGPT interface and says, “I need a plumber in 94107,” the system parses category, urgency, and ZIP (or uses browser location). It then calls `find_pros` to fetch two licensed and insured plumbers with ≥ 4.0★ Google ratings. The chat renders two horizontal cards showing name, star rating, review count, one-line snippet, and service area. Each card has a “Choose & schedule” button.

Tapping “Choose & schedule” opens the inline scheduler widget. The user toggles On-site/Virtual, picks a date from a week strip, and selects a 30- or 60-minute slot. If On-site, an address field appears. Upon slot click, a 30-minute soft hold starts. The user fills name, phone, email, project summary, checks consent, and taps “Book.” The system calls `capture_lead` then `create_appointment`. A confirmation message appears with “Add to calendar,” “Message provider,” and “Change time.” Email/SMS reminders go out 24 h and 1 h before. If the primary provider fails SLA (15 min emergency/2 h standard), a soft-blue banner offers the backup pro in the same slot.

## 4. Core Features

*   **In-Chat Recommendations**\
    – Tool: `find_pros` (read) returns exactly 2 providers with detailed metadata.\
    – UI: two cards/widgets (licensed/insured badges, rating, review snippet, area chip).
*   **Scheduler Widget**\
    – Tool: `fetch_timeslots` (read) + `capture_lead` (write) + `create_appointment` (write).\
    – Date picker (7–14 days), fixed 30/60 min slots, On-site/Virtual toggle, address field.
*   **Backup Provider Workflow**\
    – Auto-offer second provider if primary misses SLA.\
    – Soft-blue banner “Confirm with {Provider B}.”
*   **Provider Dashboard**\
    – Role-based access (Owner/Admin, Dispatcher, Tech).\
    – Schedule management (day/week view, buffers, arrival windows, holds).\
    – Leads pipeline and dispute management (7-day dispute window).\
    – Analytics & reporting (impressions→clicks→bookings→completed, close rate, revenue).\
    – Billing via Stripe (per-lead, emergency uplift, credits/refunds).
*   **Territory & Supply Control**\
    – ZIP-cluster unit, cap 2–3 providers/trade/territory, waitlist logic, fairness rotation within 3%.
*   **Vetting & Compliance**\
    – Hard gates: valid license/insurance, ≥ 4.0★ Google (≥ 30 reviews), good billing.\
    – Nightly sync, probation if < 3.9★.
*   **Calendar & Notification Integration**\
    – Google Calendar FreeBusy (availability reads).\
    – ICS links + email/SMS reminders (24 h & 1 h).
*   **Security & Observability**\
    – Token-guarded APIs, OAuth 2.1/PKCE, CSP sandboxed widgets.\
    – Audit logs, PII retention policy, telemetry (tool calls, latencies, errors).

## 5. Tech Stack & Tools

*   **Frontend**\
    – React + Next.js (TypeScript) for dashboard and chat widgets.\
    – CSS-in-JS or Tailwind using design tokens (colors, spacing, typography).\
    – Widget components: `recommendations.html`, `scheduler.html` (text/html + Skybridge).
*   **Backend (MCP Server)**\
    – Node.js (Express) or Python (FastAPI) with TypeScript/Python schemas.\
    – OpenAI API (GPT-4) for chat interface.\
    – Google Places API, Google Calendar FreeBusy API.\
    – Stripe API for billing.\
    – PostgreSQL for relational data, Redis for caching soft holds and rate limits.\
    – AWS S3 for document storage (licenses/insurance).
*   **Authentication & Security**\
    – OAuth 2.1 with PKCE and JWT tokens for APIs.\
    – CSP for widget sandboxing, `widgetPrefersBorder`, `widgetDomain=LocalFix.ai`.
*   **Developer Tools**\
    – VS Code with Cursor or Windsurf plugin.\
    – CI/CD pipelines (GitHub Actions).\
    – Testing: Jest (unit), Playwright (end-to-end).

## 6. Non-Functional Requirements

*   **Performance**\
    – Slot render latency < 500 ms (95th percentile).\
    – API response times < 200 ms for `find_pros` and `fetch_timeslots`.
*   **Reliability & Scalability**\
    – 99.9% uptime.\
    – Auto-scaling on AWS.
*   **Security & Privacy**\
    – Least-privilege access, PII redaction/retention.\
    – Audit logging for all write operations.
*   **Compliance**\
    – License/insurance gating, nightly sync checks.\
    – GDPR/CALOPPA-style consent capture.
*   **Usability & Accessibility**\
    – WCAG AA contrast.\
    – Keyboard navigation, 44 px hit-targets.\
    – Mobile-responsive; optional full-screen widget.

## 7. Constraints & Assumptions

*   English only.
*   Manual provider onboarding and vetting.
*   No persistent consumer accounts.
*   Domain: `LocalFix.ai` (CSP & cookie settings).
*   GPT-4 availability (API rate limits).
*   Google API quotas & billing.
*   Stripe account in good standing.
*   AWS infrastructure already provisioned.

## 8. Known Issues & Potential Pitfalls

*   **API Rate Limits** (OpenAI, Google)\
    – Mitigation: local caching (Redis), exponential backoff.
*   **Slot Contention Races**\
    – Use soft-hold (30 min) + hard-hold on create; optimistic locking in DB.
*   **Discovery Drift** (finding wrong category)\
    – Weekly review of precision/recall; refine “Use this when…” and prompts.
*   **No-Result Scenarios**\
    – Fallback: “No pros available in your area—try nearby ZIP or later time.”
*   **Widget Integration**\
    – CSP misconfigurations; ensure `_meta.outputTemplate` and `widgetAccessible` flags.

This PRD serves as the single source of truth for all subsequent technical documents (Tech Stack, Frontend Guidelines, Backend Structure, etc.). It provides clear, unambiguous requirements so an AI or engineering team can implement LocalFix.ai end to end, hitting the core MVP metrics and user experience goals.
