# AI UI Generation Prompts for LocalFix.ai

**Purpose**: Ready-to-use prompts for generating LocalFix.ai UI components with AI tools (Vercel v0, Lovable.ai, Bolt.new)
**Version**: 1.0
**Last Updated**: 2025-10-22

---

## How to Use This Document

1. **Choose the component** you want to generate
2. **Copy the complete prompt** for that component
3. **Paste into your AI tool** (v0, Lovable, Bolt, etc.)
4. **Review generated code** against specifications in linked docs
5. **Iterate** if needed with clarifying prompts

### Required Context Files
Before using any prompt, ensure the AI tool has access to:
- `/documentation/design-tokens.json` (color palette, spacing, typography)
- Relevant component spec document (linked in each prompt)

---

## 1. In-Chat Recommendation Widget

**Reference**: `/documentation/ux-design-recommendations-widget.md`

**Complexity**: Medium | **Time Estimate**: 45 minutes

### Complete Prompt

```
HIGH-LEVEL GOAL:
Create the LocalFix.ai in-chat provider recommendation widget that displays
2 vetted service provider cards inline within a ChatGPT conversation. The
widget must work within ChatGPT's CSP sandbox (inline styles only, no
external resources). Display provider name, logo, star rating, review count,
licensed/insured badges, testimonial snippet, service area, and a "Choose &
schedule" CTA button. Must be WCAG AA compliant and mobile-responsive.

DETAILED STEP-BY-STEP INSTRUCTIONS:

1. Create HTML file `recommendations.html` with DOCTYPE and proper meta tags
2. Add inline <style> tag in <head> with all CSS (no external stylesheets)
3. Import design tokens as CSS custom properties in :root:
   - Colors: blue.600 (#2D6AE3), gray.900 (#111827), green.50 (#ECFDF5), etc.
   - Spacing: 4px base unit (4, 8, 12, 16, 24, 32)
   - Border radius: 8px (base), 10px (md), 12px (lg)
   - Shadows: Use exact values from design-tokens.json

4. Create widget container:
   - Max width 800px (desktop), 100% (mobile)
   - Background white, border 1px solid gray.300
   - Border radius 12px, padding 24px
   - Box shadow: 0 4px 6px -1px rgba(0,0,0,0.1)
   - Center-aligned with 16px vertical margin

5. Add header section:
   - Text "Recommended Providers"
   - Font: Inter Semibold, 20px
   - Color: gray.900
   - Margin bottom 20px
   - Center-aligned on mobile, left-aligned desktop

6. Create card grid container:
   - Display: flex
   - Gap: 16px
   - Flex-wrap: wrap
   - Desktop: 2 cards side-by-side (50% width each minus gap)
   - Mobile: Stack vertically (100% width)

7. Build provider card component (repeat for 2 cards):
   - Background: gray.50
   - Border: 1px solid gray.200
   - Border radius: 10px
   - Padding: 16px
   - Transition: all 200ms ease
   - Hover (desktop only): border blue.600, shadow lift, translateY(-2px)

8. Provider header section (logo + name):
   - Display: flex, align-items center, gap 12px
   - Logo: 48×48px, border-radius 8px, object-fit cover
   - Logo fallback: gray.200 background with initials
   - Name: Inter Semibold, 18px, gray.900, truncate at 25 chars

9. Star rating display:
   - 5 SVG stars inline (16×16px each)
   - Filled stars: amber.500 (#F59E0B)
   - Empty stars: gray.300 (#D1D5DB)
   - Rating text: "4.8 (127)" in Inter Medium 16px, gray.900
   - ARIA label: "Rated 4.8 out of 5 stars based on 127 reviews"

10. Licensed/Insured badges:
    - Display: flex, gap 8px
    - Each badge: inline-flex, align-items center, gap 4px
    - Padding: 4px 8px, border-radius 9999px (pill)
    - Background: green.50, border 1px solid green.500
    - Text: Inter Medium 12px, green.800
    - Icon: Checkmark SVG (12px, green.600) before text

11. Testimonial block:
    - Background: white
    - Border-left: 3px solid blue.600
    - Padding: 10px 12px, border-radius 4px
    - Quote text: Inter Regular 14px italic, gray.600
    - Max 2 lines with ellipsis overflow
    - Attribution: "— Sarah M." in Inter Medium 12px, gray.500

12. Service area chip:
    - Background: blue.50, border 1px solid blue.300
    - Padding: 6px 10px, border-radius 6px
    - Icon: Map pin SVG (14px, blue.600)
    - Text: Inter Medium 13px, blue.700
    - Display: inline-flex, align-items center, gap 4px

13. CTA button:
    - Width: 100%, height: 44px
    - Background: blue.600, color white
    - Font: Inter Semibold 16px
    - Border-radius: 10px, no border
    - Padding: 12px 20px
    - Display: flex, justify-content center, align-items center, gap 8px
    - Icon: Arrow right SVG (16px, white)
    - Hover: background blue.700, translateY(-1px)
    - Active: background blue.800, translateY(0)
    - Focus: box-shadow 0 0 0 3px rgba(45,106,227,0.3)

14. Implement responsive breakpoints:
    - Mobile (< 768px): Stack cards vertically, padding 16px
    - Tablet (768px-1023px): 2 columns maintained
    - Desktop (≥ 1024px): Full specifications

15. Add accessibility attributes:
    - Wrapper: role="region", aria-label="Recommended service providers"
    - Each card: role="article", aria-labelledby="provider-{n}-name"
    - Star rating: role="img" with full ARIA label
    - Badges: role="list" with individual role="listitem"
    - Button: aria-label="Choose and schedule with {Provider Name}"

16. Inline all SVG icons (no external icon fonts):
    - Star icon (filled/empty)
    - Checkmark icon (badges)
    - Map pin icon (location)
    - Arrow right icon (button)

CODE EXAMPLES & CONSTRAINTS:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LocalFix Provider Recommendations</title>
  <style>
    :root {
      /* Design tokens */
      --blue-600: #2D6AE3;
      --blue-700: #1F56C7;
      --blue-50: #EFF6FF;
      --gray-900: #111827;
      --gray-600: #4B5563;
      --gray-300: #D1D5DB;
      --gray-50: #F9FAFB;
      --green-50: #ECFDF5;
      --green-500: #10B981;
      --green-800: #065F46;
      --spacing-4: 16px;
      --border-radius-lg: 12px;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 16px;
      line-height: 1.5;
      color: var(--gray-900);
    }

    .widget-container {
      background: #FFFFFF;
      border: 1px solid var(--gray-300);
      border-radius: var(--border-radius-lg);
      padding: 24px;
      max-width: 800px;
      margin: 16px auto;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
    }

    /* Add all component styles here */
  </style>
</head>
<body>
  <section class="widget-container" role="region" aria-label="Recommended service providers">
    <!-- Widget content here -->
  </section>
</body>
</html>
```

