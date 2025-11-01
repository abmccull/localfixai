# LocalFix.ai Analytics Dashboard - UX Specification

**Version:** 1.0
**Designer:** Sally (UX Expert)
**Date:** 2025-10-28
**Target Users:** Local service business owners/managers (plumbers, electricians, HVAC)

---

## Executive Summary

This analytics dashboard transforms complex lead-to-revenue data into actionable insights for service providers. The design prioritizes:

- **Glanceability**: Critical KPIs visible within first 3 seconds
- **Actionability**: Exceptions and opportunities surfaced prominently
- **Context**: Comparisons and trends for every metric
- **Progressive Disclosure**: Summary → Detail drill-down pattern
- **Mobile-First**: Optimized for on-the-go decision making

---

## Table of Contents

1. [User Personas & Use Cases](#user-personas--use-cases)
2. [Information Architecture](#information-architecture)
3. [Visual Hierarchy & Layout](#visual-hierarchy--layout)
4. [Component Specifications](#component-specifications)
5. [Color Coding Strategy](#color-coding-strategy)
6. [Interaction Patterns](#interaction-patterns)
7. [Responsive Design](#responsive-design)
8. [State Management](#state-management)
9. [Accessibility Requirements](#accessibility-requirements)
10. [Performance Considerations](#performance-considerations)

---

## User Personas & Use Cases

### Primary Persona: "Busy Bob" - Owner/Operator
- **Context**: Checks dashboard 2-3x daily on mobile between jobs
- **Goals**: Spot problems fast, understand what's working, track ROI
- **Pain Points**: Limited time, needs actionable insights not raw data
- **Tech Savvy**: Moderate - comfortable with apps but not analytics expert

### Secondary Persona: "Manager Mary" - Operations Manager
- **Context**: Reviews dashboard daily on desktop, prepares weekly reports
- **Goals**: Deep analysis, trend identification, team performance optimization
- **Pain Points**: Needs to explain performance to ownership
- **Tech Savvy**: High - comfortable with data analysis and exports

### Key Use Cases

1. **Morning Check-In** (Mobile, 30 seconds)
   - Scan KPI tiles for red flags
   - Check exceptions list for immediate actions
   - Quick date range comparison vs yesterday/last week

2. **Problem Investigation** (Desktop, 5-10 minutes)
   - Notice poor conversion rate in specific ZIP
   - Drill into funnel to identify bottleneck
   - Review source performance to adjust budget

3. **Weekly Review** (Desktop, 15-20 minutes)
   - Compare current period vs previous
   - Analyze trend across all levers
   - Export data for stakeholder reporting

---

## Information Architecture

### Visual Hierarchy (Top to Bottom)

```
┌─────────────────────────────────────────────────┐
│ HEADER: Logo, Date Range Selector, Compare      │ Priority: Critical
├─────────────────────────────────────────────────┤
│ SCORECARD: 6 KPI Tiles (2 rows × 3 cols)        │ Priority: Critical
├─────────────────────────────────────────────────┤
│ EXCEPTIONS: Alert Cards (Actionable)            │ Priority: Critical
├─────────────────────────────────────────────────┤
│ FUNNEL: Visual Conversion Flow                  │ Priority: High
├─────────────────────────────────────────────────┤
│ LEVERS: Operational Metrics Grid                │ Priority: High
├─────────────────────────────────────────────────┤
│ SOURCES: ROI Table (Sortable/Filterable)        │ Priority: Medium
└─────────────────────────────────────────────────┘
```

### Content Priority Rationale

1. **Scorecard First**: Business outcomes (revenue, cost, conversion) are primary success metrics
2. **Exceptions Second**: Actionable alerts require immediate attention
3. **Funnel Third**: Visual understanding of where leads drop off
4. **Levers Fourth**: Operational metrics that influence outcomes
5. **Sources Last**: Detailed channel analysis for optimization

---

## Visual Hierarchy & Layout

### Desktop Layout (1280px+)

```
┌────────────────────────────────────────────────────────────────┐
│  HEADER                                                         │
│  [Logo]              [Date Selector]       [Compare Toggle]    │
└────────────────────────────────────────────────────────────────┘

┌─────────────────┬─────────────────┬─────────────────┐
│ KPI Tile 1      │ KPI Tile 2      │ KPI Tile 3      │
│ Booked Revenue  │ Cost Per Job    │ Lead→Book Conv% │
│                 │                 │                 │
│ $12,450        │ $85             │ 12.5%          │
│ ↑ +15% vs prev │ ↓ -8% vs prev   │ ↑ +2.1% vs prev│
└─────────────────┴─────────────────┴─────────────────┘

┌─────────────────┬─────────────────┬─────────────────┐
│ KPI Tile 4      │ KPI Tile 5      │ KPI Tile 6      │
│ Speed-to-Lead   │ Contact Rate    │ Win Rate        │
│                 │                 │                 │
│ 8.2 min        │ 78%            │ 42%            │
│ ↓ +1.3m vs prev│ ↓ -5% vs prev   │ ↑ +3% vs prev  │
└─────────────────┴─────────────────┴─────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  EXCEPTIONS (Priority Alerts)                                  │
│                                                                 │
│  ⚠ 12 leads >15m no first contact → [Take Action]             │
│  📉 Win rate down 10pts in 84043 ZIP → [Investigate]           │
│  🚫 Spam rate >8% in Google LSA → [Review]                     │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  FUNNEL VISUALIZATION                                          │
│                                                                 │
│  Qualified ███████████████████████ 245 (100%)                 │
│          ↓ 78% contacted                                       │
│  Contacted ████████████████ 191 (78%)                         │
│          ↓ 65% booked                                          │
│  Booked █████████████ 124 (51%)                               │
│          ↓ 42% won                                             │
│  Won ██████ 52 (21%)                                          │
└────────────────────────────────────────────────────────────────┘

┌──────────────────────────┬──────────────────────────────────────┐
│  LEVERS                  │                                       │
│                          │  Speed-to-Lead                        │
│  ┌──────────────────┐   │  P50: 8.2m   P90: 24.5m              │
│  │ Speed-to-Lead    │   │  ▂▃▅▄▃▂▁ (7d trend)                  │
│  │ P50: 8.2m        │   │                                       │
│  │ P90: 24.5m       │   │  Contact Rate: 78%                    │
│  └──────────────────┘   │  No-Show Rate: 12%                    │
│                          │  Win Rate: 42%                        │
│  ┌──────────────────┐   │  Touch Pattern: 67%                   │
│  │ Contact Rate     │   │                                       │
│  │ 78%              │   │                                       │
│  └──────────────────┘   │                                       │
└──────────────────────────┴──────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│  SOURCES (ROI by Channel)                    [Export] [Filter] │
│                                                                 │
│  Channel    Campaign    CPQL   CPBJ   Revenue  Won  Trend      │
│  ──────────────────────────────────────────────────────────────│
│  Google LSA  General    $45   $285   $8,420    12   ▂▃▅▆▅     │
│  Facebook    Plumbing   $32   $198   $4,850     8   ▃▄▅▅▆     │
│  Yelp        Premium    $68   $420   $3,200     5   ▅▄▃▃▂     │
│  ──────────────────────────────────────────────────────────────│
│  Total                  $48   $298   $16,470   25              │
└────────────────────────────────────────────────────────────────┘
```

### Spacing & Grid System

- **Base Unit**: 8px grid system
- **Container Max-Width**: 1440px (centered with auto margins)
- **Gutter**: 24px between major sections
- **Card Padding**: 24px internal padding
- **Grid**: 12-column responsive grid (Bootstrap-compatible)

---

## Component Specifications

### 1. SCORECARD - KPI Tiles

#### Layout
- **Grid**: 3 columns × 2 rows on desktop
- **Card Dimensions**: Min-height 140px, responsive width
- **Spacing**: 16px gap between tiles
- **Border**: 1px solid #E5E7EB, border-radius 12px
- **Shadow**: 0 1px 3px rgba(0,0,0,0.1) on hover: 0 4px 6px rgba(0,0,0,0.1)

#### Content Structure (Top to Bottom)
```
┌─────────────────────────┐
│ Label                 ⓘ │  ← 14px, color: #6B7280, weight: 500
│                          │
│ $12,450                 │  ← 36px, color: #111827, weight: 700
│                          │
│ ↑ +15% vs previous      │  ← 14px, color: #10B981 (green), weight: 500
│ ▃▄▅▆▇ (sparkline)       │  ← Height: 32px, width: 100%
└─────────────────────────┘
```

#### Typography
- **Label**: 14px, font-weight 500, color #6B7280 (gray-500)
- **Value**: 36px, font-weight 700, color #111827 (gray-900), line-height 1.2
- **Comparison**: 14px, font-weight 500, dynamic color (see Color Strategy)
- **Info Icon**: 16px, hover reveals tooltip

#### Interactive Elements
- **Hover**: Subtle scale transform (1.02) with shadow transition
- **Click**: Navigates to detailed drill-down page for that metric
- **Tooltip**: Info icon reveals metric definition and calculation method

#### Sparkline Specification
- **Type**: Area chart with gradient fill
- **Data Points**: Last 7 days (one point per day)
- **Height**: 32px, width: 100% of card
- **Color**: Matches comparison arrow color (green/red/gray)
- **Opacity**: 0.2 for fill, 1.0 for stroke line
- **Animation**: Smooth transition when date range changes

#### KPI Tile Variants

**Tile 1: Booked Job Revenue**
- Format: Currency with $ symbol, no decimals for whole dollars
- Example: $12,450 or $12.4K (above 10K)
- Comparison: % change with trend direction
- Good Direction: Up (green)

**Tile 2: Cost Per Booked Job**
- Format: Currency with $ symbol
- Example: $85
- Comparison: % change with trend direction
- Good Direction: Down (green)

**Tile 3: Lead → Booked Conversion**
- Format: Percentage with 1 decimal
- Example: 12.5%
- Comparison: Percentage point change
- Good Direction: Up (green)

**Tile 4: Speed-to-Lead P50**
- Format: Minutes or hours (auto-format)
- Example: 8.2 min or 2.3 hrs
- Comparison: Time delta
- Good Direction: Down (green)

**Tile 5: Contact Rate**
- Format: Percentage, no decimals
- Example: 78%
- Comparison: Percentage point change
- Good Direction: Up (green)

**Tile 6: Win Rate**
- Format: Percentage, no decimals
- Example: 42%
- Comparison: Percentage point change
- Good Direction: Up (green)

#### Responsive Behavior
- **Desktop (1280px+)**: 3 columns
- **Tablet (768px-1279px)**: 2 columns
- **Mobile (320px-767px)**: 1 column, stack vertically

---

### 2. DATE RANGE SELECTOR

#### Layout
```
┌────────────────────────────────────────────────────────────┐
│ [Last 7 Days ▼] [Last 28 Days] [Last 90 Days] [YTD] [Custom] │
│                                                              │
│ ☐ Compare to previous period                                │
└────────────────────────────────────────────────────────────┘
```

#### Component Structure

**Preset Buttons**
- **Size**: 40px height, auto-width with 16px padding
- **Typography**: 14px, font-weight 500
- **States**:
  - Default: Background #F9FAFB, border 1px solid #E5E7EB, color #374151
  - Hover: Background #F3F4F6
  - Active: Background #3B82F6, color #FFFFFF, no border
  - Focus: 2px outline #3B82F6 with 2px offset
- **Spacing**: 8px gap between buttons

**Custom Range Picker**
- Opens modal/popover with dual calendar
- Start Date and End Date selection
- Max range: 365 days
- Min range: 1 day
- Validation: End must be after Start

**Compare Toggle**
- Checkbox with label "Compare to previous period"
- When enabled: Shows comparison data in all components
- Comparison period auto-calculated (same duration, prior to selected range)
- Example: If "Last 7 Days" selected, compare to previous 7 days

#### Behavior
- **Default Selection**: Last 28 Days
- **Persistence**: Saves selection to localStorage
- **Loading**: Shows skeleton loaders during data fetch
- **Transition**: Smooth 200ms fade when switching ranges

#### Mobile Adaptation
- Preset buttons stack in 2×2 grid on mobile
- Custom button full-width below presets
- Compare toggle moves below button group

---

### 3. FUNNEL VISUALIZATION

#### Layout
```
┌──────────────────────────────────────────────────────────────┐
│ Lead Conversion Funnel                           [View List] │
│                                                                │
│ Qualified     ████████████████████████ 245 (100%)            │
│               ↓ 78% contacted (191/245)                       │
│                                                                │
│ Contacted     ███████████████████ 191 (78%)                  │
│               ↓ 65% booked (124/191)                          │
│                                                                │
│ Booked        ████████████████ 124 (51%)                     │
│               ↓ 42% won (52/124)                              │
│                                                                │
│ Won           ████████ 52 (21%)                              │
│                                                                │
│ Overall Conversion: 21% (52/245)                              │
└──────────────────────────────────────────────────────────────┘
```

#### Visual Specifications

**Horizontal Bars**
- **Height**: 48px per stage
- **Spacing**: 40px vertical gap (accommodates conversion label)
- **Border-Radius**: 8px
- **Color Gradient**: Left-to-right from #3B82F6 to #2563EB
- **Width**: Proportional to percentage (100% = full container width)

**Stage Labels**
- **Position**: Left-aligned, 12px from left edge
- **Typography**: 16px, font-weight 600, color #FFFFFF (on bar)
- **Count Display**: Right-aligned inside bar
  - Format: "245 (100%)" where 245 is count, 100% is % of initial
  - Typography: 16px, font-weight 500, color #FFFFFF

**Conversion Arrows**
- **Position**: Centered between bars
- **Icon**: Downward arrow (↓) 20px size
- **Label**: "78% contacted (191/245)" where:
  - 78% = conversion rate to next stage
  - 191 = count advancing
  - 245 = count in current stage
- **Typography**: 14px, font-weight 500, color #6B7280
- **Color Coding**:
  - Green (#10B981) if >70%
  - Yellow (#F59E0B) if 50-70%
  - Red (#EF4444) if <50%

**Summary Line**
- **Position**: Below last stage, 16px spacing
- **Typography**: 14px, font-weight 600, color #111827
- **Format**: "Overall Conversion: X% (won/qualified)"

#### Interactive Elements
- **Hover on Bar**: Highlights stage, shows detailed tooltip
  - Tooltip includes: Stage name, count, % of total, time in stage (avg)
- **Click on Bar**: Opens filtered lead list for that stage
- **Click "View List"**: Opens full lead table with all stages

#### Responsive Behavior
- **Desktop**: Horizontal bars as shown
- **Tablet**: Same layout, slightly condensed
- **Mobile**:
  - Bars stack vertically
  - Labels move above bars
  - Conversion labels below bars

---

### 4. LEVERS PANEL

#### Layout
```
┌────────────────────────────────────────────────────────────────┐
│ Operational Levers                              [Expand All]   │
│                                                                 │
│ ┌─────────────────────────────────────────────────────────────┐│
│ │ Speed-to-Lead                                     ⓘ  [▼]    ││
│ │                                                               ││
│ │ P50: 8.2 min    P90: 24.5 min    Target: <10 min            ││
│ │ ▂▃▄▃▂▃▅▆▅▄▃ (14-day trend)                                  ││
│ │                                                               ││
│ │ Distribution:                                                 ││
│ │ <5 min: 45% ████████  5-15 min: 38% ███████  >15 min: 17%  ││
│ └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│ ┌─────────────────────────────────────────────────────────────┐│
│ │ Contact Rate                                      ⓘ  [▼]    ││
│ │                                                               ││
│ │ 78% (191/245 leads)    Target: >80%    Trend: ↓ -5%         ││
│ │ ▃▄▅▅▄▃▃▂▂▁▂ (14-day trend)                                  ││
│ │                                                               ││
│ │ By Channel: Google LSA 82% | Facebook 75% | Yelp 70%        ││
│ └─────────────────────────────────────────────────────────────┘│
│                                                                 │
│ [+ 3 more levers]                                               │
└────────────────────────────────────────────────────────────────┘
```

#### Card Specifications

**Container**
- **Border**: 1px solid #E5E7EB
- **Border-Radius**: 12px
- **Padding**: 20px
- **Background**: #FFFFFF
- **Shadow**: 0 1px 2px rgba(0,0,0,0.05)
- **Spacing**: 16px between cards

**Header**
- **Typography**: 18px, font-weight 600, color #111827
- **Layout**: Flex row, space-between
- **Icons**: Info (16px) and expand/collapse (20px)

**Primary Metric Display**
- **Layout**: Horizontal flex row with 16px gap
- **Typography**: 24px, font-weight 700, color #111827
- **Target Indicator**: 14px, font-weight 500, color #6B7280
  - Format: "Target: >80%" or "Target: <10 min"
- **Trend Badge**:
  - Size: 32px height, auto-width
  - Typography: 14px, font-weight 600
  - Colors: Green background #D1FAE5 with green text #065F46 (positive)
  - Colors: Red background #FEE2E2 with red text #991B1B (negative)

**Sparkline Chart**
- **Height**: 40px
- **Width**: 100% of container
- **Type**: Line chart with area fill
- **Data Points**: 14 days
- **Color**: Matches primary brand (#3B82F6)
- **Grid**: Subtle horizontal gridlines at 25%, 50%, 75%

**Breakdown Section**
- **Label**: 12px, font-weight 600, color #6B7280, uppercase
- **Values**: 14px, font-weight 500, color #374151
- **Visual Bars**: Horizontal bars with height 24px, border-radius 4px
- **Separator**: Pipe (|) character with 12px spacing

#### Lever Definitions

**1. Speed-to-Lead**
- **Metric**: P50 and P90 in minutes/hours
- **Target**: <10 minutes (P50)
- **Distribution**: <5m, 5-15m, >15m buckets
- **Expanded View**: Hourly heatmap showing when slow responses occur

**2. Contact Rate**
- **Metric**: % of leads contacted at least once
- **Target**: >80%
- **Breakdown**: By channel performance
- **Expanded View**: Reasons for no-contact (no answer, wrong number, etc.)

**3. No-Show Rate**
- **Metric**: % of booked jobs where customer no-showed
- **Target**: <10%
- **Breakdown**: By service type
- **Expanded View**: Day-of-week and time-of-day patterns

**4. Win Rate**
- **Metric**: % of booked jobs that converted to revenue
- **Target**: >40%
- **Breakdown**: By ZIP code or service type
- **Expanded View**: Loss reasons (price, timing, chose competitor)

**5. Touch Pattern Compliance**
- **Metric**: % of leads receiving 6 touches in 48 hours
- **Target**: >75%
- **Breakdown**: By team member or time period
- **Expanded View**: Touch sequence visualization

#### Interaction States
- **Collapsed (Default)**: Shows primary metric + sparkline only
- **Expanded**: Reveals distribution/breakdown data
- **Hover**: Card shadow increases: 0 4px 6px rgba(0,0,0,0.1)
- **Click Header**: Toggles expand/collapse with 300ms ease animation

#### Responsive Behavior
- **Desktop**: Full layout as shown
- **Tablet**: Single column, full-width cards
- **Mobile**:
  - Primary metrics stack vertically
  - Sparkline maintains full width
  - Breakdown section scrolls horizontally if needed

---

### 5. SOURCES TABLE

#### Layout
```
┌──────────────────────────────────────────────────────────────────┐
│ Lead Sources & ROI                [Search] [Filter ▼] [Export]   │
│                                                                    │
│ Channel      Campaign    CPQL   CPBJ   Revenue  Won  Trend  ⋮    │
│ ──────────────────────────────────────────────────────────────────│
│ Google LSA   General     $45   $285   $8,420    12  ▂▃▅▆▅  •••  │
│ Facebook     Plumbing    $32   $198   $4,850     8  ▃▄▅▅▆  •••  │
│ Yelp         Premium     $68   $420   $3,200     5  ▅▄▃▃▂  •••  │
│ Referral     -           $0    $0     $2,100     3  ▃▃▄▅▅  •••  │
│ ──────────────────────────────────────────────────────────────────│
│ Total                    $48   $298   $18,570   28                │
│                                                                    │
│ Showing 4 of 4 sources                                            │
└──────────────────────────────────────────────────────────────────┘
```

#### Table Specifications

**Container**
- **Border**: 1px solid #E5E7EB
- **Border-Radius**: 12px
- **Background**: #FFFFFF
- **Shadow**: 0 1px 2px rgba(0,0,0,0.05)

**Table Header**
- **Background**: #F9FAFB
- **Border-Bottom**: 2px solid #E5E7EB
- **Height**: 48px
- **Typography**: 12px, font-weight 600, color #6B7280, uppercase
- **Padding**: 12px horizontal per cell
- **Sorting Icon**: 16px chevron, appears on hover, indicates sort direction

**Table Rows**
- **Height**: 56px
- **Border-Bottom**: 1px solid #F3F4F6
- **Padding**: 12px horizontal per cell
- **Hover State**: Background #F9FAFB
- **Typography**: 14px, font-weight 500, color #374151

**Column Definitions**

| Column | Width | Alignment | Format | Sort Default |
|--------|-------|-----------|--------|--------------|
| Channel | 15% | Left | Text | Alphabetical |
| Campaign | 15% | Left | Text | - |
| CPQL | 12% | Right | $XX | Ascending |
| CPBJ | 12% | Right | $XXX | Ascending |
| Revenue | 15% | Right | $X,XXX | Descending ⭐ |
| Won | 10% | Center | Number | Descending |
| Trend | 15% | Center | Sparkline | - |
| Actions | 6% | Center | Icon | - |

⭐ Default sort column

**Sparkline Specification**
- **Dimensions**: 60px width × 24px height
- **Data Points**: Last 7 days (revenue per day)
- **Type**: Bar chart
- **Color**: #3B82F6 with 0.8 opacity
- **Hover**: Shows tooltip with daily values

**Actions Menu (⋮)**
- **Trigger**: Click three-dot icon
- **Options**:
  - View Details
  - Edit Campaign
  - Pause Campaign
  - View Leads
  - Export Data

**Footer Row**
- **Background**: #F9FAFB
- **Typography**: 14px, font-weight 600, color #111827
- **Border-Top**: 2px solid #E5E7EB
- **Content**: Totals for numeric columns

**Toolbar Actions**

**Search**
- **Width**: 240px
- **Placeholder**: "Search channels or campaigns..."
- **Icon**: Magnifying glass 16px left-aligned
- **Debounce**: 300ms delay before filtering

**Filter Dropdown**
- **Trigger**: "Filter ▼" button
- **Options**:
  - All Channels (default)
  - Active Campaigns Only
  - Paused Campaigns Only
  - By Date Range
  - By Performance (ROAS >X)

**Export Button**
- **Format**: CSV or PDF
- **Icon**: Download icon 16px
- **Exports**: Current filtered view with all columns

#### Interactive States

**Sortable Columns**
- **Default**: Unsorted (natural order)
- **Ascending**: Up arrow visible
- **Descending**: Down arrow visible
- **Click**: Toggles between asc/desc/unsorted
- **Visual**: Sorted column header slightly darker background

**Row Selection**
- **Checkbox**: Appears on row hover (leftmost position)
- **Bulk Actions**: When ≥1 row selected, shows action bar:
  - "X selected | [Pause] [Export] [Delete] [Deselect All]"

**Empty State**
- **Condition**: No data or no search results
- **Visual**: Centered illustration + text
- **Message**: "No lead sources found" with CTA "Add Channel"

#### Responsive Behavior

**Desktop (1280px+)**: Full table as shown

**Tablet (768px-1279px)**:
- Hide Campaign column
- Trend becomes icon (click to expand)
- Horizontal scroll enabled

**Mobile (320px-767px)**:
- Transform to card-based layout:
```
┌─────────────────────────────┐
│ Google LSA                  │
│ General Campaign            │
│                             │
│ Revenue: $8,420    Won: 12 │
│ CPQL: $45    CPBJ: $285    │
│ ▂▃▅▆▅ Trending up           │
│                       [•••] │
└─────────────────────────────┘
```

---

### 6. EXCEPTIONS LIST

#### Layout
```
┌──────────────────────────────────────────────────────────────────┐
│ Action Required                                      [Dismiss All]│
│                                                                    │
│ ⚠ 12 leads >15 min with no first contact                         │
│    Speed-to-lead target missed | Last updated: 5 min ago          │
│    [Take Action] [Snooze 1hr] [Dismiss]                          │
│                                                                    │
│ 📉 Win rate down 10 percentage points in 84043 ZIP               │
│    Dropped from 42% to 32% vs last 28 days | Critical            │
│    [Investigate] [View Leads] [Dismiss]                          │
│                                                                    │
│ 🚫 Spam rate >8% in Google LSA campaign                          │
│    Current: 12% | Target: <8% | Last checked: 2 hrs ago          │
│    [Review Leads] [Adjust Filters] [Dismiss]                     │
│                                                                    │
│ ✅ All caught up! No exceptions to address.                       │
└──────────────────────────────────────────────────────────────────┘
```

#### Card Specifications

**Container**
- **Border**: 2px solid (color based on severity)
- **Border-Radius**: 12px
- **Padding**: 20px
- **Background**: Tinted based on severity (light fill)
- **Shadow**: 0 2px 4px rgba(0,0,0,0.1)
- **Spacing**: 16px between alert cards
- **Animation**: Slide-in from top when new alert appears

**Severity Levels**

| Level | Border Color | Background | Icon | Use Case |
|-------|--------------|------------|------|----------|
| Critical | #DC2626 (red) | #FEF2F2 | ⚠ | Immediate action needed |
| Warning | #F59E0B (amber) | #FFFBEB | ⚡ | Important but not urgent |
| Info | #3B82F6 (blue) | #EFF6FF | ℹ | Informational alert |
| Success | #10B981 (green) | #ECFDF5 | ✅ | Positive update |

**Content Structure**

**Primary Message (Line 1)**
- **Typography**: 16px, font-weight 600, color #111827
- **Icon**: 24px emoji/icon left-aligned
- **Format**: Brief, actionable statement (8-12 words max)

**Context Line (Line 2)**
- **Typography**: 14px, font-weight 400, color #6B7280
- **Separator**: Pipe (|) with 8px spacing
- **Content**: Metric details, timeframe, severity label

**Action Buttons (Line 3)**
- **Layout**: Horizontal row with 8px gap
- **Primary Action**:
  - Background #3B82F6, color #FFFFFF
  - Height 36px, padding 0 16px
  - Font-weight 600
- **Secondary Actions**:
  - Background transparent, border 1px solid #D1D5DB
  - Color #374151
  - Same sizing as primary
- **Dismiss**:
  - Text-only button, color #6B7280
  - Hover: underline

#### Exception Types & Triggers

**1. Slow Response Times**
- **Trigger**: >X leads with first contact >15 minutes
- **Threshold**: X = 10 leads
- **Severity**: Critical
- **Actions**: "Take Action" (opens lead list), "Snooze 1hr", "Dismiss"

**2. Conversion Rate Drops**
- **Trigger**: Win rate down >5 percentage points in any segment
- **Threshold**: Minimum 20 leads in segment
- **Severity**: Critical
- **Actions**: "Investigate" (drill-down), "View Leads", "Dismiss"

**3. High Spam/Low Quality**
- **Trigger**: Spam rate >8% in any source
- **Threshold**: Minimum 20 leads from source
- **Severity**: Warning
- **Actions**: "Review Leads", "Adjust Filters", "Dismiss"

**4. Missed Opportunities**
- **Trigger**: >Y% of leads with <6 touches in 48 hours
- **Threshold**: Y = 25%
- **Severity**: Warning
- **Actions**: "Review Follow-Up", "Adjust Cadence", "Dismiss"

**5. Budget Alerts**
- **Trigger**: CPBJ >20% over target in any channel
- **Threshold**: Minimum $500 spent
- **Severity**: Warning
- **Actions**: "Review Channel", "Adjust Budget", "Dismiss"

**6. Positive Alerts**
- **Trigger**: Win rate up >5 percentage points
- **Severity**: Success
- **Actions**: "View Details", "Replicate Strategy", "Dismiss"

#### Interaction Behaviors

**Snooze Functionality**
- **Options**: 1 hour, 4 hours, 24 hours, 1 week
- **Behavior**: Hides alert for duration, then reappears if still true
- **Indicator**: Shows "Snoozed until X:XX PM" when reactivated

**Dismiss**
- **Behavior**: Removes alert permanently for current occurrence
- **Tracking**: Logs dismissal in audit trail
- **Undo**: Shows toast "Alert dismissed | [Undo]" for 10 seconds

**Take Action**
- **Primary Button**: Context-specific deep link
  - Opens filtered view of related leads
  - Pre-applies relevant filters
  - Highlights affected items

**Dismiss All**
- **Position**: Top-right corner
- **Confirmation**: "Dismiss all X alerts? This cannot be undone."
- **Behavior**: Clears entire exceptions list

#### Empty State
```
┌──────────────────────────────────────────────────────────┐
│                                                          │
│                    ✅                                     │
│                                                          │
│           All caught up!                                 │
│     No exceptions to address right now.                  │
│                                                          │
│     [View Historical Alerts]                             │
│                                                          │
└──────────────────────────────────────────────────────────┘
```

#### Responsive Behavior
- **Desktop**: Full layout as shown
- **Tablet**: Same layout, slightly condensed
- **Mobile**:
  - Icon moves to top-left corner
  - Action buttons stack vertically, full-width
  - Context line wraps to multiple lines

---

## Color Coding Strategy

### Brand Colors

```
Primary Blue: #3B82F6 (rgb(59, 130, 246))
├─ Hover: #2563EB
├─ Light: #DBEAFE
└─ Dark: #1E40AF

Background:
├─ Page: #F9FAFB (gray-50)
├─ Card: #FFFFFF (white)
└─ Disabled: #F3F4F6 (gray-100)

Text:
├─ Primary: #111827 (gray-900)
├─ Secondary: #6B7280 (gray-500)
└─ Tertiary: #9CA3AF (gray-400)
```

### Semantic Colors (Performance Indicators)

#### Success / Positive (Green)
```
Primary: #10B981 (emerald-500)
├─ Background: #ECFDF5 (emerald-50)
├─ Border: #6EE7B7 (emerald-300)
└─ Text: #065F46 (emerald-900)

Usage:
- Upward trends for revenue, conversion rate, win rate
- Downward trends for costs, speed-to-lead
- Metrics exceeding targets
- Positive exceptions
```

#### Warning / Caution (Amber)
```
Primary: #F59E0B (amber-500)
├─ Background: #FFFBEB (amber-50)
├─ Border: #FCD34D (amber-300)
└─ Text: #92400E (amber-900)

Usage:
- Metrics approaching threshold (±10% of target)
- Medium-priority exceptions
- Moderate conversion rates (50-70%)
```

#### Error / Critical (Red)
```
Primary: #EF4444 (red-500)
├─ Background: #FEF2F2 (red-50)
├─ Border: #FCA5A5 (red-300)
└─ Text: #991B1B (red-900)

Usage:
- Downward trends for revenue, conversion rate
- Upward trends for costs, response time
- Metrics missing targets by >20%
- Critical exceptions requiring immediate action
- Low conversion rates (<50%)
```

#### Neutral / No Change (Gray)
```
Primary: #6B7280 (gray-500)
├─ Background: #F9FAFB (gray-50)
└─ Text: #374151 (gray-700)

Usage:
- Flat trends (±2% change)
- Informational alerts
- Disabled states
```

### Color Application Rules

#### Comparison Arrows & Badges
```
Positive Change (good for business):
  Background: #ECFDF5
  Text: #065F46
  Icon: ↑ (up arrow)

Negative Change (bad for business):
  Background: #FEF2F2
  Text: #991B1B
  Icon: ↓ (down arrow)

Neutral:
  Background: #F9FAFB
  Text: #6B7280
  Icon: → (right arrow)
```

#### Context-Aware Coloring

**Revenue Metrics** (higher = green):
- Booked Job Revenue: ↑ green, ↓ red
- Win Rate: ↑ green, ↓ red
- Contact Rate: ↑ green, ↓ red

**Cost Metrics** (lower = green):
- Cost Per Booked Job: ↓ green, ↑ red
- Cost Per Qualified Lead: ↓ green, ↑ red
- Spam Rate: ↓ green, ↑ red

**Time Metrics** (lower = green):
- Speed-to-Lead: ↓ green, ↑ red
- Response Time: ↓ green, ↑ red

**Rate Metrics** (depends on type):
- No-Show Rate: ↓ green, ↑ red
- Touch Compliance: ↑ green, ↓ red

### Accessibility Compliance

All color combinations meet WCAG 2.1 AA standards:

| Combination | Contrast Ratio | Standard |
|-------------|----------------|----------|
| #111827 on #FFFFFF | 16.1:1 | AAA ✓ |
| #6B7280 on #FFFFFF | 4.6:1 | AA ✓ |
| #065F46 on #ECFDF5 | 8.2:1 | AAA ✓ |
| #991B1B on #FEF2F2 | 7.9:1 | AAA ✓ |
| #92400E on #FFFBEB | 8.5:1 | AAA ✓ |
| #FFFFFF on #3B82F6 | 4.5:1 | AA ✓ |

**Colorblind-Friendly**:
- Never rely on color alone to convey information
- Always pair color with icons (↑↓→), text labels, or patterns
- Tested with Deuteranopia, Protanopia, and Tritanopia simulations

---

## Interaction Patterns

### Navigation & Drill-Down

**Hierarchy**: Dashboard → Detail View → Individual Lead

**Click Behaviors**:
1. **KPI Tile**: Opens filtered metric detail page
2. **Funnel Bar**: Opens lead list filtered to that stage
3. **Lever Card**: Expands to show detailed breakdown
4. **Table Row**: Opens source/campaign detail modal
5. **Exception Alert**: Navigates to related filtered view

**Back Navigation**:
- Browser back button supported
- Breadcrumb trail: "Dashboard > Win Rate Details > 84043 ZIP"
- Persistent filter state when returning to dashboard

### Loading States

**Initial Page Load**:
```
┌─────────────────────────┐
│ ████████░░░░░░░░        │  ← Skeleton loader
│ ████████████░░░░        │     Animated shimmer
│ ███████░░░░░░░░░        │     Gray #E5E7EB
└─────────────────────────┘
```

**Component Refresh**:
- Overlay with 40% opacity white background
- Centered spinner (24px) with brand color
- Text: "Updating..." below spinner
- Transition: 200ms fade-in after 500ms delay

**Optimistic Updates**:
- Date range changes immediately update UI with skeleton
- Previous data remains visible with reduced opacity
- New data fades in when loaded

### Empty States

**No Data Available**:
```
┌─────────────────────────────────────┐
│                                     │
│            📊                        │
│                                     │
│      No data for this period        │
│   Try selecting a different range   │
│                                     │
│      [Change Date Range]            │
│                                     │
└─────────────────────────────────────┘
```

**No Exceptions**:
```
┌─────────────────────────────────────┐
│                                     │
│            ✅                        │
│                                     │
│         All caught up!              │
│   No exceptions to address          │
│                                     │
│   [View Historical Alerts]          │
│                                     │
└─────────────────────────────────────┘
```

**No Results (Search/Filter)**:
```
┌─────────────────────────────────────┐
│                                     │
│            🔍                        │
│                                     │
│       No results found              │
│   Try adjusting your filters        │
│                                     │
│      [Clear Filters]                │
│                                     │
└─────────────────────────────────────┘
```

### Error States

**API Error**:
```
┌─────────────────────────────────────┐
│  ⚠ Unable to load analytics data    │
│                                     │
│  We're having trouble connecting.   │
│  Please try again.                  │
│                                     │
│  [Retry] [Contact Support]          │
│                                     │
│  Error Code: E1234                  │
└─────────────────────────────────────┘
```

**Partial Data Warning**:
- Yellow banner at top of dashboard
- Message: "Some data may be incomplete due to processing delays"
- Icon: ⚡ warning triangle
- Dismissible with X button

### Tooltips & Help

**Info Icon Tooltips**:
- Trigger: Hover or tap info icon (ⓘ)
- Position: Above/below icon (auto-adjust for viewport)
- Max-width: 280px
- Padding: 12px
- Background: #1F2937 (dark gray)
- Text: 14px, color #FFFFFF
- Arrow: 8px pointing to icon
- Delay: 400ms on hover, immediate on click
- Dismiss: Click outside or press Esc

**Example Tooltip Content**:
- **Speed-to-Lead P50**: "Median time from lead creation to first contact attempt. 50% of leads were contacted faster than this."
- **CPBJ**: "Cost Per Booked Job. Total marketing spend divided by number of jobs successfully booked."

### Keyboard Navigation

**Tab Order**:
1. Date range selector
2. Compare toggle
3. KPI tiles (left to right, top to bottom)
4. Exception alerts (top to bottom)
5. Funnel sections
6. Lever cards
7. Sources table
8. Footer links

**Keyboard Shortcuts**:
- `Tab`: Next focusable element
- `Shift + Tab`: Previous element
- `Enter/Space`: Activate button or link
- `Arrow Keys`: Navigate within table or date picker
- `Esc`: Close modal, tooltip, or dropdown
- `?`: Open keyboard shortcuts help modal

**Focus Indicators**:
- 2px solid outline in #3B82F6
- 2px offset from element
- Visible on all interactive elements
- Never remove focus styles with CSS

### Touch Interactions (Mobile)

**Tap Targets**:
- Minimum size: 44×44px (iOS) / 48×48px (Android)
- Spacing: 8px minimum between targets
- Visual feedback: 100ms scale-down animation on tap

**Swipe Gestures**:
- Horizontal swipe on table: Scroll to reveal columns
- Swipe down on page: Pull-to-refresh (shows loading spinner)
- Swipe on exception card: Reveal dismiss/snooze actions

**Long Press**:
- Table row: Opens context menu with actions
- Delay: 500ms
- Haptic feedback on supported devices

---

## Responsive Design

### Breakpoint System

```
Mobile (Portrait):  320px - 479px
Mobile (Landscape): 480px - 767px
Tablet (Portrait):  768px - 1023px
Tablet (Landscape): 1024px - 1279px
Desktop:           1280px - 1919px
Large Desktop:     1920px+
```

### Layout Adaptations

#### Mobile (320px - 767px)

**Header**:
- Logo: Centered, 32px height
- Date selector: Full-width dropdown below logo
- Compare toggle: Full-width below selector

**Scorecard**:
- 1 column layout (stacked)
- KPI tiles: Full-width, 120px height
- Sparkline: Maintains full tile width
- Order: Revenue → CPBJ → Conversion → Speed → Contact → Win

**Exceptions**:
- Full-width cards, 16px margin
- Action buttons: Stack vertically, full-width
- Icon: 20px (reduced from 24px)

**Funnel**:
- Maintains horizontal bars
- Stage labels: 14px (reduced)
- Count display: Right-aligned, outside bar if needed

**Levers**:
- Cards: Full-width
- Metrics: Stack vertically
- Sparkline: Full-width
- Default: All collapsed except first

**Sources Table**:
- Transforms to card layout:
  ```
  ┌──────────────────────────┐
  │ Google LSA               │
  │ General                  │
  │                          │
  │ Revenue: $8,420          │
  │ CPQL: $45  CPBJ: $285   │
  │ Jobs Won: 12             │
  │ ▂▃▅▆▅ Trending up        │
  │                    [⋮]   │
  └──────────────────────────┘
  ```
- Actions menu: Bottom sheet instead of dropdown

#### Tablet (768px - 1023px)

**Header**:
- Logo: Left-aligned
- Date selector: Right-aligned, inline
- Compare toggle: Below selector, right-aligned

**Scorecard**:
- 2 column layout
- KPI tiles: 48% width each, 16px gap
- Order: Same as mobile

**Exceptions**:
- Full-width cards
- Action buttons: Horizontal row (may wrap)

**Funnel**:
- Same as desktop

**Levers**:
- 2 column layout (optional based on content)

**Sources Table**:
- Full table with horizontal scroll
- Hide Campaign column
- Sticky first column (Channel)

#### Desktop (1280px+)

**All components**: As specified in detailed component sections above

### Responsive Typography

| Element | Mobile | Tablet | Desktop |
|---------|--------|--------|---------|
| Page Title | 24px | 28px | 32px |
| Section Header | 18px | 20px | 24px |
| KPI Value | 28px | 32px | 36px |
| KPI Label | 12px | 13px | 14px |
| Body Text | 14px | 14px | 14px |
| Caption | 12px | 12px | 12px |

### Images & Icons

**Scalable Icons**:
- Use SVG format for all icons
- Sizes: 16px, 20px, 24px, 32px
- Maintain aspect ratio
- Color: Inherit from parent or theme

**Responsive Images**:
- Use srcset for different resolutions
- Lazy load below-the-fold images
- Provide WebP with JPEG/PNG fallback

---

## State Management

### Component States

#### KPI Tiles
- **Default**: Shows current period data
- **Loading**: Skeleton loader with shimmer
- **Error**: Red border, error icon, retry button
- **Compare Mode**: Shows comparison badge below value
- **Hover**: Subtle scale + shadow (desktop only)
- **Focus**: 2px blue outline

#### Date Selector
- **Default**: Shows current selection
- **Open**: Dropdown/modal with options
- **Custom**: Date picker overlay
- **Loading**: Disabled with spinner
- **Compare Active**: Checkbox checked, shows "vs Previous 28 Days"

#### Funnel
- **Default**: Shows current period funnel
- **Loading**: Skeleton bars with shimmer
- **Stage Hover**: Highlight bar, show tooltip
- **Stage Click**: Navigate to filtered leads
- **Empty**: "No data" message with illustration

#### Levers
- **Collapsed**: Shows primary metric + sparkline
- **Expanded**: Shows full breakdown
- **Loading**: Shimmer on expanded content only
- **Target Met**: Green checkmark indicator
- **Target Missed**: Red warning indicator

#### Sources Table
- **Default**: Shows all sources, sorted by revenue desc
- **Sorted**: Column header shows direction arrow
- **Filtered**: Shows "Filtered (X of Y)" in footer
- **Row Hover**: Background color change
- **Row Selected**: Checkbox checked, highlight row
- **Loading**: Skeleton rows
- **Empty**: No data illustration + CTA

#### Exceptions
- **New Alert**: Slide-in animation from top
- **Snoozed**: Hidden from view, stored in state
- **Dismissed**: Removed with fade-out animation
- **Expanded**: Shows additional context (optional)
- **Empty**: Success message with illustration

### Data Refresh Strategy

**Auto-Refresh**:
- Frequency: Every 5 minutes
- Components: Exceptions list only
- Behavior: Silent update (no loading spinner)
- Indicator: Small "Updated 2m ago" timestamp

**Manual Refresh**:
- Trigger: Pull-to-refresh (mobile) or Refresh button (desktop)
- Behavior: Shows loading overlay on all components
- Feedback: Success toast "Dashboard updated"

**Real-Time Updates**:
- Via WebSocket for critical alerts
- New exceptions: Toast notification + badge on bell icon
- Lead status changes: Live update in funnel counts

### Persistence

**LocalStorage**:
- Date range selection (key: `dashboard_date_range`)
- Compare mode state (key: `dashboard_compare_mode`)
- Expanded levers (key: `dashboard_expanded_levers`)
- Table sort/filter state (key: `dashboard_table_state`)
- Snoozed alerts (key: `dashboard_snoozed_alerts`)

**Session Storage**:
- Scroll position (for back-navigation restoration)
- Active drill-down filters

**Cookies**:
- User preferences (theme, timezone)
- Expiry: 1 year

---

## Accessibility Requirements

### WCAG 2.1 Level AA Compliance

#### Perceivable

**1.1 Text Alternatives**:
- All icons have aria-label or aria-labelledby
- Sparklines/charts have text alternatives in tooltips
- Decorative images marked with alt="" or role="presentation"

**1.3 Adaptable**:
- Semantic HTML throughout (header, nav, main, section, article)
- Proper heading hierarchy (h1 → h2 → h3, no skipping)
- Tables use thead, tbody, th with scope attribute
- Form inputs have associated labels (explicit or aria-labelledby)

**1.4 Distinguishable**:
- Color contrast minimum 4.5:1 (normal text), 3:1 (large text)
- Never rely on color alone (always pair with icon/text)
- Focus indicators visible with 2px outline, 4.5:1 contrast
- Text resizable up to 200% without horizontal scroll
- No background images behind text

#### Operable

**2.1 Keyboard Accessible**:
- All interactive elements reachable via Tab
- Logical tab order (top to bottom, left to right)
- No keyboard traps (can always exit modals/dropdowns)
- Shortcuts documented and non-conflicting

**2.2 Enough Time**:
- No time limits on interactions
- Auto-refresh can be paused (future enhancement)
- Snoozed alerts persist across sessions

**2.3 Seizures**:
- No flashing content >3 times per second
- Animations respect prefers-reduced-motion

**2.4 Navigable**:
- Skip-to-content link for keyboard users
- Page title describes content: "Analytics Dashboard - LocalFix.ai"
- Breadcrumbs for drill-down navigation
- Focus order follows visual layout

#### Understandable

**3.1 Readable**:
- Language attribute on html element (lang="en-US")
- Plain language in labels and instructions
- Abbreviations defined on first use or in tooltips

**3.2 Predictable**:
- Consistent navigation across pages
- Consistent component styling (buttons, links, forms)
- No unexpected context changes on focus
- Form submission requires explicit action (button click)

**3.3 Input Assistance**:
- Error messages are descriptive and actionable
- Form validation provides specific guidance
- Confirmation dialogs for destructive actions
- Suggestions for correcting mistakes

#### Robust

**4.1 Compatible**:
- Valid HTML5 (no duplicate IDs, proper nesting)
- ARIA roles used correctly (role="button", role="alert", etc.)
- Status messages use aria-live for screen readers
- Tested with VoiceOver (macOS/iOS), NVDA (Windows), TalkBack (Android)

### Screen Reader Support

**Announcements**:
- Date range change: "Date range changed to Last 28 Days"
- Data loaded: "Analytics data updated"
- New exception: "New critical alert: 12 leads need immediate contact"
- Sort applied: "Table sorted by Revenue, descending"

**Live Regions**:
```html
<div aria-live="polite" aria-atomic="true" class="sr-only">
  Analytics data updated. 245 qualified leads, 52 jobs won.
</div>
```

**Hidden Content**:
- Use `.sr-only` class for screen-reader-only text
- Provide context for icons: "Trend up" not just "↑"
- Describe visualizations: "Funnel chart showing 245 qualified leads converting to 52 won jobs"

### ARIA Patterns

**KPI Tile**:
```html
<div role="article" aria-labelledby="kpi-revenue-label">
  <h3 id="kpi-revenue-label">Booked Job Revenue</h3>
  <p aria-label="$12,450, up 15% versus previous period">
    $12,450
    <span aria-hidden="true">↑ +15%</span>
  </p>
</div>
```

**Funnel**:
```html
<div role="img" aria-label="Conversion funnel: 245 qualified leads, 191 contacted (78%), 124 booked (51%), 52 won (21%)">
  <!-- Visual bars here -->
</div>
```

**Sortable Table**:
```html
<th scope="col" aria-sort="descending">
  <button aria-label="Sort by Revenue, currently descending">
    Revenue
    <span aria-hidden="true">↓</span>
  </button>
</th>
```

**Exception Alert**:
```html
<div role="alert" aria-labelledby="alert-title" aria-describedby="alert-desc">
  <h3 id="alert-title">12 leads require immediate contact</h3>
  <p id="alert-desc">Speed-to-lead target missed. Last updated 5 minutes ago.</p>
</div>
```

### Reduced Motion Support

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }

  /* Still allow opacity transitions for UX */
  .fade-transition {
    transition: opacity 150ms ease !important;
  }
}
```

---

## Performance Considerations

### Load Time Targets

- **First Contentful Paint (FCP)**: <1.5s
- **Largest Contentful Paint (LCP)**: <2.5s
- **Time to Interactive (TTI)**: <3.5s
- **Cumulative Layout Shift (CLS)**: <0.1
- **First Input Delay (FID)**: <100ms

### Optimization Strategies

#### Critical Rendering Path

1. **Inline Critical CSS**:
   - Above-the-fold styles in `<head>`
   - Size: <14KB
   - Includes: Layout, typography, header, scorecard

2. **Defer Non-Critical JS**:
   - Charts library: Load after LCP
   - Analytics/tracking: Load asynchronously
   - Third-party scripts: Defer or async

3. **Preconnect to Origins**:
   ```html
   <link rel="preconnect" href="https://api.localfix.ai">
   <link rel="dns-prefetch" href="https://cdn.localfix.ai">
   ```

#### Data Loading

**API Request Batching**:
- Single endpoint for all dashboard data
- Response includes: KPIs, funnel, levers, sources, exceptions
- Reduces round-trips from 6 to 1

**Payload Size**:
- Use gzip/brotli compression (target: 70% reduction)
- Paginate sources table (50 rows max)
- Limit sparkline data points (7-14 days max)

**Caching Strategy**:
- Browser cache: 5 minutes for dashboard data
- CDN cache: 1 minute for aggregate endpoints
- LocalStorage: Persist previous data for instant initial render

#### Rendering Performance

**Virtualization**:
- Sources table: Only render visible rows (react-window)
- Scrollable lists: Lazy-render off-screen items

**Image Optimization**:
- Icons: Use SVG sprites (single HTTP request)
- Charts: Render to Canvas for large datasets
- Logos: WebP with JPEG fallback, 2x resolution

**Animation Performance**:
- Use `transform` and `opacity` only (GPU-accelerated)
- Avoid animating `height`, `width`, `top`, `left`
- Use `will-change` sparingly (memory cost)

**Code Splitting**:
- Route-based splitting: Dashboard vs Detail pages
- Component-based: Lazy-load modals, charts on interaction
- Vendor bundle: Separate from app code

#### Mobile-Specific

**Reduce Payload**:
- Mobile: Skip sparklines on initial load, load on scroll
- Simplified tables: Card layout requires less data

**Touch Optimization**:
- Passive event listeners for scroll performance
- Debounce expensive operations (search, filter)

**Network Awareness**:
- Detect slow connections (navigator.connection.effectiveType)
- Reduce sparkline resolution on slow networks
- Show "Loading optimized for your connection" message

### Bundle Size Budget

| Category | Budget | Notes |
|----------|--------|-------|
| Initial HTML | 50 KB | Includes inline CSS |
| Critical CSS | 14 KB | Above-the-fold only |
| JavaScript (main) | 150 KB | Gzipped |
| JavaScript (vendor) | 200 KB | React, charting libs |
| Total Initial Load | 414 KB | Before lazy-loads |

### Monitoring

**Metrics to Track**:
- Real User Monitoring (RUM) via Google Analytics
- Core Web Vitals: LCP, FID, CLS
- Custom metrics: Time to first KPI render, API response time
- Error rate: Client-side errors, failed API calls

**Alerts**:
- LCP >3s: Investigate rendering bottleneck
- API errors >5%: Backend issue
- Bounce rate >60%: UX or performance problem

---

## Design System Integration

### Component Library

Recommended: **Tailwind CSS + Headless UI** or **Material-UI**

**Rationale**:
- Tailwind: Utility-first, small bundle size, easy customization
- Headless UI: Accessible primitives for complex components
- Material-UI: Complete system if React-based

### Shared Components

**From Design System**:
- Button variants (primary, secondary, tertiary, danger)
- Input fields (text, select, date picker)
- Card container with shadow variants
- Modal/Dialog with overlay
- Toast/Notification system
- Tooltip component
- Spinner/Loading indicators
- Badge/Chip for status indicators

**Custom Components** (Dashboard-Specific):
- KPI Tile with sparkline
- Funnel visualization
- Lever card with expand/collapse
- Exception alert card
- Sources table with sorting

### Theming

**CSS Variables for Easy Customization**:
```css
:root {
  --color-primary: #3B82F6;
  --color-success: #10B981;
  --color-warning: #F59E0B;
  --color-error: #EF4444;

  --color-text-primary: #111827;
  --color-text-secondary: #6B7280;
  --color-text-tertiary: #9CA3AF;

  --color-background: #F9FAFB;
  --color-surface: #FFFFFF;

  --spacing-unit: 8px;
  --border-radius: 12px;

  --font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-size-base: 14px;
}
```

**Dark Mode Support** (Future):
- Invert color scheme for surfaces
- Maintain contrast ratios for accessibility
- Toggle in user preferences

---

## Documentation & Handoff

### For Developers

**Figma/Sketch Files**:
- High-fidelity mockups with annotations
- Component library with variants
- Responsive breakpoint examples
- Interaction flow diagrams

**Technical Specifications**:
- API endpoint documentation (see backend spec)
- Data structure examples (JSON payloads)
- State management requirements
- Performance budgets and targets

**Component Breakdown**:
```
/components
  /dashboard
    KPITile.tsx
    DateRangeSelector.tsx
    FunnelVisualization.tsx
    LeversPanel.tsx
    SourcesTable.tsx
    ExceptionsList.tsx
  /shared
    Button.tsx
    Card.tsx
    Sparkline.tsx
    Tooltip.tsx
```

### For Stakeholders

**User Flows**:
1. Morning check-in (mobile)
2. Problem investigation (desktop)
3. Weekly performance review
4. Responding to exceptions

**Success Metrics**:
- Time to identify issues: <30 seconds
- User satisfaction (NPS): >70
- Daily active usage: >80% of providers
- Exception resolution rate: >90% within 24h

### Testing Checklist

**Functional Testing**:
- [ ] All KPI tiles display correct data
- [ ] Date range selector updates all components
- [ ] Compare mode shows accurate comparisons
- [ ] Funnel drill-down navigates correctly
- [ ] Levers expand/collapse smoothly
- [ ] Sources table sorts and filters correctly
- [ ] Exceptions show relevant alerts
- [ ] Action buttons navigate to correct pages

**Cross-Browser Testing**:
- [ ] Chrome (latest, -1 version)
- [ ] Safari (latest, iOS Safari)
- [ ] Firefox (latest)
- [ ] Edge (latest)

**Device Testing**:
- [ ] iPhone 13 Pro (390×844)
- [ ] Samsung Galaxy S21 (360×800)
- [ ] iPad Pro 11" (834×1194)
- [ ] MacBook Pro 14" (1512×982 at 2x)
- [ ] Desktop 1920×1080

**Accessibility Testing**:
- [ ] VoiceOver navigation (macOS/iOS)
- [ ] NVDA screen reader (Windows)
- [ ] Keyboard-only navigation
- [ ] Color contrast verification (Stark plugin)
- [ ] Focus indicator visibility
- [ ] WCAG 2.1 AA automated scan (axe DevTools)

**Performance Testing**:
- [ ] Lighthouse score >90 (all categories)
- [ ] Network throttling (Fast 3G)
- [ ] Large dataset (1000+ leads)
- [ ] Slow API response (3s delay)

---

## Iteration & Feedback

### User Testing Plan

**Phase 1: Prototype Testing** (Week 1-2)
- 5 users: 3 "Busy Bob" personas, 2 "Manager Mary"
- Tasks: Morning check-in, identify issue, adjust budget
- Method: Moderated remote sessions (30 min each)
- Measure: Task success rate, time-on-task, SUS score

**Phase 2: Beta Release** (Week 3-4)
- 20 early adopters
- Instrumented with analytics (Mixpanel/Amplitude)
- Measure: Daily active users, feature adoption, retention
- Feedback: In-app survey + weekly feedback calls

**Phase 3: General Availability** (Week 5+)
- All users
- Continuous monitoring: Hotjar for session recordings
- Measure: NPS, feature requests, support tickets
- Iteration: Bi-weekly updates based on data

### Known Limitations & Future Enhancements

**V1.0 Limitations**:
- No custom dashboard layout (fixed component order)
- Limited export options (CSV only)
- No team collaboration features
- Single timezone support

**Roadmap**:
- V1.1: Drag-and-drop dashboard customization
- V1.2: Advanced filtering (multi-select, date ranges)
- V1.3: Scheduled reports via email
- V2.0: Predictive analytics and recommendations
- V2.0: Multi-location management for franchises

---

## Conclusion

This analytics dashboard is designed to transform complex lead-to-revenue data into clear, actionable insights for local service providers. By prioritizing:

1. **Clarity**: Glanceable KPIs and intuitive visualizations
2. **Actionability**: Exception alerts that drive immediate value
3. **Accessibility**: WCAG 2.1 AA compliance for all users
4. **Performance**: Sub-3s load times on 3G networks
5. **Responsiveness**: Mobile-first design for on-the-go decision making

We empower "Busy Bob" to spot problems in 30 seconds and enable "Manager Mary" to conduct deep analysis in minutes.

**Next Steps**:
1. Review and approve UX specification
2. Create high-fidelity mockups in Figma
3. Develop component library and design system
4. Build and test frontend implementation
5. Conduct user testing and iterate

**Questions or Feedback**:
Contact Sally (UX Expert) for design clarifications or to discuss user research findings.

---

**Document Version**: 1.0
**Last Updated**: 2025-10-28
**Status**: Ready for Development
**Approved By**: [Pending Review]
