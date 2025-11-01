# Provider Dashboard Page Designs & Wireframes

**Purpose**: Detailed specifications for all provider dashboard pages
**User Roles**: Owner/Admin, Dispatcher, Tech
**Status**: Production-ready wireframes

---

## Table of Contents
1. [Main Dashboard (Overview)](#1-main-dashboard)
2. [Schedule View](#2-schedule-view)
3. [Leads Pipeline](#3-leads-pipeline)
4. [Analytics Dashboard](#4-analytics-dashboard)
5. [Billing Interface](#5-billing-interface)
6. [Settings Pages](#6-settings-pages)

---

## 1. Main Dashboard (Overview)

### Purpose
Landing page showing at-a-glance metrics, recent activity, and quick actions.

### Layout (Desktop 1440px)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Dashboard                         🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ 🏠 Dashboard│  ┌─ Page Header ──────────────────────────────────────┐   │
│            │  │  Dashboard                          Oct 20-27, 2025  │   │
│ 📅 Schedule │  │  Welcome back, John!                [Download PDF] │   │
│            │  └──────────────────────────────────────────────────────┘   │
│ 📬 Leads   │                                                              │
│  (4 new)   │  ┌─ KPI Cards Grid (4 columns) ──────────────────────┐   │
│            │  │                                                      │   │
│ 📊 Analytics│  │ ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐          │   │
│            │  │ │ 💰   │  │ 📈   │  │ 👤   │  │ ✅   │          │   │
│ 💳 Billing │  │ │$4,250│  │ 42%  │  │  28  │  │ 85%  │          │   │
│            │  │ │Revenue│  │ CTR  │  │Leads │  │Booked│          │   │
│ ──────────│  │ │↗️+12%│  │↗️+8% │  │↗️+15%│  │↘️-3% │          │   │
│            │  │ └──────┘  └──────┘  └──────┘  └──────┘          │   │
│ ⚙️ Settings│  │                                                      │   │
│            │  └──────────────────────────────────────────────────────┘   │
│ ❓ Help    │                                                              │
│            │  ┌─ Recent Activity (60% width) ──┐ ┌─ Quick Actions ─┐   │
│ 🚪 Sign Out│  │                                  │ │                 │   │
│            │  │ Today                            │ │ [+ New lead]    │   │
└────────────│  │ ─────────────────────────────── │ │                 │   │
   (240px)   │  │ 🔵 New lead from ChatGPT        │ │ [📅 View sched.] │   │
             │  │    Sarah M. • Plumbing • 2:00 PM │ │                 │   │
             │  │    2 minutes ago           [View]│ │ [💬 Messages]   │   │
             │  │                                  │ │                 │   │
             │  │ 🟢 Appointment confirmed        │ │ [📊 Reports]    │   │
             │  │    ABC Electrical • 10/23 9am   │ │                 │   │
             │  │    15 minutes ago         [View]│ └─────────────────┘   │
             │  │                                  │                       │
             │  │ 🟡 Pending confirmation         │ ┌─ Upcoming ────┐   │
             │  │    Mike P. • HVAC • Emergency   │ │                 │   │
             │  │    1 hour ago  [Confirm][Decline]│ │ Today 2:00 PM   │   │
             │  │                                  │ │ Sarah M.        │   │
             │  │ Yesterday                        │ │ Plumbing        │   │
             │  │ ─────────────────────────────── │ │ On-site         │   │
             │  │ 🟢 Job completed                │ │                 │   │
             │  │    Lisa K. • Electrical         │ │ Wed 10:00 AM    │   │
             │  │    $425 revenue         [Details]│ │ John D.         │   │
             │  │                                  │ │ Electrical      │   │
             │  │ [View all activity]              │ │ Virtual         │   │
             │  └──────────────────────────────────┘ └─────────────────┘   │
             │                                                              │
             │  ┌─ Alerts & Notifications ────────────────────────────┐   │
             │  │ ⚠️ License expires in 30 days — Update now          │   │
             │  └──────────────────────────────────────────────────────┘   │
             │                                                              │
             └──────────────────────────────────────────────────────────────┘
```

### Specifications

#### Page Header
```
Height: 80px
Padding: 24px 32px
Border Bottom: 1px solid gray.200
Background: white

Title:
- Font: Inter Bold, 32px
- Color: gray.900
- Margin Bottom: 8px

Subtitle:
- Font: Inter Regular, 16px
- Color: gray.500

Date Range Selector:
- Display: Inline-flex
- Background: gray.100
- Border: 1px solid gray.300
- Border Radius: 8px
- Padding: 8px 12px
- Font: Inter Medium, 14px
- Icon: Calendar (16px, gray.500)

Action Button:
- Secondary button style
- Icon + Text: "Download PDF"
```

#### KPI Cards Grid
```
Display: Grid
Grid Template Columns: repeat(4, 1fr)
Gap: 16px
Margin Bottom: 32px

Each KPI Card:
- Uses KPICard component from component library
- Icons:
  - Revenue: Dollar sign in circle
  - CTR: Bar chart rising
  - Leads: User icon
  - Booking Rate: Checkmark shield

Metrics:
- Revenue: Dollar amount, trend vs. last period
- Click-Through Rate: Percentage, target 40%
- Total Leads: Count, new this week
- Booking Success: Percentage, target 85%

Responsive (< 1024px):
- Grid: repeat(2, 1fr)

Responsive (< 768px):
- Grid: 1fr (stacked)
```

#### Recent Activity Feed
```
Background: white
Border: 1px solid gray.200
Border Radius: 12px
Padding: 24px
Min Height: 400px
Flex: 1 1 60%

Date Section Header:
- Font: Inter Semibold, 14px
- Color: gray.900
- Text Transform: None
- Margin: 16px 0 12px 0
- Border Bottom: 1px solid gray.100

Activity Item:
- Display: Flex
- Gap: 16px
- Padding: 16px
- Border Radius: 8px
- Transition: background 150ms
- Hover: background gray.50

Status Icon (left):
- Size: 32px circle
- Background: Status color at 10% opacity
- Icon: 16px, status color
- States:
  - New (blue): Inbox icon
  - Confirmed (green): Check icon
  - Pending (amber): Clock icon
  - Completed (green): Check double icon
  - Lost/Cancelled (red): X icon

Content (middle):
- Primary Text: Inter Semibold, 15px, gray.900
- Secondary Text: Inter Regular, 14px, gray.500
- Timestamp: Inter Regular, 13px, gray.400
- Flex: 1

Actions (right):
- Primary: [View] button (tertiary style)
- Conditional: [Confirm] [Decline] (for pending items)
- Vertical stack if multiple actions

Footer Link:
- Font: Inter Medium, 14px
- Color: blue.600
- Padding: 12px
- Text Align: Center
- Border Top: 1px solid gray.100
```

#### Quick Actions Card
```
Background: white
Border: 1px solid gray.200
Border Radius: 12px
Padding: 20px
Width: 240px
Flex: 0 0 auto

Title:
- Font: Inter Semibold, 16px
- Color: gray.900
- Margin Bottom: 16px

Action Buttons:
- Full width
- Secondary button style
- Icon + Text
- Margin: 8px 0
- Icons:
  - New lead: Plus icon
  - View schedule: Calendar icon
  - Messages: Chat icon
  - Reports: Document icon
```

#### Upcoming Appointments Widget
```
Background: white
Border: 1px solid gray.200
Border Radius: 12px
Padding: 20px
Width: 240px
Margin Top: 16px

Title:
- Font: Inter Semibold, 16px
- Color: gray.900
- Margin Bottom: 16px

Appointment Item:
- Padding: 12px 0
- Border Bottom: 1px solid gray.100 (except last)

Time:
- Font: Inter Semibold, 14px
- Color: gray.900

Client Name:
- Font: Inter Medium, 15px
- Color: gray.700
- Margin: 4px 0

Service Type:
- Font: Inter Regular, 13px
- Color: gray.500

Location Badge:
- On-site: blue.600 bg, white text
- Virtual: green.600 bg, white text
- Size: xs badge
```

#### Alert Banner (Compliance Warning)
```
Background: amber.50
Border: 1px solid amber.500
Border Radius: 10px
Padding: 16px 20px
Display: Flex
Align Items: Center
Gap: 12px
Margin Top: 24px

Icon:
- Warning triangle
- Size: 24px
- Color: amber.600

Message:
- Font: Inter Medium, 14px
- Color: amber.900
- Flex: 1

Action Link:
- Font: Inter Semibold, 14px
- Color: amber.700
- Text Decoration: Underline
```

---

## 2. Schedule View

### Purpose
Calendar interface for viewing and managing appointments, handling conflicts, and setting availability.

### Layout (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Schedule                          🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ [Nav Menu] │  ┌─ Page Header & Controls ────────────────────────────┐   │
│            │  │  Schedule                                             │   │
│            │  │                                                       │   │
│            │  │  [Day][Week][Month]  < Oct 20-27 >  [Today]         │   │
│            │  │                                                       │   │
│            │  │  [+ New appointment]  [Set availability]  [Filters▾] │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Week View Calendar ─────────────────────────────────┐   │
│            │  │        Mon 21   Tue 22   Wed 23   Thu 24   Fri 25  │   │
│            │  │ ───────────────────────────────────────────────────── │   │
│            │  │ 8am    ─────    ─────    ─────    ─────    ─────    │   │
│            │  │                                                       │   │
│            │  │ 9am    ┌─────┐  ─────    ┌─────┐  ─────    ─────    │   │
│            │  │        │Sarah│           │Mike │                     │   │
│            │  │        │M.   │           │P.   │                     │   │
│            │  │ 10am   │Plumb│  ┌─────┐ │HVAC │  ┌─────┐  ─────    │   │
│            │  │        └─────┘  │Lisa │ └─────┘  │John │           │   │
│            │  │                  │K.   │           │D.   │           │   │
│            │  │ 11am   ─────    │Elect│  ─────    │Elect│  ┌─────┐ │   │
│            │  │                  └─────┘           └─────┘  │Tom B│ │   │
│            │  │ 12pm   LUNCH    LUNCH    LUNCH    LUNCH    │Roof │ │   │
│            │  │                                              └─────┘ │   │
│            │  │ 1pm    ─────    ─────    ─────    ─────    ─────    │   │
│            │  │                                                       │   │
│            │  │ 2pm    ┌─────┐  ─────    🟡HELD   ─────    ─────    │   │
│            │  │        │Amy  │           [28:15]                     │   │
│            │  │        │S.   │                                       │   │
│            │  │ 3pm    │Floor│  ─────    ─────    ─────    ─────    │   │
│            │  │        └─────┘                                       │   │
│            │  │ 4pm    ─────    ─────    ─────    ─────    ─────    │   │
│            │  │                                                       │   │
│            │  │ 5pm    ─────    ─────    ─────    ─────    ─────    │   │
│            │  │                                                       │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Legend ───────────────────────────────────────────┐   │
│            │  │ 🟢 Confirmed  🟡 Held  🔵 New  🔴 Conflict  ⚪ Blocked│   │
│            │  └─────────────────────────────────────────────────────┘   │
│            │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘

Click appointment → Detail Panel (Right Sidebar):
┌─ Appointment Details ────────────────┐
│ [×] Close                             │
│                                       │
│ Sarah M.                              │
│ Plumbing • On-site                    │
│                                       │
│ 📅 Mon, Oct 21 • 9:00-10:00 AM      │
│ 📍 123 Main St, SLC UT 84101        │
│ 📧 sarah.m@email.com                 │
│ 📞 (801) 555-0123                    │
│                                       │
│ Project Summary:                      │
│ Kitchen sink leak, needs urgent      │
│ repair. Available mornings.          │
│                                       │
│ Status: 🟢 Confirmed                 │
│ Lead ID: #LF-2847                    │
│ Revenue: $0 (estimate pending)       │
│                                       │
│ ┌─ Actions ────────────────────┐    │
│ │ [Assign to tech ▾]           │    │
│ │                              │    │
│ │ [✅ Mark as completed]       │    │
│ │ [📝 Add notes]               │    │
│ │ [📧 Message client]          │    │
│ │ [🔄 Reschedule]              │    │
│ │ [❌ Cancel appointment]      │    │
│ └──────────────────────────────┘    │
│                                       │
│ Timeline:                             │
│ ─────────────────────────────────   │
│ 2 days ago: Lead captured            │
│ 1 day ago: Confirmed by provider     │
│ 1 day ago: Reminder sent             │
│                                       │
└───────────────────────────────────────┘
```

### Specifications

#### View Switcher (Day/Week/Month)
```
Display: Inline-flex
Gap: 0
Border: 2px solid gray.300
Border Radius: 8px
Overflow: hidden

Each Button:
- Height: 36px
- Padding: 8px 16px
- Font: Inter Medium, 14px
- Background: white (unselected), blue.600 (selected)
- Color: gray.700 (unselected), white (selected)
- Border Right: 1px solid gray.300 (except last)
- Transition: all 150ms

ARIA: role="radiogroup"
```

#### Date Navigation
```
Display: Flex
Align Items: Center
Gap: 12px

Current Range:
- Font: Inter Semibold, 18px
- Color: gray.900
- Min Width: 180px
- Text Align: Center

Prev/Next Buttons:
- Size: 36px circle
- Border: 2px solid gray.300
- Icon: Chevron left/right, 16px
- Hover: border blue.600, bg blue.50

Today Button:
- Secondary button style
- Quick return to current date
```

#### Calendar Grid (Week View)
```
Display: Grid
Grid Template Columns: 80px repeat(7, 1fr) [for day headers]
Grid Template Rows: 40px repeat(auto, 60px) [for time slots]
Border: 1px solid gray.200
Border Radius: 12px
Background: white

Time Column (left):
- Width: 80px
- Font: Inter Medium, 13px
- Color: gray.500
- Text Align: Right
- Padding Right: 12px
- Border Right: 2px solid gray.200

Day Header:
- Height: 40px
- Font: Inter Semibold, 14px
- Color: gray.900
- Text Align: Center
- Border Bottom: 2px solid gray.200
- Today: blue.600 color, blue.50 background

Time Slot:
- Height: 60px (30-min slots)
- Border Bottom: 1px solid gray.100
- Border Right: 1px solid gray.100
- Hover: background blue.50 (if available)
- Click: Opens "New appointment" modal
```

#### Appointment Block
```
Position: Absolute (within time slot)
Height: Calculated by duration (60px = 30 min)
Width: calc(100% - 8px)
Margin: 4px
Border Radius: 6px
Padding: 8px
Cursor: pointer
Box Shadow: 0 1px 3px rgba(0,0,0,0.1)
Transition: all 150ms

Color Coding (left border 4px):
- Confirmed: green.500
- Held: amber.500
- New: blue.500
- Conflict: red.500
- Blocked: gray.400

Content:
- Client Name: Inter Semibold, 14px, gray.900
- Service: Inter Regular, 12px, gray.600
- Time: Inter Medium, 11px, gray.500
- Truncate: ellipsis if too long

Hover:
- Transform: scale(1.02)
- Box Shadow: 0 4px 6px rgba(0,0,0,0.1)
- Z-Index: 10

States:
- Draggable: cursor grab → grabbing
- Resizable: bottom edge has 4px handle
```

#### Held Slot Indicator
```
Background: amber.100
Border: 2px dashed amber.500
Display: Flex
Flex Direction: Column
Align Items: Center
Justify Content: Center

Icon: Clock, 20px, amber.600

Timer Text:
- Font: Inter Bold, 16px
- Color: amber.800
- Format: "MM:SS"

Label:
- Font: Inter Medium, 11px
- Color: amber.700
- Text: "HELD"
```

#### Appointment Detail Panel
```
Position: Fixed
Right: 0
Top: 64px (below header)
Width: 400px
Height: calc(100vh - 64px)
Background: white
Border Left: 1px solid gray.200
Box Shadow: -4px 0 6px rgba(0,0,0,0.1)
Z-Index: 100
Padding: 24px
Overflow-Y: Auto

Animation: slideInRight 250ms ease-out

Close Button:
- Top right
- Icon button style
- 32px circle

Client Info Section:
- Name: Inter Bold, 24px
- Service: Inter Medium, 16px, gray.600
- Badges: on-site/virtual, emergency
- Margin Bottom: 24px

Detail Rows:
- Icon + Text pairs
- Font: Inter Regular, 14px
- Color: gray.700
- Line Height: 24px
- Gap: 12px

Status Badge:
- Uses Badge component
- Margin: 16px 0

Actions Grid:
- Display: Grid
- Grid Template Columns: 1fr 1fr
- Gap: 12px
- Margin: 24px 0

Primary Actions:
- Full width buttons
- Grid Column: 1 / -1

Timeline:
- Border Top: 1px solid gray.200
- Padding Top: 20px
- Margin Top: 20px
- Font: Inter Regular, 13px
- Color: gray.600
- List style: dotted line connector
```

#### Filters Dropdown
```
Trigger: Secondary button with chevron
Width: 280px dropdown
Border Radius: 10px
Box Shadow: 0 10px 15px rgba(0,0,0,0.1)
Padding: 16px

Filter Groups:
1. Status: Checkboxes for Confirmed, Pending, Held, etc.
2. Service Type: Checkboxes for Plumbing, Electrical, HVAC, etc.
3. Tech Assignment: Dropdown or checkboxes for techs
4. Date Range: Custom range picker

Apply Button: Primary, full width at bottom
Reset Link: Tertiary, bottom left
```

---

## 3. Leads Pipeline

### Purpose
Kanban board for managing leads through stages: New, Held, Confirmed, Booked, Completed, Lost.

### Layout (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Leads                             🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ [Nav Menu] │  ┌─ Page Header ────────────────────────────────────────┐   │
│            │  │  Leads Pipeline                                        │   │
│            │  │  [Search leads...]  [Filter▾]  [Sort: Newest]  [+New]│   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Kanban Board ───────────────────────────────────────┐   │
│            │  │                                                        │   │
│            │  │ ┌──New──┐ ┌──Held─┐ ┌─Confirm┐ ┌─Booked┐ ┌Complete┐│   │
│            │  │ │(4)     │ │(2)    │ │(3)     │ │(8)    │ │(12)    ││   │
│            │  │ │────────│ │───────│ │────────│ │───────│ │────────││   │
│            │  │ │        │ │       │ │        │ │       │ │        ││   │
│            │  │ │┌──────┐│ │┌─────┐│ │┌──────┐│ │┌─────┐│ │┌──────┐││   │
│            │  │ ││Sarah ││ ││Mike ││ ││Lisa  ││ ││John ││ ││Amy   │││   │
│            │  │ ││M.    ││ ││P.   ││ ││K.    ││ ││D.   ││ ││S.    │││   │
│            │  │ ││      ││ ││     ││ ││      ││ ││     ││ ││      │││   │
│            │  │ ││Plumb ││ ││HVAC ││ ││Elect ││ ││Elect││ ││Floor │││   │
│            │  │ ││On-site│ ││Emerg││ ││Virtl ││ ││On-s ││ ││On-s  │││   │
│            │  │ ││      ││ ││     ││ ││      ││ ││     ││ ││      │││   │
│            │  │ ││10/21 ││ ││⏱️28m││ ││10/23 ││ ││10/24││ ││10/15 │││   │
│            │  │ ││9am   ││ ││     ││ ││10am  ││ ││2pm  ││ ││Done  │││   │
│            │  │ ││      ││ ││     ││ ││      ││ ││     ││ ││$425  │││   │
│            │  │ ││[View]││ ││[View││ ││[View]││ ││[View││ ││      │││   │
│            │  │ │└──────┘│ │└─────┘│ │└──────┘│ │└─────┘│ │└──────┘││   │
│            │  │ │        │ │       │ │        │ │       │ │        ││   │
│            │  │ │┌──────┐│ │┌─────┐│ │┌──────┐│ │┌─────┐│ │┌──────┐││   │
│            │  │ ││Tom B.││ ││Jane ││ ││Mark  ││ ││Kate ││ ││Bob   │││   │
│            │  │ ││Roof  ││ ││W.   ││ ││R.    ││ ││L.   ││ ││M.    │││   │
│            │  │ │└──────┘│ │└─────┘│ │└──────┘│ │└─────┘│ │└──────┘││   │
│            │  │ │        │ │       │ │        │ │       │ │[+more]││   │
│            │  │ │[+more] │ │       │ │        │ │[+more]│ │        ││   │
│            │  │ └────────┘ └───────┘ └────────┘ └───────┘ └────────┘│   │
│            │  │                                              ┌─Lost─┐│   │
│            │  │                                              │(3)   ││   │
│            │  │                                              │──────││   │
│            │  │                                              │[View]││   │
│            │  │                                              └──────┘│   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘
```

### Specifications

#### Kanban Column
```
Width: calc(16.66% - 12px) for 6 columns
Min Width: 240px
Background: gray.50
Border Radius: 12px
Padding: 16px
Height: calc(100vh - 220px)
Display: Flex
Flex Direction: Column

Column Header:
- Display: Flex
- Justify Content: Space-between
- Align Items: Center
- Margin Bottom: 16px
- Font: Inter Semibold, 16px
- Color: gray.900

Count Badge:
- Background: gray.200
- Color: gray.700
- Border Radius: 12px
- Padding: 2px 8px
- Font: Inter Bold, 13px

Column Body:
- Flex: 1
- Overflow-Y: Auto
- Display: Flex
- Flex Direction: Column
- Gap: 12px
- Padding Bottom: 8px

Scrollbar Styling:
- Width: 6px
- Track: transparent
- Thumb: gray.300, border-radius 3px
- Thumb Hover: gray.400
```

#### Lead Card
```
Background: white
Border: 1px solid gray.200
Border Radius: 10px
Padding: 16px
Box Shadow: 0 1px 3px rgba(0,0,0,0.05)
Cursor: grab
Transition: all 150ms

Dragging State:
- Cursor: grabbing
- Opacity: 0.5
- Box Shadow: 0 4px 6px rgba(0,0,0,0.15)

Hover:
- Border: 1px solid blue.300
- Box Shadow: 0 2px 4px rgba(0,0,0,0.1)

Client Name:
- Font: Inter Semibold, 16px
- Color: gray.900
- Margin Bottom: 4px

Service Type:
- Font: Inter Medium, 14px
- Color: gray.600
- Margin Bottom: 8px

Badge Row:
- Display: Flex
- Gap: 6px
- Flex Wrap: wrap
- Margin Bottom: 12px
- Badges: on-site/virtual, emergency, etc.

Date/Time:
- Font: Inter Regular, 13px
- Color: gray.500
- Icon: Calendar, 14px
- Display: Flex, align-items center, gap 6px

Hold Timer (for Held column only):
- Font: Inter Bold, 14px
- Color: amber.600
- Icon: Clock
- Display: Flex, align-items center, gap 4px
- Animation: pulse if < 5 min

Revenue (for Completed column):
- Font: Inter Semibold, 16px
- Color: green.600
- Margin Top: 8px

Action Button:
- Tertiary button style
- Full width
- Text: "View" or "Confirm/Decline"
- Margin Top: 12px

ARIA:
- role="button"
- aria-grabbed="false" | "true"
- aria-describedby="lead-{id}-details"
```

#### Drag and Drop Behavior
```
Draggable: All cards in columns (except Completed/Lost without permissions)

Drop Zones:
- Highlight column on drag-over (blue.100 background)
- Show placeholder in drop position (dashed border)

Valid Transitions:
- New → Held, Confirmed
- Held → Confirmed, Lost
- Confirmed → Booked, Lost
- Booked → Completed, Lost
- Completed → (cannot move)
- Lost → (cannot move)

Invalid Drop:
- Show error toast
- Return card to original position
- Animation: shake

On Drop Success:
- API call to update lead status
- Optimistic UI update
- Toast confirmation
- Update column counts
```

#### Search & Filter Bar
```
Search Input:
- Width: 320px
- Icon: Search (left), 16px, gray.400
- Placeholder: "Search by name, service, or ID..."
- Real-time filtering (debounced 300ms)

Filter Dropdown:
- Width: 280px
- Categories:
  - Service Type (checkboxes)
  - Date Range (picker)
  - Lead Source (ChatGPT, Manual, etc.)
  - Emergency (toggle)
- Apply button at bottom

Sort Dropdown:
- Options: Newest, Oldest, A-Z, Revenue
- Icon changes based on selection
```

#### Add New Lead Button
```
Primary button style
Icon: Plus
Text: "New lead"
Position: Top right
Opens modal: Manual lead entry form

Form Fields:
- Client name *
- Email *
- Phone *
- Service type * (dropdown)
- Preferred date/time (scheduler widget)
- Address (for on-site)
- Project notes (textarea)
- Emergency toggle
```

#### Lost Column (Collapsed)
```
Default State: Minimized (just header visible)
Width: 60px (collapsed)
Background: gray.100
Border: 1px dashed gray.300

Header:
- Writing-mode: vertical-rl
- Font: Inter Semibold, 14px
- Color: gray.500
- Count badge inline

Expand Button:
- Icon: Chevron left
- Size: 32px
- Position: Absolute, right side
- Hover: blue.600

Expanded State:
- Width: 240px
- Shows lost lead cards
- Reason badges (No response, Out of area, Price, etc.)
- Restore action available (moves to New)
```

---

## 4. Analytics Dashboard

### Purpose
Data visualization for business metrics, performance tracking, and insights.

### Layout (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Analytics                         🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ [Nav Menu] │  ┌─ Page Header ────────────────────────────────────────┐   │
│            │  │  Analytics                                             │   │
│            │  │  [Last 7 days ▾]  [Compare to: Previous period ▾]    │   │
│            │  │  [Export report]                                       │   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Summary KPIs (4-col grid) ─────────────────────────┐   │
│            │  │ [Impressions] [CTR] [Bookings] [Revenue]             │   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Chart: Leads Funnel ─────────────┐ ┌─ Booking Rate ─┐   │
│            │  │                                     │ │                 │   │
│            │  │ 1,240 Impressions                  │ │   ┌─────────┐   │   │
│            │  │   ↓ 42% CTR                        │ │   │         │   │   │
│            │  │ 521 Clicks                         │ │   │   85%   │   │   │
│            │  │   ↓ 53% Held                       │ │   │         │   │   │
│            │  │ 276 Held                           │ │   │ TARGET  │   │   │
│            │  │   ↓ 91% Confirmed                  │ │   │  85%    │   │   │
│            │  │ 251 Confirmed                      │ │   └─────────┘   │   │
│            │  │   ↓ 98% Booked                     │ │                 │   │
│            │  │ 246 Booked                         │ │ 🟢 On target    │   │
│            │  │   ↓ 96% Completed                  │ │                 │   │
│            │  │ 236 Completed                      │ │ Avg response:   │   │
│            │  │                                     │ │ 4.5 minutes     │   │
│            │  └─────────────────────────────────────┘ └─────────────────┘   │
│            │                                                              │
│            │  ┌─ Chart: Revenue Over Time ────────────────────────────┐   │
│            │  │                                                         │   │
│            │  │  $5K ─                                            ●─●  │   │
│            │  │       │                                      ●─●─○     │   │
│            │  │  $4K ─                              ●─●─●─●─○           │   │
│            │  │       │                      ●─●─●─○                   │   │
│            │  │  $3K ─                ●─●─●─○                          │   │
│            │  │       │          ●─●─○                                 │   │
│            │  │  $2K ─      ●─●─○                                      │   │
│            │  │       │ ●─●─○                                          │   │
│            │  │  $1K ─○                                                │   │
│            │  │       └────────────────────────────────────────────    │   │
│            │  │       Week1 Week2 Week3 Week4 Week5 Week6 Week7       │   │
│            │  │                                                         │   │
│            │  └─────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Service Type Breakdown ──┐ ┌─ Lead Source ──────────┐   │
│            │  │                            │ │                         │   │
│            │  │ Plumbing    38% ████████  │ │ ChatGPT    92% ███████ │   │
│            │  │ Electrical  24% ██████    │ │ Manual      8% ██      │   │
│            │  │ HVAC        19% █████     │ │                         │   │
│            │  │ Roofing     12% ███       │ │ Top ZIP codes:          │   │
│            │  │ Flooring     7% ██        │ │ 84101 - 45 leads       │   │
│            │  │                            │ │ 84105 - 32 leads       │   │
│            │  └────────────────────────────┘ │ 84111 - 28 leads       │   │
│            │                                  └─────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Table: Performance by Service Type ─────────────────┐   │
│            │  │ Service  │ Impress │ CTR  │ Bookings │ Revenue │ Avg │   │
│            │  │──────────┼─────────┼──────┼──────────┼─────────┼─────│   │
│            │  │ Plumbing │ 472     │ 44% │ 93       │ $6,420  │ $69 │   │
│            │  │ Electric │ 298     │ 41% │ 60       │ $4,980  │ $83 │   │
│            │  │ HVAC     │ 235     │ 39% │ 47       │ $7,520  │$160 │   │
│            │  │ Roofing  │ 149     │ 38% │ 29       │ $4,640  │$160 │   │
│            │  │ Flooring │  86     │ 35% │ 17       │ $2,210  │$130 │   │
│            │  └─────────────────────────────────────────────────────────┘   │
│            │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘
```

### Specifications

#### Date Range Selector
```
Component: Dropdown button
Width: 200px
Options:
- Today
- Last 7 days (default)
- Last 30 days
- Last 90 days
- Month to date
- Year to date
- Custom range (opens date picker modal)

Compare Toggle:
- Switch component
- Options: Previous period, Same period last year, None
- Adds comparison line to charts in gray.400
```

#### Leads Funnel Chart
```
Type: Vertical funnel (stacked bars with percentages)
Height: 400px
Colors: Sequential blues (lightest to darkest)

Each Stage:
- Rectangle width: proportional to count
- Label: Stage name + count
- Percentage: conversion from previous stage
- Font: Inter Semibold, 16px (count), 14px (percentage)
- Color: white text on blue background
- Hover: Tooltip with detailed breakdown

Drop-off Highlighting:
- If conversion < threshold (e.g., <80%), show in amber.500
- Add warning icon with insights
```

#### Booking Rate Gauge
```
Type: Circular progress indicator (donut chart)
Size: 180px diameter
Thickness: 20px
Colors: green.500 (on/above target), amber.500 (warning), red.500 (below)

Center Display:
- Large percentage: Inter Bold, 48px
- Label "Booking Rate": Inter Regular, 14px
- Target indicator: dashed line at 85%

Supporting Metrics:
- Avg response time
- SLA compliance percentage
- Font: Inter Medium, 14px, gray.600
```

#### Revenue Over Time (Line Chart)
```
Library: Recharts
Height: 320px
Type: Line chart with area fill
Colors: blue.600 (line), blue.50 (area fill)

X-Axis:
- Labels: Week numbers or dates
- Font: Inter Regular, 12px, gray.500
- Tick Count: 7 (one per visible data point)

Y-Axis:
- Format: Currency ($K abbreviated)
- Font: Inter Regular, 12px, gray.500
- Grid Lines: Horizontal, dashed, gray.200

Data Points:
- Circles: 6px radius, blue.600 fill
- Hover: Scale to 8px, show tooltip

Tooltip:
- Background: white
- Border: 1px solid gray.200
- Box Shadow: 0 4px 6px rgba(0,0,0,0.1)
- Padding: 12px
- Font: Inter Medium, 13px
- Format: "Week 3: $4,250 (+12% vs. previous)"

Legend:
- Position: Top right
- Current period (solid blue)
- Comparison period (dashed gray) if enabled
```

#### Service Type Breakdown (Bar Chart)
```
Type: Horizontal bar chart
Height: 240px
Bar Height: 32px
Gap: 12px

Bars:
- Background: gray.100
- Fill: blue.600
- Border Radius: 4px (right side only)
- Animated fill on load (1s ease-out)

Labels:
- Left: Service name, Inter Medium, 14px
- Right: Percentage + count, Inter Semibold, 14px
- Inline with bar

Hover:
- Darken bar color to blue.700
- Show tooltip with revenue details
```

#### Performance Table
```
Uses DataTable component from library
Columns:
- Service Type (sortable, string)
- Impressions (sortable, number)
- CTR (sortable, percentage)
- Bookings (sortable, number)
- Revenue (sortable, currency)
- Avg per lead (calculated, currency)

Sorting:
- Default: Revenue descending
- Icon: Arrow up/down next to column header
- Click header to toggle sort

Row Hover:
- Background: gray.50

Conditional Formatting:
- CTR < 40%: amber.100 background, amber.600 text
- CTR ≥ 40%: green.100 background, green.600 text

Footer Row:
- Font: Inter Bold
- Shows totals/averages
- Border Top: 2px solid gray.300
```

#### Export Report Button
```
Secondary button style
Icon: Download
Opens modal with options:
- Format: PDF, CSV, Excel
- Include charts: Yes/No (checkboxes)
- Date range: Confirms current selection
- Email to: Input field (optional)
- [Cancel] [Export] buttons
```

---

## 5. Billing Interface

### Purpose
Manage invoices, view payment history, handle disputes and credits.

### Layout (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Billing                           🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ [Nav Menu] │  ┌─ Page Header ────────────────────────────────────────┐   │
│            │  │  Billing & Payments                                    │   │
│            │  │  [View invoices]  [Payment methods]  [Credits]        │   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Current Balance Card ──────────────────────────────┐   │
│            │  │  Current Balance                     Next invoice:   │   │
│            │  │  $127.50                             Oct 27, 2025    │   │
│            │  │  (3 leads this week)                                  │   │
│            │  │                                                       │   │
│            │  │  💳 •••• 4242  [Update card]  [Pay now]             │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Tab Navigation ─────────────────────────────────────┐   │
│            │  │ [Invoices] [Leads Ledger] [Credits] [Settings]       │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Invoices Table ─────────────────────────────────────┐   │
│            │  │ Invoice   │ Date    │ Leads │ Amount │ Status │ •••│   │
│            │  │───────────┼─────────┼───────┼────────┼────────┼────│   │
│            │  │ INV-1047  │ Oct 20  │   7   │$297.50 │ 🟢Paid│ ▾ │   │
│            │  │ INV-1046  │ Oct 13  │   5   │$212.50 │ 🟢Paid│ ▾ │   │
│            │  │ INV-1045  │ Oct 6   │   6   │$255.00 │ 🟢Paid│ ▾ │   │
│            │  │ INV-1044  │ Sep 29  │   8   │$340.00 │ 🟢Paid│ ▾ │   │
│            │  │ INV-1043  │ Sep 22  │   4   │$170.00 │ 🟢Paid│ ▾ │   │
│            │  │                                                       │   │
│            │  │ [← Previous]  Page 1 of 8  [Next →]                 │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Leads Ledger (when tab selected) ──────────────────┐   │
│            │  │ Lead ID   │ Date  │ Service  │ Type    │ Amount │ ▾ │   │
│            │  │───────────┼───────┼──────────┼─────────┼────────┼───│   │
│            │  │ LF-2847   │ Oct 21│ Plumbing │ Standard│ $42.50 │ ✓ │   │
│            │  │ LF-2846   │ Oct 21│ Electric │ Standard│ $42.50 │ ✓ │   │
│            │  │ LF-2845   │ Oct 20│ HVAC     │ Emergency│$85.00 │ ✓ │   │
│            │  │ LF-2844   │ Oct 20│ Plumbing │ Standard│ $42.50 │ ⚠️│   │
│            │  │                                      (disputed)       │   │
│            │  │                                                       │   │
│            │  │ Total: $212.50 (3 standard, 1 emergency)             │   │
│            │  │ Disputes: 1 pending resolution                        │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Credits Card (when tab selected) ──────────────────┐   │
│            │  │  Available Credits: $85.00                           │   │
│            │  │                                                       │   │
│            │  │  Credit History:                                      │   │
│            │  │  ────────────────────────────────────────────────    │   │
│            │  │  + $85.00  Oct 15  Duplicate lead refund  (LF-2801) │   │
│            │  │  - $42.50  Oct 10  Applied to invoice INV-1046       │   │
│            │  │  + $42.50  Oct 8   Out of area refund    (LF-2765)  │   │
│            │  │                                                       │   │
│            │  │  [Request credit]                                     │   │
│            │  └───────────────────────────────────────────────────────┘   │
│            │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘
```

### Specifications

#### Current Balance Card
```
Background: white
Border: 1px solid gray.200
Border Radius: 12px
Padding: 24px
Display: Grid
Grid Template Columns: 1fr auto
Align Items: Center
Gap: 32px
Margin Bottom: 24px

Balance Display:
- Font: Inter Bold, 48px
- Color: gray.900
- Line Height: 1

Subtext:
- Font: Inter Regular, 14px
- Color: gray.500
- Margin Top: 8px

Next Invoice Info:
- Text Align: Right
- Font: Inter Medium, 14px
- Color: gray.700
- Date: Inter Semibold, 16px

Card Info Row:
- Display: Flex
- Align Items: Center
- Gap: 16px
- Margin Top: 16px
- Padding Top: 16px
- Border Top: 1px solid gray.200

Card Number:
- Font: Inter Medium, 15px
- Icon: Card icon, 20px, gray.600

Actions:
- Secondary button style (Update card)
- Primary button style (Pay now)
```

#### Tab Navigation
```
Display: Flex
Gap: 0
Border Bottom: 2px solid gray.200
Margin: 24px 0

Tab Button:
- Padding: 12px 24px
- Font: Inter Semibold, 15px
- Color: gray.500 (inactive), blue.600 (active)
- Background: transparent
- Border: none
- Border Bottom: 3px solid transparent (inactive), blue.600 (active)
- Cursor: pointer
- Transition: all 200ms

Hover (inactive):
- Color: gray.700
- Border Bottom: 3px solid gray.300

ARIA:
- role="tablist"
- Each tab: role="tab" aria-selected="true|false"
```

#### Invoices Table
```
Standard table component
Sort by: Date descending (default)

Invoice Number:
- Font: Inter Semibold, 14px
- Color: blue.600
- Clickable: Opens invoice detail modal

Date:
- Format: "Oct 20" or "10/20/2025"
- Font: Inter Regular, 14px
- Color: gray.700

Leads Count:
- Font: Inter Medium, 14px
- Color: gray.900
- Center aligned

Amount:
- Font: Inter Semibold, 16px
- Color: gray.900
- Format: "$XXX.XX"

Status Badge:
- Paid: green badge
- Pending: amber badge
- Overdue: red badge
- Failed: red badge with retry icon

Actions Dropdown (•••):
- View PDF
- Download CSV
- View details
- Dispute invoice (if < 7 days old)
```

#### Leads Ledger Table
```
More detailed than invoices
Shows individual lead charges

Lead ID Column:
- Monospace font (Menlo)
- Font Size: 13px
- Color: gray.700
- Clickable: Links to lead detail

Date/Service/Type:
- Standard table cell styling
- Font: Inter Regular, 14px

Amount:
- Font: Inter Semibold, 14px
- Standard: $42.50 (gray.900)
- Emergency: $85.00 (amber.700, with ⚡ icon)

Status Icon (last column):
- ✓ Charged successfully (green.500)
- ⚠️ Disputed (amber.500)
- ↩️ Refunded (gray.500)
- ❌ Failed (red.500)

Dispute Badge (if applicable):
- Display under amount
- Font: Inter Medium, 12px
- Color: amber.700
- Background: amber.50
- Padding: 4px 8px
- Border Radius: 4px

Footer Row:
- Font: Inter Bold, 15px
- Shows total for current view
- Breakdown: "X standard, Y emergency"
- If disputes: Warning message
```

#### Credits Panel
```
Background: gradient (green.50 to white)
Border: 1px solid green.200
Border Radius: 12px
Padding: 24px

Available Amount:
- Font: Inter Bold, 36px
- Color: green.700
- Icon: Badge with dollar sign

Credit History List:
- Display: Flex (column)
- Gap: 16px
- Margin Top: 24px

Credit Item:
- Display: Grid
- Grid Template Columns: auto 1fr auto
- Gap: 12px
- Padding: 12px
- Background: white
- Border Radius: 8px
- Border: 1px solid gray.200

Amount:
- Font: Inter Bold, 16px
- Color: green.600 (credit), red.600 (debit)
- Prefix: "+" or "-"

Date:
- Font: Inter Regular, 13px
- Color: gray.500

Reason:
- Font: Inter Medium, 14px
- Color: gray.700

Lead ID (if applicable):
- Font: Monospace, 13px
- Color: gray.500
- In parentheses

Request Credit Button:
- Primary button style
- Opens modal with form:
  - Lead ID (dropdown)
  - Reason (radio buttons)
  - Notes (textarea)
  - Evidence (file upload if needed)
```

#### Invoice Detail Modal
```
Size: Large (900px width)
Padding: 32px

Header:
- Invoice number + date
- Download PDF button (top right)

Summary Section:
- Billing period
- Total leads
- Breakdown by type (standard/emergency)
- Subtotal, any credits applied, total

Itemized List:
- Table with all leads
- Columns: Date, Lead ID, Service, Type, Amount

Payment Info:
- Card used
- Payment date/time
- Transaction ID
- Status

Footer:
- [Close] button
- [Dispute invoice] button (if eligible)
```

---

## 6. Settings Pages

### Purpose
Manage account, profile, service areas, compliance, notifications.

### Layout (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ LocalFix.ai    Settings                          🔔  👤 John Smith ▾     │
├────────────┬─────────────────────────────────────────────────────────────┤
│            │                                                              │
│ [Nav Menu] │  ┌─ Settings Navigation (Tabs) ──────────────────────────┐  │
│            │  │ [Profile] [Service Areas] [Compliance] [Notifications]│  │
│            │  │ [Team] [Billing Settings] [Security]                   │  │
│            │  └─────────────────────────────────────────────────────────┘  │
│            │                                                              │
│            │  ┌─ Profile Tab ────────────────────────────────────────┐   │
│            │  │                                                        │   │
│            │  │  ┌─ Company Information ──────────────────┐          │   │
│            │  │  │  [Logo upload area - 120x120px]        │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Company Name *                         │          │   │
│            │  │  │  [ABC Plumbing                        ] │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Email *                                │          │   │
│            │  │  │  [contact@abcplumbing.com             ] │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Phone *                                │          │   │
│            │  │  │  [(801) 555-0123                      ] │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Address                                │          │   │
│            │  │  │  [123 Main St                         ] │          │   │
│            │  │  │  [Suite 100                           ] │          │   │
│            │  │  │  [Salt Lake City] [UT] [84101]         │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Website                                │          │   │
│            │  │  │  [www.abcplumbing.com                 ] │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  About (Public profile description)     │          │   │
│            │  │  │  [Textarea - 500 chars max]            │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  [Cancel]  [Save changes]              │          │   │
│            │  │  └─────────────────────────────────────────┘          │   │
│            │  │                                                        │   │
│            │  │  ┌─ User Account ──────────────────────────┐          │   │
│            │  │  │  Your Name                              │          │   │
│            │  │  │  [John Smith                          ] │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  Email (for login)                      │          │   │
│            │  │  │  [john@abcplumbing.com                ] │          │   │
│            │  │  │  🔒 Verified                            │          │   │
│            │  │  │                                         │          │   │
│            │  │  │  [Change password]                      │          │   │
│            │  │  │  [Set up 2FA]                           │          │   │
│            │  │  └─────────────────────────────────────────┘          │   │
│            │  │                                                        │   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
│            │  ┌─ Service Areas Tab ──────────────────────────────────┐   │
│            │  │  Your service territories                              │   │
│            │  │                                                        │   │
│            │  │  ┌─ Active Territories ──────────┐ ┌─ Available ────┐│   │
│            │  │  │ ☑ 84101 - Downtown SLC        │ │ ☐ 84102        ││   │
│            │  │  │   Plumbing, Electrical        │ │ ☐ 84103        ││   │
│            │  │  │   2/3 providers (not maxed)   │ │ ☐ 84104        ││   │
│            │  │  │                                │ │ (Waitlist)     ││   │
│            │  │  │ ☑ 84105 - Sugar House         │ │                 ││   │
│            │  │  │   Plumbing                     │ │ [Request area] ││   │
│            │  │  │   3/3 providers (maxed)       │ └─────────────────┘│   │
│            │  │  │   ⚠️ Waitlist available       │                    │   │
│            │  │  │                                │                    │   │
│            │  │  │ ☑ 84111 - Capitol Hill        │                    │   │
│            │  │  │   Plumbing                     │                    │   │
│            │  │  │   1/2 providers               │                    │   │
│            │  │  │                                │                    │   │
│            │  │  │ [Add territory]                │                    │   │
│            │  │  └────────────────────────────────┘                    │   │
│            │  │                                                        │   │
│            │  │  ℹ️ Note: Max 2-3 providers per trade per territory   │   │
│            │  │  to maintain quality and availability.                 │   │
│            │  └────────────────────────────────────────────────────────┘   │
│            │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘
```

### Specifications

#### Settings Tab Navigation
```
Sticky position (stays visible on scroll)
Background: white
Border Bottom: 1px solid gray.200
Padding: 16px 32px
Display: Flex
Gap: 8px
Overflow-X: Auto (mobile)

Tab styling: Same as Billing tabs

Sections:
1. Profile — Company info, user account
2. Service Areas — Territory management
3. Compliance — License, insurance uploads
4. Notifications — Email/SMS preferences, webhooks
5. Team — Role management (Owner/Admin only)
6. Billing Settings — Payment methods, invoice preferences
7. Security — Password, 2FA, sessions
```

#### Logo Upload Area
```
Size: 120px × 120px
Border: 2px dashed gray.300
Border Radius: 12px
Background: gray.50
Display: Flex
Flex Direction: Column
Align Items: Center
Justify Content: Center
Cursor: pointer
Transition: all 200ms

Empty State:
- Icon: Camera, 32px, gray.400
- Text: "Upload logo"
- Subtext: "PNG, JPG up to 2MB"
- Font: Inter Medium, 14px, gray.500

With Logo:
- Image: object-fit cover
- Hover overlay: semi-transparent with "Change" text
- Delete icon (X) in top-right corner

Drag & Drop:
- On drag over: border blue.600, bg blue.50
- Drop zone highlight
```

#### Form Sections
```
Background: white
Border: 1px solid gray.200
Border Radius: 12px
Padding: 24px
Margin Bottom: 24px

Section Title:
- Font: Inter Semibold, 18px
- Color: gray.900
- Margin Bottom: 20px

Form Fields:
- Use Input component from library
- Labels above fields
- Required indicator (*)
- Grid layout for multi-column (e.g., City/State/ZIP)

Grid Template (Address):
- [Street Address - full width]
- [Apt/Suite - full width]
- [City - 50%] [State - 25%] [ZIP - 25%]

Character Counter (Textarea):
- Position: Bottom right
- Font: Inter Regular, 12px
- Color: gray.400 (normal), amber.600 (near limit)
- Format: "245 / 500"

Form Actions:
- Right aligned
- Gap: 12px
- Cancel: Tertiary button
- Save: Primary button, disabled until changes made
```

#### Service Territory Cards
```
Background: white
Border: 1px solid gray.200
Border Radius: 10px
Padding: 16px
Margin Bottom: 12px

Checkbox (left):
- Size: 20px
- Custom styled
- Checked: blue.600 fill, white checkmark

ZIP Code + Name:
- Font: Inter Semibold, 16px
- Color: gray.900

Services List:
- Font: Inter Regular, 14px
- Color: gray.600
- Comma separated

Provider Count:
- Font: Inter Medium, 13px
- Color: gray.500
- Format: "2/3 providers"
- If maxed (3/3): amber.600 color

Waitlist Badge (if applicable):
- Background: amber.100
- Color: amber.800
- Padding: 4px 8px
- Border Radius: 4px
- Font: Inter Medium, 11px
- Icon: Clock, 12px

Remove Button:
- Position: Top right
- Icon: X, 16px, gray.400
- Hover: red.500
- Confirmation modal before removal
```

#### Add Territory Button
```
Full width
Secondary button style
Icon: Plus
Opens modal with:
- ZIP code search/dropdown
- Service type checkboxes
- Waitlist opt-in (if territory maxed)
- Submit button
```

#### Compliance Tab
```
Display: Grid
Grid Template Columns: 1fr 1fr
Gap: 24px

Document Card:
- Background: white
- Border: 1px solid gray.200
- Border Radius: 12px
- Padding: 20px

Document Type Title:
- Font: Inter Semibold, 16px
- Color: gray.900
- Margin Bottom: 12px

Status Badge:
- Valid: green badge "Valid until MM/DD/YYYY"
- Expiring: amber badge "Expires in X days"
- Expired: red badge "Expired"
- Missing: gray badge "Not uploaded"

File Display (if uploaded):
- Icon: Document, 24px
- Filename: Inter Regular, 14px, gray.700
- File size: Inter Regular, 12px, gray.500
- Upload date: Inter Regular, 12px, gray.500

Actions:
- [View] button (if uploaded)
- [Upload new] button
- [Remove] link (tertiary)

Upload Modal:
- Drag & drop area
- File type restrictions: PDF, JPG, PNG
- Size limit: 10MB
- Preview before upload
- Expiration date picker (required)
```

#### Notifications Tab
```
Grouped by category

Toggle Row:
- Display: Flex
- Justify Content: Space-between
- Padding: 16px
- Border Bottom: 1px solid gray.100

Label:
- Font: Inter Medium, 15px
- Color: gray.900
- Description below: 13px, gray.500

Toggle Switch:
- Component from library
- On: blue.600
- Off: gray.300

Categories:
1. New Leads (email + SMS)
2. Appointment Reminders (email + SMS)
3. Payment Notifications (email)
4. Compliance Alerts (email + SMS)
5. Weekly Reports (email)

Webhook Section:
- Background: gray.50
- Padding: 20px
- Border Radius: 10px
- Input: Full width for endpoint URL
- Test button: Sends sample payload
- Logs: Last 10 webhook attempts with status
```

---

## Responsive Design Adjustments

### Mobile (< 768px)

**All Pages:**
- Sidebar → Hamburger menu (overlay)
- Header height: 56px
- Bottom navigation: 60px fixed (Dashboard, Schedule, Leads, More)
- Page padding: 16px
- KPI cards: Stack vertically (1 column)
- Actions: Full width buttons

**Dashboard:**
- Recent activity: Full width, scroll horizontal for quick actions
- Upcoming appointments: Collapse to count badge, expandable

**Schedule:**
- Default to Day view
- Calendar: Single column, scroll vertically
- Appointment detail: Full screen modal (slide up from bottom)

**Leads Pipeline:**
- Kanban: Horizontal scroll, snap to column
- Column width: 280px fixed
- Swipe gestures between columns

**Analytics:**
- Charts: Stack vertically
- Hide comparison lines by default
- Tables: Horizontal scroll with sticky first column

**Billing:**
- Current balance: Stack info vertically
- Tables: Card view instead of table (one lead per card)
- Actions: Swipe left to reveal

**Settings:**
- Tabs → Dropdown selector
- Forms: Single column
- Territory cards: Full width

---

## Accessibility Summary

**Keyboard Navigation:**
- All interactive elements tabbable
- Logical tab order (left-to-right, top-to-bottom)
- Escape closes modals/dropdowns
- Arrow keys for dropdowns, radio groups, tabs

**Screen Reader:**
- Landmark regions (navigation, main, complementary)
- Live regions for dynamic updates
- Hidden labels for icon-only buttons
- Table headers properly associated

**Focus Indicators:**
- Visible 3px blue outline
- 2px offset from element
- Never remove without custom alternative

**Color Contrast:**
- All text meets WCAG AA (4.5:1 minimum)
- Interactive elements meet 3:1 minimum
- Never rely on color alone for meaning

**Motion:**
- Respect prefers-reduced-motion
- Disable animations for sensitive users
- No auto-playing videos

---

**Last Updated**: 2025-10-22
**Version**: 1.0
**Status**: Ready for Development