STRICT CONSTRAINTS:

DO NOT:
- Use external stylesheets or fonts (CSP restriction)
- Use JavaScript frameworks (vanilla HTML/CSS only)
- Use external image URLs (use placeholder gradients or data URIs)
- Use icon fonts (inline SVG only)
- Add arbitrary colors not in design tokens
- Create hover effects on mobile (touch devices)

DO:
- Inline all CSS in <style> tag
- Use CSS custom properties for design tokens
- Use system font stack with Inter fallback
- Inline all SVG icons
- Add proper ARIA labels for accessibility
- Test color contrast (4.5:1 text, 3:1 UI)
- Implement mobile-first responsive design
- Use semantic HTML (section, article, button)

SCOPE:
- CREATE: widgets/recommendations.html
- Single self-contained file
- No external dependencies
- Total file size target: < 15KB

SAMPLE DATA (use for both cards):

Card 1:
- Name: "ABC Plumbing"
- Logo: Use gradient placeholder (blue.600 to blue.400)
- Rating: 4.8 stars, 127 reviews
- Badges: Licensed, Insured
- Testimonial: "Quick response and great work!" — Sarah M.
- Service area: Salt Lake City

Card 2:
- Name: "Quality Electric"
- Logo: Use gradient placeholder (green.600 to green.400)
- Rating: 4.6 stars, 94 reviews
- Badges: Licensed, Insured
- Testimonial: "Professional and reliable service." — John K.
- Service area: West Valley City
```

---

## 2. In-Chat Scheduler Widget

**Reference**: `/documentation/ux-design-scheduler-widget.md`

**Complexity**: High | **Time Estimate**: 90 minutes

### Complete Prompt

```
HIGH-LEVEL GOAL:
Create the LocalFix.ai in-chat scheduler widget for booking appointments
within ChatGPT conversations. Widget includes: service type toggle (on-site/
virtual), date picker (week strip), time slot grid with availability, lead
capture form with conditional address field, soft-hold timer, and confirmation
panel. Must work in ChatGPT CSP sandbox (inline styles/scripts). WCAG AA
compliant and fully responsive.

