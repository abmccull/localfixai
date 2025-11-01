# Frontend Guideline Document for LocalFix.ai

This document outlines how we build the frontend for LocalFix.ai: a chat-based app that connects consumers with vetted local service professionals and a web dashboard for providers. It covers the architecture, design principles, styling, component structure, state management, routing, performance, testing, and more. Everyone on the team—from designers to new developers—should find this clear and actionable.

## 1. Frontend Architecture

**Frameworks and Libraries**
- **React** with **TypeScript**: Our UI library and typing system.
- **CSS-in-JS** using **Emotion** (or Styled-Components): Keeps styles scoped and theme-driven.
- **React Router (v6)**: Manages navigation in the provider web dashboard.
- **React Query**: Handles server data fetching, caching, and synchronization.
- **Jest** & **React Testing Library**: Unit and integration testing.
- **Cypress**: End-to-end tests.

**Structure & Folder Layout**
- `src/`
  - `components/` ­– Shared UI pieces (atoms, molecules, organisms).
  - `features/` ­– Feature-scoped folders (chat widget, scheduler, leads, analytics).
  - `hooks/` ­– Custom React hooks (e.g., `useFindPros`, `useTimeslots`).
  - `routes/` ­– Route definitions and page components.
  - `services/` ­– API calls (OpenAI, Google APIs, Stripe).
  - `styles/` ­– Global styles, theme definitions.
  - `utils/` ­– Helpers and constants.

**Scalability & Maintainability**
- **Component-based**: Encourages reuse and isolates changes.
- **TypeScript types** at every layer to prevent common mistakes.
- **Feature folders** keep related files together, making on-boarding easier.

**Performance**
- **Code splitting** with `React.lazy` and `Suspense` for heavy pages (dashboard, analytics).
- **Lazy loading** for images and non-critical components.
- **Server-side caching** of styled components’ critical CSS for faster first paint.

## 2. Design Principles

1. **Usability**
   - Minimal typing: Chat bot prompts guide users.
   - Clear calls to action (buttons/links use our primary blue).

2. **Accessibility**
   - WCAG AA compliance.
   - ARIA labels on interactive elements.
   - Keyboard navigable (tab order, focus states).

3. **Responsiveness**
   - Mobile-first CSS breakpoints: phone, tablet, desktop.
   - Fluid grids and flexbox layouts.

4. **Consistency**
   - Shared style tokens (colors, spacing, typography).
   - Global theme provider ensures uniform look and feel.

## 3. Styling and Theming

**Approach**
- Use **Emotion’s ThemeProvider** for design tokens.
- Adopt **BEM-like naming** inside styled components for clarity.

**Design Style**
- Modern flat design with subtle depth (soft shadows).
- Clean, light theme that feels friendly and professional.

**Color Palette (Light Theme)**
- Primary Blue 600: #2D6AE3 (buttons, links, highlights)
- Primary Blue 700: #1F56C7 (hover states, active elements)
- Neutral Gray 100: #F5F6F8 (backgrounds)
- Neutral Gray 300: #D1D5DB (borders, dividers)
- Neutral Gray 900: #111827 (text primary)
- Accent Green 500: #10B981 (success messages)
- Accent Red 500: #EF4444 (errors, alerts)

**Typography**
- **Font family**: Inter (system-stack fallback)
- **Page titles**: 28–32px font-size, 36px line-height, semibold
- **Section titles**: 20–24px font-size, 32px line-height, semibold
- **Body text**: 16px font-size, 24px line-height, regular

**Shapes & Spacing**
- **Border radius**: 12px for cards and primary buttons; 10px for inputs and small buttons.
- **Spacing scale**: multiples of 4px (e.g., 4, 8, 12, 16, 24, 32).

## 4. Component Structure

**Atomic to Composite**
- **Atoms**: Buttons, inputs, icons, labels.
- **Molecules**: Input groups, card headers, rating stars.
- **Organisms**: ProsCard (provider photo, name, rating, snippet), SchedulerWidget, BackupProviderModal.

**Feature Components**
- **Chat Widget** (embedded in consumer chat): `ChatContainer`, `MessageList`, `QuickReplyButtons`, `ProsCards`.
- **Provider Dashboard**: `Sidebar`, `CalendarView`, `LeadsTable`, `AnalyticsCharts`, `BillingForm`.

**Reusability**
- Props-driven components.
- Shared style constants via theme.
- Single source of truth for icons and logos (`src/assets/icons`).

## 5. State Management

**Server State**
- **React Query** to fetch and cache data from APIs:
  - `find_pros`
  - `fetch_timeslots`
  - `capture_lead`
  - `create_appointment`

**Local / UI State**
- **React Context** for user session (providers only) and theme settings.
- **useState/useReducer** within components for ephemeral UI states (e.g., form inputs, modal open/close).

**Form Handling**
- **react-hook-form** for form validation and state.
- Centralized error messages via a toast system.

## 6. Routing and Navigation

**Library**
- **React Router v6** in the provider dashboard.

**Routes**
- `/login` – Provider sign-in.
- `/dashboard` – Main hub (Calendar, Leads, Analytics, Billing).
- Nested routes under `/dashboard` for each section.
- Fallback route for 404 pages.

**Navigation Patterns**
- **Sidebar**: Collapsible on narrow screens.
- **Breadcrumbs** on deeper pages (e.g., Dashboard > Analytics > Revenue).

**Consumer Chat Flow**
- Runs as an embedded widget—no URL routing.
- Controls within the host page (ChatGPT interface).

## 7. Performance Optimization

1. **Code Splitting**
   - Lazy load dashboard modules (analytics, billing) only when needed.

2. **Asset Optimization**
   - SVG icons inlined or sprite-based.
   - Compress images with modern formats (WebP).

3. **Caching & Data Freshness**
   - React Query cache with stale-while-revalidate.
   - Use ETags and server-side cache headers for static assets.

4. **Bundle Size**
   - Avoid large utility libraries; favor small, focused packages.
   - Tree shakeable CSS-in-JS.

## 8. Testing and Quality Assurance

**Unit Tests**
- **Jest** + **React Testing Library** for components and hooks.
- Aim for at least 80% coverage on critical features (pros search, booking flow).

**Integration Tests**
- Test combinations: e.g., scheduler widget talking to timeslot API mock.

**End-to-End Tests**
- **Cypress** scripts that simulate a user:
  - Consumer flow: Open chat, get pros, book slot, see confirmation.
  - Provider flow: Login, view leads, accept a booking.

**Linting & Formatting**
- **ESLint** with TypeScript rules.
- **Prettier** for consistent code style.
- **CI pipeline** runs tests, lint, type check on every PR.

## 9. Conclusion and Overall Frontend Summary

Our frontend setup for LocalFix.ai focuses on clear structure, consistent design, and smooth performance. By using React + TypeScript, Emotion, React Query, and best practices in testing and accessibility, we ensure:
- Consumers get a fast, friendly chat experience to find and book local pros with minimal effort.
- Providers enjoy a reliable dashboard to manage leads, schedules, and billing.

This guideline brings together our tools and conventions so every team member can build features that align with LocalFix.ai’s goals: high-precision discovery, quick bookings, and an overall delightful user experience.

Happy coding!