DETAILED STEP-BY-STEP INSTRUCTIONS:

[Due to length, truncating - full prompt would be 3x longer with similar
detail level as recommendations widget above, covering all 10 sections:
1. Container setup
2. Header with provider name and close button
3. Service type toggle (on-site/virtual)
4. Date picker week strip with navigation
5. Time slot grid (morning/afternoon/evening sections)
6. Soft-hold timer with countdown
7. Lead capture form (conditional address field)
8. Validation and error handling
9. Book button with loading state
10. Confirmation panel with action buttons]

CODE EXAMPLES & CONSTRAINTS:

```html
<style>
  .scheduler-widget {
    max-width: 600px;
    background: white;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
  }

  .service-toggle {
    display: flex;
    background: var(--gray-100);
    border-radius: 10px;
    padding: 4px;
  }

  .slot-button {
    height: 48px;
    border: 2px solid var(--gray-300);
    border-radius: 8px;
    transition: all 200ms;
  }

  .slot-button[aria-pressed="true"] {
    background: var(--blue-600);
    color: white;
  }
</style>

<script>
  // Soft-hold timer
  let holdExpiresAt = Date.now() + (30 * 60 * 1000); // 30 minutes

  function updateTimer() {
    const remaining = holdExpiresAt - Date.now();
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    document.getElementById('timer').textContent =
      `${minutes}:${seconds.toString().padStart(2, '0')}`;

    if (remaining <= 0) {
      handleExpiration();
    }
  }

  setInterval(updateTimer, 1000);
</script>
```

DO NOT:
- Use React/Vue/Angular (vanilla JS only)
- Make real API calls (use console.log placeholders)
- Store sensitive data in localStorage

DO:
- Progressive form disclosure (show address only if on-site)
- Real-time email/phone validation
- Disable book button until form valid
- Show loading spinner during "booking"
- Handle all error states gracefully

SCOPE:
- CREATE: widgets/scheduler.html
- Self-contained, no dependencies
```

---

## 3. Provider Dashboard - Main Page

**Reference**: `/documentation/ux-design-dashboard-pages.md` (Section 1)

**Complexity**: Medium | **Time Estimate**: 60 minutes

### Complete Prompt

```
HIGH-LEVEL GOAL:
Create the main dashboard landing page for LocalFix.ai providers using React,
TypeScript, and Emotion (CSS-in-JS). Show KPI cards (revenue, CTR, leads,
booking rate), recent activity feed, quick actions, and upcoming appointments.
Fully responsive with mobile bottom navigation. Use design tokens from
design-tokens.json for all styling.

DETAILED STEP-BY-STEP INSTRUCTIONS:

1. Set up React component structure:
   - Create MainDashboard.tsx as main page component
   - Import design tokens: `import tokens from '../design-tokens.json'`
   - Create theme object with ThemeProvider wrapper
   - Import existing components: Button, Card, Badge from component library

2. Build page layout container:
   - Max width: 1440px, centered with auto margins
   - Padding: 32px desktop, 16px mobile
   - Background: gray.50 (from tokens)

3. Create page header section:
   - Display: flex, justify-content space-between
   - Left: "Dashboard" title (Inter Bold 32px, gray.900) + "Welcome back, {name}" subtitle
   - Right: Date range selector + Download PDF button
   - Border bottom: 1px solid gray.200
   - Padding bottom: 24px, margin bottom: 32px

4. Build KPI cards grid:
   - Grid: 4 columns desktop, 2 columns tablet, 1 column mobile
   - Gap: 16px
   - Use KPICard component (from component library)
   - Cards data:
     a) Revenue: Icon dollar-sign, value $4,250, trend +12%, label "Revenue"
     b) CTR: Icon bar-chart, value 42%, trend +8%, label "Click-Through Rate"
     c) Leads: Icon users, value 28, trend +15%, label "Total Leads"
     d) Booking Rate: Icon check-circle, value 85%, trend -3%, label "Booked"

5. Create two-column layout below KPIs:
   - Left column (60%): Recent activity feed
   - Right column (40%): Quick actions + Upcoming appointments
   - Gap: 24px
   - Stack vertically on mobile

6. Build Recent Activity Feed:
   - Card component with white background
   - Header: "Recent Activity" (Inter Semibold 18px)
   - Group items by date with section headers ("Today", "Yesterday")
   - Activity item structure:
     * Status icon (32px circle, colored by status)
     * Content (client name, service, time)
     * Action buttons (View, Confirm/Decline for pending)
   - Max height: 500px, overflow-y: auto
   - Footer: "View all activity" link (blue.600, center-aligned)

7. Status icons mapping:
   - New lead: Blue circle with inbox icon
   - Confirmed: Green circle with check icon
   - Pending: Amber circle with clock icon
   - Completed: Green circle with double-check icon

8. Create Quick Actions widget:
   - Card component, width 240px fixed
   - Title: "Quick Actions" (Inter Semibold 16px)
   - 4 action buttons (secondary style, full width):
     * "+ New lead"
     * "📅 View schedule"
     * "💬 Messages"
     * "📊 Reports"
   - Gap: 8px between buttons

9. Build Upcoming Appointments widget:
   - Card below quick actions
   - Title: "Upcoming" (Inter Semibold 16px)
   - Show next 3 appointments
   - Each appointment:
     * Time (Inter Semibold 14px)
     * Client name (Inter Medium 15px)
     * Service type (Inter Regular 13px, gray.500)
     * Location badge (on-site=blue, virtual=green)

10. Add alert banner (if compliance issue):
    - Background: amber.50, border amber.500
    - Icon: Warning triangle (24px, amber.600)
    - Message: "License expires in 30 days — Update now"
    - Link: "Update now" (amber.700, underlined)
    - Full width, margin top 24px

11. Implement responsive breakpoints:
    - Desktop (≥ 1024px): Full layout as described
    - Tablet (768px-1023px): KPIs 2 columns, activity feed full width
    - Mobile (< 768px): All single column, padding 16px

12. Add TypeScript interfaces:
    ```typescript
    interface KPIData {
      icon: ReactNode;
      value: string | number;
      label: string;
      trend: { value: number; direction: 'up' | 'down' | 'neutral' };
    }

    interface ActivityItem {
      id: string;
      type: 'new' | 'confirmed' | 'pending' | 'completed';
      primaryText: string;
      secondaryText: string;
      timestamp: string;
      actions?: { label: string; onClick: () => void }[];
    }
    ```

CODE EXAMPLES & CONSTRAINTS:

```tsx
import styled from '@emotion/styled';
import { theme } from '../styles/theme';
import { KPICard, Card, Button, Badge } from '../components';

const PageContainer = styled.div`
  max-width: ${theme.breakpoints.wide};
  margin: 0 auto;
  padding: ${theme.spacing[8]} ${theme.spacing[8]};
  background: ${theme.colors.neutral.gray[50]};

  @media (max-width: ${theme.breakpoints.mobile}) {
    padding: ${theme.spacing[4]};
  }
`;

const KPIGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: ${theme.spacing[4]};
  margin-bottom: ${theme.spacing[8]};

  @media (max-width: ${theme.breakpoints.desktop}) {
    grid-template-columns: repeat(2, 1fr);
  }

  @media (max-width: ${theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
  }
`;

export const MainDashboard: React.FC = () => {
  const kpiData: KPIData[] = [
    { icon: <DollarIcon />, value: '$4,250', label: 'Revenue',
      trend: { value: 12, direction: 'up' } },
    // ... other KPIs
  ];

  return (
    <PageContainer>
      <PageHeader />
      <KPIGrid>
        {kpiData.map(kpi => <KPICard key={kpi.label} {...kpi} />)}
      </KPIGrid>
      <TwoColumnLayout>
        <ActivityFeed />
        <Sidebar>
          <QuickActions />
          <UpcomingAppointments />
        </Sidebar>
      </TwoColumnLayout>
    </PageContainer>
  );
};
```

DO NOT:
- Use inline styles (use Emotion styled components)
- Fetch real data (use mock data constants)
- Create new color values (reference theme.colors.*)
- Hardcode pixel values (use theme.spacing.*)

DO:
- Reference design tokens for ALL styling
- Use existing components from library
- Add TypeScript types for all props
- Implement mobile-first responsive design
- Add ARIA labels for accessibility
- Use semantic HTML (main, section, article)

SCOPE:
- CREATE: src/features/dashboard/MainDashboard.tsx
- CREATE: src/features/dashboard/ActivityFeed.tsx
- CREATE: src/features/dashboard/QuickActions.tsx
- CREATE: src/features/dashboard/UpcomingAppointments.tsx
- IMPORT: KPICard, Card, Button, Badge from src/components/

DO NOT MODIFY:
- src/components/ (use existing components as-is)
- src/styles/theme.ts
- Any routing or API files
```

---

## 4. Leads Pipeline (Kanban Board)

**Reference**: `/documentation/ux-design-dashboard-pages.md` (Section 3)

**Complexity**: High | **Time Estimate**: 120 minutes

### Complete Prompt

```
HIGH-LEVEL GOAL:
Build the leads pipeline Kanban board for LocalFix.ai using React, TypeScript,
and react-beautiful-dnd for drag-and-drop. Show 6 columns: New, Held, Confirmed,
Booked, Completed, Lost. Each lead card shows client name, service type, badges,
date/time, and actions. Implement drag-drop validation (only certain transitions
allowed), optimistic UI updates, and mobile horizontal scroll with snap.

DETAILED STEP-BY-STEP INSTRUCTIONS:

1. Install dependencies:
   ```bash
   npm install react-beautiful-dnd @types/react-beautiful-dnd
   ```

2. Create LeadsPipeline.tsx component:
   - Import DragDropContext, Droppable, Draggable from react-beautiful-dnd
   - Set up state: `const [columns, setColumns] = useState<ColumnData[]>(mockData)`
   - Define column structure with ids, titles, and lead arrays

3. Column definitions and validation rules:
   - New (blue.600) → Can drop to: Held, Confirmed
   - Held (amber.500) → Can drop to: Confirmed, Lost
   - Confirmed (blue.600) → Can drop to: Booked, Lost
   - Booked (green.500) → Can drop to: Completed, Lost
   - Completed (green.600) → No drops allowed (read-only)
   - Lost (gray.500) → Collapsed by default, expandable

4. Build Kanban board container:
   - Display: flex, gap 16px
   - Overflow-x: auto on mobile
   - Scroll-snap-type: x mandatory (mobile)
   - Min-height: calc(100vh - 200px)

5. Create Kanban column component:
   - Width: calc(16.66% - 12px) for 6 columns, min-width 240px
   - Background: gray.50
   - Border-radius: 12px
   - Padding: 16px
   - Make droppable with react-beautiful-dnd

6. Column header:
   - Title (Inter Semibold 16px) + count badge (gray.200 bg)
   - Sticky positioning when column scrolls
   - Color-coded based on status

7. Build lead card component (draggable):
   - Background: white, border gray.200, rounded 10px
   - Padding: 16px
   - Shadow on hover: 0 2px 4px rgba(0,0,0,0.1)
   - Cursor: grab (dragging: grabbing)
   - Structure:
     * Client name (Inter Semibold 16px, gray.900)
     * Service type (Inter Medium 14px, gray.600)
     * Badge row (on-site/virtual, emergency)
     * Date/time or timer (Inter Regular 13px, gray.500)
     * Action button ("View" or "Confirm/Decline")

8. Special card types:
   - Held column: Show countdown timer (⏱️ 28:45) in amber.600
   - Completed column: Show revenue in green.600 ($425)
   - Emergency leads: Add red lightning bolt badge

9. Implement onDragEnd handler:
   ```typescript
   const onDragEnd = (result: DropResult) => {
     const { source, destination, draggableId } = result;

     // Validation
     if (!destination) return;
     if (!isValidTransition(source.droppableId, destination.droppableId)) {
       showErrorToast('Invalid lead status transition');
       return;
     }

     // Optimistic update
     const newColumns = moveCard(columns, source, destination);
     setColumns(newColumns);

     // API call (mock)
     updateLeadStatus(draggableId, destination.droppableId)
       .catch(() => {
         // Revert on error
         setColumns(columns);
         showErrorToast('Failed to update lead');
       });
   };
   ```

10. Add search and filter bar:
    - Search input: 320px width, icon left, placeholder "Search by name..."
    - Filter dropdown: Service type, date range, lead source checkboxes
    - Sort dropdown: Newest, Oldest, A-Z, Revenue

11. Collapsed Lost column:
    - Default: 60px width, vertical text
    - Expand button: Chevron left icon
    - Expanded: 240px width, shows lost leads with reason badges

12. Mobile adaptations:
    - Horizontal scroll with snap-scroll
    - Column width: 280px fixed
    - Swipe gestures for navigation
    - Bottom sheet for lead detail (not sidebar)

CODE EXAMPLES & CONSTRAINTS:

```tsx
import { DragDropContext, Droppable, Draggable, DropResult } from 'react-beautiful-dnd';

interface Lead {
  id: string;
  clientName: string;
  serviceType: string;
  date: string;
  time?: string;
  isOnSite: boolean;
  isEmergency: boolean;
  holdExpiresAt?: number; // Unix timestamp
  revenue?: number;
}

interface Column {
  id: 'new' | 'held' | 'confirmed' | 'booked' | 'completed' | 'lost';
  title: string;
  leads: Lead[];
  color: string;
}

const validTransitions: Record<string, string[]> = {
  'new': ['held', 'confirmed'],
  'held': ['confirmed', 'lost'],
  'confirmed': ['booked', 'lost'],
  'booked': ['completed', 'lost'],
  'completed': [],
  'lost': []
};

export const LeadsPipeline: React.FC = () => {
  const [columns, setColumns] = useState<Column[]>(mockColumns);

  const onDragEnd = (result: DropResult) => {
    // Implementation
  };

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <Board>
        {columns.map(column => (
          <Droppable droppableId={column.id} key={column.id}>
            {(provided, snapshot) => (
              <Column
                ref={provided.innerRef}
                {...provided.droppableProps}
                isDraggingOver={snapshot.isDraggingOver}>
                <ColumnHeader>
                  {column.title}
                  <Badge>{column.leads.length}</Badge>
                </ColumnHeader>
                {column.leads.map((lead, index) => (
                  <Draggable draggableId={lead.id} index={index} key={lead.id}>
                    {(provided, snapshot) => (
                      <LeadCard
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        isDragging={snapshot.isDragging}>
                        {/* Lead content */}
                      </LeadCard>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </Column>
            )}
          </Droppable>
        ))}
      </Board>
    </DragDropContext>
  );
};
```

DO NOT:
- Allow invalid status transitions
- Make real API calls (use console.log)
- Modify leads in Completed/Lost without permission

DO:
- Validate all drag-drop transitions
- Show visual feedback during drag (highlight drop zone)
- Implement optimistic UI updates
- Add error handling with toast notifications
- Use color-coding consistently (match design tokens)

SCOPE:
- CREATE: src/features/leads/LeadsPipeline.tsx
- CREATE: src/features/leads/LeadCard.tsx
- CREATE: src/features/leads/hooks/useDragDrop.ts
- IMPORT: Badge, Button, Modal from src/components/
```

---

## 5. Quick Component Generations

For individual components, use these short-form prompts:

### Button Component
```
Create a reusable Button component in React + TypeScript + Emotion with 4 variants
(primary, secondary, tertiary, danger), 3 sizes (sm, md, lg), loading state,
disabled state, and optional icon. Reference design-tokens.json for all colors
and spacing. Include proper TypeScript types and accessibility (ARIA labels,
focus states). Export as default.
```

### Input Component
```
Build Input component with label, hint text, error message, success state, optional
icon (left/right), and validation. Use Emotion styled-components. Support text,
email, tel types. Height 40px desktop, 44px mobile. Reference design tokens.
Include TypeScript interface for props. WCAG AA compliant with aria-invalid,
aria-describedby.
```

### Modal Component
```
Create Modal component with backdrop overlay, close button, header, body, footer
sections. Center on screen, max-width 500px. Focus trap (keep focus inside).
Escape key closes. ARIA: role="dialog", aria-modal="true". Animation: fadeIn +
scaleUp 200ms. Use Emotion + React Portal. TypeScript types for size variants
(sm, md, lg).
```

---

## Tips for Better AI-Generated UI

### 1. Always Provide Context
```
❌ "Create a button"
✅ "Create a reusable Button component for LocalFix.ai provider dashboard
   using React + TypeScript + Emotion. Reference design-tokens.json for
   colors. Include primary/secondary variants and loading state."
```

### 2. Specify Constraints Explicitly
```
Include a section:
DO NOT:
- Use external fonts
- Add arbitrary colors
- Ignore mobile breakpoints

DO:
- Reference design tokens
- Add ARIA labels
- Implement mobile-first
```

### 3. Request Incremental Iterations
```
First prompt: "Create basic structure and layout"
Second prompt: "Add interaction states (hover, focus, disabled)"
Third prompt: "Implement accessibility (ARIA, keyboard nav)"
Fourth prompt: "Add error handling and edge cases"
```

### 4. Validate Against Specs
After generation:
1. Check colors match design-tokens.json
2. Verify spacing uses token scale (no arbitrary px values)
3. Test keyboard navigation
4. Run color contrast checker
5. Test on mobile device/emulator

---

## Troubleshooting Common AI Issues

| Issue | Solution |
|-------|----------|
| Colors don't match design | Add explicit hex codes in prompt with "MUST use #2D6AE3 for primary blue" |
| Spacing inconsistent | Specify "Use 4px base unit: 4, 8, 12, 16, 24, 32 ONLY" |
| Missing mobile responsive | Add "Mobile-first: write base styles for 375px, then @media min-width for larger" |
| Poor accessibility | List specific requirements: "Include aria-label, aria-pressed, role, keyboard events" |
| Hover on mobile | Specify "Use @media (hover: hover) for hover effects, touch devices use :active only" |
| Wrong framework | Start prompt with "Using React 18, TypeScript 5, Emotion 11..." |

---

**Last Updated**: 2025-10-22
**Version**: 1.0

For questions or improvements to these prompts, refer to `/documentation/ux-design-system-overview.md`.
