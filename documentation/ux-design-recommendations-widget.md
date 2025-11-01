# In-Chat Recommendation Widget Design Specification

**File**: `recommendations.html`
**Purpose**: Display 2 vetted provider cards inline within ChatGPT conversation
**Constraints**: Must work within ChatGPT CSP sandbox, no external resources

---

## Design Overview

The recommendation widget displays two horizontally-arranged provider cards in a clean, scannable format. Each card presents essential decision-making information: provider identity, trust signals (ratings, badges), social proof (testimonials), and a clear call-to-action.

### Visual Hierarchy Goals
1. **Name & Rating** — Immediate trust assessment
2. **Licensed/Insured badges** — Compliance verification
3. **Testimonial snippet** — Emotional connection
4. **Service area** — Geographic relevance
5. **CTA button** — Clear next step

---

## Layout Structure

```
┌────────────────────────────────────────────────────────────────────┐
│                    Recommended Providers                            │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌──────────────────────────┐  ┌──────────────────────────┐      │
│  │  [CARD 1]                │  │  [CARD 2]                │      │
│  │  ┌────┐                  │  │  ┌────┐                  │      │
│  │  │Logo│  Provider Name   │  │  │Logo│  Provider Name   │      │
│  │  └────┘                  │  │  └────┘                  │      │
│  │  ★★★★★ 4.8 (127)        │  │  ★★★★☆ 4.6 (94)         │      │
│  │  [Licensed] [Insured]    │  │  [Licensed] [Insured]    │      │
│  │                          │  │                          │      │
│  │  "Quick response, great  │  │  "Professional and       │      │
│  │   work!" — Sarah M.      │  │   reliable." — John K.   │      │
│  │                          │  │                          │      │
│  │  📍 Salt Lake City       │  │  📍 West Valley City     │      │
│  │                          │  │                          │      │
│  │  [Choose & schedule] →   │  │  [Choose & schedule] →   │      │
│  └──────────────────────────┘  └──────────────────────────┘      │
│                                                                     │
└────────────────────────────────────────────────────────────────────┘
```

---

## Component Specifications

### Container
```
┌─ Recommendation Widget Container ──────────────────────────────┐
│ Background: #FFFFFF (semantic.background.secondary)             │
│ Border: 1px solid #D1D5DB (neutral.gray.300)                   │
│ Border Radius: 12px                                             │
│ Padding: 24px                                                   │
│ Box Shadow: 0 4px 6px -1px rgba(0,0,0,0.1)                    │
│ Max Width: 100% (mobile) / 800px (desktop)                     │
│ Margin: 16px 0                                                  │
└─────────────────────────────────────────────────────────────────┘
```

**CSS-in-JS Example:**
```javascript
const WidgetContainer = styled.div`
  background: ${theme.colors.semantic.background.secondary};
  border: 1px solid ${theme.colors.neutral.gray[300]};
  border-radius: ${theme.borderRadius.lg};
  padding: ${theme.spacing[6]};
  box-shadow: ${theme.shadow.base};
  max-width: 800px;
  margin: ${theme.spacing[4]} 0;

  @media (max-width: ${theme.breakpoints.mobile}) {
    padding: ${theme.spacing[4]};
    max-width: 100%;
  }
`;
```

### Header Section
```
Component: Widget Header
─────────────────────────
Text: "Recommended Providers"
Font: Inter Semibold
Size: 20px (typography.fontSize.xl)
Color: #111827 (neutral.gray.900)
Line Height: 28px
Margin Bottom: 20px
Text Align: Center (mobile) / Left (desktop)
```

### Provider Card

#### Card Container
```
┌─ Provider Card ─────────────────────────────────────────────────┐
│ Display: Inline-block (desktop) / Block (mobile)                │
│ Width: calc(50% - 8px) (desktop) / 100% (mobile)               │
│ Background: #F9FAFB (neutral.gray.50)                          │
│ Border: 1px solid #E5E7EB (neutral.gray.200)                   │
│ Border Radius: 10px                                             │
│ Padding: 16px                                                   │
│ Margin: 0 8px 16px 0 (desktop) / 0 0 16px 0 (mobile)          │
│ Transition: all 200ms ease                                      │
│                                                                  │
│ :hover (desktop only)                                           │
│   Border: 1px solid #2D6AE3                                    │
│   Box Shadow: 0 10px 15px -3px rgba(0,0,0,0.1)                │
│   Transform: translateY(-2px)                                   │
└──────────────────────────────────────────────────────────────────┘
```

**Tailwind Classes:**
```html
<div class="inline-block w-[calc(50%-8px)] bg-gray-50 border border-gray-200
            rounded-[10px] p-4 mr-2 mb-4 transition-all duration-200
            hover:border-blue-600 hover:shadow-md hover:-translate-y-0.5
            md:inline-block md:w-[calc(50%-8px)]
            max-md:block max-md:w-full max-md:mr-0">
```

#### Provider Header (Logo + Name)
```
┌─ Provider Header Section ───────────────────────────────────────┐
│ Display: Flex                                                    │
│ Align Items: Center                                             │
│ Gap: 12px                                                        │
│ Margin Bottom: 12px                                             │
│                                                                  │
│ Logo                                                             │
│ ├─ Size: 48px × 48px                                           │
│ ├─ Border Radius: 8px                                           │
│ ├─ Object Fit: Cover                                            │
│ ├─ Background: #FFFFFF (if no logo)                            │
│ ├─ Border: 1px solid #D1D5DB                                   │
│ └─ Alt Text: "[Provider Name] logo"                            │
│                                                                  │
│ Provider Name                                                    │
│ ├─ Font: Inter Semibold                                         │
│ ├─ Size: 18px (typography.fontSize.lg)                         │
│ ├─ Color: #111827 (neutral.gray.900)                           │
│ ├─ Line Height: 24px                                            │
│ └─ Truncate: Text ellipsis after 25 chars                      │
└──────────────────────────────────────────────────────────────────┘
```

#### Star Rating Display
```
┌─ Star Rating Component ─────────────────────────────────────────┐
│ Display: Flex                                                    │
│ Align Items: Center                                             │
│ Gap: 6px                                                         │
│ Margin Bottom: 10px                                             │
│                                                                  │
│ Star Icons (SVG)                                                │
│ ├─ Size: 16px × 16px (sizing.icon.sm)                         │
│ ├─ Filled stars: #F59E0B (amber.500)                          │
│ ├─ Empty stars: #D1D5DB (gray.300)                            │
│ ├─ Display: Inline-flex (5 stars total)                       │
│ └─ ARIA: aria-label="Rated {rating} out of 5 stars"           │
│                                                                  │
│ Rating Text                                                      │
│ ├─ Font: Inter Medium                                           │
│ ├─ Size: 16px (typography.fontSize.base)                       │
│ ├─ Color: #111827 (neutral.gray.900)                           │
│ └─ Format: "{rating} ({review_count})"                         │
│     Example: "4.8 (127)"                                        │
└──────────────────────────────────────────────────────────────────┘
```

**SVG Star Icon:**
```html
<!-- Filled Star -->
<svg width="16" height="16" viewBox="0 0 20 20" fill="#F59E0B"
     aria-hidden="true">
  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0
           00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0
           00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1
           1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1
           1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0
           00.951-.69l1.07-3.292z"/>
</svg>

<!-- Empty Star -->
<svg width="16" height="16" viewBox="0 0 20 20" fill="#D1D5DB"
     aria-hidden="true">
  [same path as above]
</svg>
```

#### Badge Group (Licensed/Insured)
```
┌─ Badge Group ───────────────────────────────────────────────────┐
│ Display: Flex                                                    │
│ Gap: 8px                                                         │
│ Margin Bottom: 12px                                             │
│                                                                  │
│ Individual Badge                                                 │
│ ├─ Display: Inline-flex                                         │
│ ├─ Align Items: Center                                          │
│ ├─ Gap: 4px                                                      │
│ ├─ Padding: 4px 8px                                            │
│ ├─ Background: #ECFDF5 (green.50)                              │
│ ├─ Border: 1px solid #10B981 (green.500)                       │
│ ├─ Border Radius: 9999px (full pill)                           │
│ ├─ Font: Inter Medium                                           │
│ ├─ Size: 12px (typography.fontSize.xs)                         │
│ ├─ Color: #065F46 (green.800)                                  │
│ └─ Icon: Checkmark SVG (12px, green.600)                       │
│                                                                  │
│ ARIA: role="list" for group, role="listitem" for badges        │
└──────────────────────────────────────────────────────────────────┘
```

**Badge HTML:**
```html
<div role="list" aria-label="Compliance badges">
  <span role="listitem"
        class="inline-flex items-center gap-1 px-2 py-1 bg-green-50
               border border-green-500 rounded-full text-xs font-medium
               text-green-800">
    <svg width="12" height="12" viewBox="0 0 20 20" fill="#059669">
      <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8
                 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8
                 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
    </svg>
    Licensed
  </span>
  <span role="listitem" class="[same classes as above]">
    <svg>[checkmark]</svg>
    Insured
  </span>
</div>
```

#### Testimonial Section
```
┌─ Testimonial Block ─────────────────────────────────────────────┐
│ Background: #FFFFFF                                              │
│ Border Left: 3px solid #2D6AE3 (blue.600)                      │
│ Padding: 10px 12px                                              │
│ Border Radius: 4px                                              │
│ Margin Bottom: 12px                                             │
│                                                                  │
│ Quote Text                                                       │
│ ├─ Font: Inter Regular (italic)                                 │
│ ├─ Size: 14px (typography.fontSize.sm)                         │
│ ├─ Color: #4B5563 (gray.600)                                   │
│ ├─ Line Height: 20px                                            │
│ ├─ Max Lines: 2 (ellipsis overflow)                            │
│ └─ Format: "{quote text}"                                       │
│                                                                  │
│ Attribution                                                      │
│ ├─ Font: Inter Medium                                           │
│ ├─ Size: 12px (typography.fontSize.xs)                         │
│ ├─ Color: #6B7280 (gray.500)                                   │
│ ├─ Margin Top: 4px                                              │
│ └─ Format: "— {first name} {last initial}."                    │
└──────────────────────────────────────────────────────────────────┘
```

#### Service Area Chip
```
┌─ Service Area Chip ─────────────────────────────────────────────┐
│ Display: Inline-flex                                             │
│ Align Items: Center                                             │
│ Gap: 4px                                                         │
│ Padding: 6px 10px                                               │
│ Background: #EFF6FF (blue.50)                                   │
│ Border: 1px solid #93C5FD (blue.300)                           │
│ Border Radius: 6px                                              │
│ Margin Bottom: 16px                                             │
│                                                                  │
│ Icon                                                             │
│ ├─ Type: Map pin / location icon                               │
│ ├─ Size: 14px                                                   │
│ └─ Color: #2D6AE3 (blue.600)                                   │
│                                                                  │
│ Text                                                             │
│ ├─ Font: Inter Medium                                           │
│ ├─ Size: 13px                                                   │
│ ├─ Color: #1F56C7 (blue.700)                                   │
│ └─ Format: "{city name}" or "{city}, {state}"                  │
└──────────────────────────────────────────────────────────────────┘
```

#### CTA Button
```
┌─ Choose & Schedule Button ──────────────────────────────────────┐
│ Display: Block                                                   │
│ Width: 100%                                                      │
│ Height: 44px (sizing.touchTarget.minimum)                       │
│ Background: #2D6AE3 (blue.600)                                  │
│ Color: #FFFFFF                                                   │
│ Font: Inter Semibold                                             │
│ Size: 16px (typography.fontSize.base)                           │
│ Border: None                                                     │
│ Border Radius: 10px (borderRadius.md)                           │
│ Padding: 12px 20px                                              │
│ Cursor: Pointer                                                  │
│ Transition: background 200ms, transform 150ms                   │
│                                                                  │
│ Icon (Arrow Right)                                               │
│ ├─ Size: 16px                                                   │
│ ├─ Color: #FFFFFF                                               │
│ ├─ Position: Right aligned                                      │
│ └─ Margin Left: 8px                                             │
│                                                                  │
│ :hover state                                                     │
│ ├─ Background: #1F56C7 (blue.700)                              │
│ └─ Transform: translateY(-1px)                                  │
│                                                                  │
│ :active state                                                    │
│ ├─ Background: #1E40AF (blue.800)                              │
│ └─ Transform: translateY(0)                                     │
│                                                                  │
│ :focus state                                                     │
│ ├─ Outline: None                                                │
│ └─ Box Shadow: 0 0 0 3px rgba(45,106,227,0.3)                 │
│                                                                  │
│ ARIA Attributes                                                  │
│ ├─ role="button"                                                │
│ └─ aria-label="Choose and schedule with {provider name}"       │
└──────────────────────────────────────────────────────────────────┘
```

**Complete Button Example:**
```javascript
const CTAButton = styled.button`
  display: block;
  width: 100%;
  min-height: ${theme.sizing.touchTarget.minimum};
  background: ${theme.colors.primary.blue[600]};
  color: ${theme.colors.semantic.text.inverse};
  font-family: ${theme.typography.fontFamily.primary};
  font-weight: ${theme.typography.fontWeight.semibold};
  font-size: ${theme.typography.fontSize.base};
  border: none;
  border-radius: ${theme.borderRadius.md};
  padding: ${theme.spacing[3]} ${theme.spacing[5]};
  cursor: pointer;
  transition: background ${theme.transitions.base},
              transform ${theme.transitions.fast};

  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${theme.spacing[2]};

  &:hover {
    background: ${theme.colors.primary.blue[700]};
    transform: translateY(-1px);
  }

  &:active {
    background: ${theme.colors.primary.blue[800]};
    transform: translateY(0);
  }

  &:focus-visible {
    outline: none;
    box-shadow: ${theme.shadow.focus};
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    transform: none;
  }
`;
```

---

## Responsive Behavior

### Mobile (< 768px)
- **Cards stack vertically** (100% width each)
- **Padding reduced** to 16px on container
- **Header centered**
- **Touch targets maintained** at minimum 44px
- **Hover effects disabled**, only :active states
- **Font sizes maintained** (no reduction)

### Tablet (768px - 1023px)
- **Cards remain side-by-side** at 50% width
- **Slight padding reduction** to 20px
- **Gaps reduced** to 12px between cards

### Desktop (≥ 1024px)
- **Full specifications** as detailed above
- **Hover effects active**
- **Maximum width** enforced at 800px
- **Center-aligned** in chat container

**Responsive CSS Example:**
```css
.recommendation-container {
  padding: 24px;
  max-width: 800px;
}

.card-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.provider-card {
  flex: 1 1 calc(50% - 8px);
  min-width: 280px;
}

@media (max-width: 767px) {
  .recommendation-container {
    padding: 16px;
  }

  .card-grid {
    flex-direction: column;
  }

  .provider-card {
    flex: 1 1 100%;
    margin-right: 0;
  }

  .provider-card:hover {
    transform: none;
    border-color: #E5E7EB; /* Disable hover on mobile */
  }
}
```

---

## Accessibility Specifications

### WCAG AA Compliance

#### Color Contrast Ratios
- **Primary text (#111827) on white**: 16.1:1 ✓ (AAA)
- **Secondary text (#4B5563) on white**: 7.7:1 ✓ (AAA)
- **Button text (white) on blue (#2D6AE3)**: 4.8:1 ✓ (AA)
- **Badge text (#065F46) on green bg (#ECFDF5)**: 10.2:1 ✓ (AAA)
- **Service area text (#1F56C7) on light blue (#EFF6FF)**: 8.1:1 ✓ (AAA)

#### Keyboard Navigation
```
Tab Order:
1. Card 1 → Button
2. Card 2 → Button

Focus States:
- Visible 3px blue outline (rgba(45,106,227,0.3))
- 2px offset from element edge
- Persistent until blur
```

#### Screen Reader Support
```html
<section aria-label="Recommended service providers" role="region">
  <h2 class="sr-only">Two vetted providers in your area</h2>

  <article aria-labelledby="provider-1-name" class="provider-card">
    <div class="provider-header">
      <img src="..." alt="ABC Plumbing logo" />
      <h3 id="provider-1-name">ABC Plumbing</h3>
    </div>

    <div class="rating" role="img"
         aria-label="Rated 4.8 out of 5 stars based on 127 reviews">
      <svg aria-hidden="true"><!-- stars --></svg>
      <span aria-hidden="true">4.8 (127)</span>
    </div>

    <ul role="list" aria-label="Compliance badges">
      <li role="listitem">
        <span>Licensed</span>
      </li>
      <li role="listitem">
        <span>Insured</span>
      </li>
    </ul>

    <blockquote>
      <p>"Quick response, great work!"</p>
      <footer>— Sarah M.</footer>
    </blockquote>

    <div class="service-area">
      <svg aria-hidden="true"><!-- pin icon --></svg>
      <span>Salt Lake City</span>
    </div>

    <button
      type="button"
      aria-label="Choose and schedule appointment with ABC Plumbing"
      onclick="openScheduler('provider-1')">
      Choose & schedule
      <svg aria-hidden="true"><!-- arrow icon --></svg>
    </button>
  </article>

  <!-- Card 2 with similar structure -->
</section>
```

#### Additional ARIA Patterns
- **Live region** for error messages: `aria-live="polite"`
- **Loading states**: `aria-busy="true"` during API calls
- **Disabled states**: `aria-disabled="true"` if provider unavailable

---

## Interaction States

### Button States
```
Default:
  Background: #2D6AE3
  Cursor: pointer

Hover (desktop only):
  Background: #1F56C7
  Transform: translateY(-1px)
  Shadow: 0 4px 6px rgba(0,0,0,0.1)

Active/Pressed:
  Background: #1E40AF
  Transform: translateY(0)

Focus:
  Outline: none
  Box-shadow: 0 0 0 3px rgba(45,106,227,0.3)

Loading:
  Background: #93C5FD (disabled blue)
  Cursor: wait
  Pointer-events: none
  Content: "Loading..." with spinner icon

Disabled:
  Background: #D1D5DB (gray)
  Color: #9CA3AF
  Cursor: not-allowed
```

### Card Interaction
```
Desktop Hover:
  Border: #2D6AE3
  Shadow: 0 10px 15px -3px rgba(0,0,0,0.1)
  Transform: translateY(-2px)
  Transition: 200ms ease

Mobile (touch only):
  No hover effect
  Active state: slight opacity reduction (0.9)
```

---

## CSP Compliance for ChatGPT

### Inline Styles Approach
Since external stylesheets may be blocked, use inline `<style>` tag in widget HTML:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'self'; style-src 'unsafe-inline';">
  <title>LocalFix Provider Recommendations</title>
  <style>
    /* All CSS inlined here following specifications above */
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 16px;
      line-height: 1.5;
      color: #111827;
    }

    .widget-container {
      background: #FFFFFF;
      border: 1px solid #D1D5DB;
      border-radius: 12px;
      padding: 24px;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);
      max-width: 800px;
      margin: 16px auto;
    }

    /* ... rest of styles ... */
  </style>
</head>
<body>
  <!-- Widget HTML structure -->
</body>
</html>
```

### No External Resources
- **Fonts**: Use system font stack, no Google Fonts CDN
- **Icons**: Inline SVG only, no icon fonts
- **Images**: Base64 encode small logos or use data URLs
- **Scripts**: Inline JavaScript only if needed

---

## Loading & Error States

### Loading State
```
┌─ Loading Widget ────────────────────────────────────────────────┐
│                                                                  │
│        ┌───────────────────────────────────────┐               │
│        │  [Spinner Animation]                  │               │
│        │  Finding providers near you...        │               │
│        └───────────────────────────────────────┘               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

Specifications:
- Centered spinner (32px, blue.600)
- Text: Inter Medium, 16px, gray.600
- Aria: aria-live="polite" aria-busy="true"
- Min height: 200px to prevent layout shift
```

### Error State
```
┌─ Error Widget ──────────────────────────────────────────────────┐
│                                                                  │
│        ┌───────────────────────────────────────┐               │
│        │  ⚠️  No providers available           │               │
│        │                                        │               │
│        │  We couldn't find providers in        │               │
│        │  your area. Try expanding your        │               │
│        │  search radius or check back later.   │               │
│        │                                        │               │
│        │  [Try again]                          │               │
│        └───────────────────────────────────────┘               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

Specifications:
- Warning icon: 24px, amber.500
- Heading: Inter Semibold, 18px, gray.900
- Body: Inter Regular, 14px, gray.600
- Button: Secondary style (white bg, blue border)
- Aria: role="alert" aria-live="assertive"
```

### Empty State (No Results)
```html
<div role="status" aria-live="polite" class="empty-state">
  <svg width="48" height="48" viewBox="0 0 24 24" fill="#9CA3AF">
    <!-- Search icon -->
  </svg>
  <h3>No providers found</h3>
  <p>Try adjusting your location or service type</p>
</div>
```

---

## Performance Considerations

### Target Metrics
- **Initial render**: < 100ms
- **Interaction response**: < 50ms (button click to scheduler open)
- **Asset size**: < 15KB total (HTML + CSS + inline SVG)

### Optimization Strategies
1. **Inline critical CSS** (above the fold)
2. **Lazy load testimonial** text if cards scroll
3. **Debounce hover effects** to prevent jank
4. **Use CSS transforms** (GPU-accelerated) over position changes
5. **Minimize repaints** with will-change hints

```css
.provider-card {
  will-change: transform, box-shadow;
  contain: layout style paint;
}
```

---

## Implementation Checklist

- [ ] Design tokens imported from `design-tokens.json`
- [ ] All text contrast ratios verified (WCAG AA minimum)
- [ ] Touch targets minimum 44px on mobile
- [ ] Keyboard navigation fully functional (Tab, Enter, Esc)
- [ ] Screen reader tested with NVDA/VoiceOver
- [ ] Responsive breakpoints tested (375px, 768px, 1024px)
- [ ] Loading state implemented with aria-busy
- [ ] Error state implemented with role="alert"
- [ ] Hover effects disabled on touch devices
- [ ] Focus indicators visible and 3px minimum
- [ ] Motion respects prefers-reduced-motion
- [ ] CSP-compliant (no external resources)
- [ ] Performance: < 100ms initial render

---

## File Structure for Implementation

```
/widgets/
  recommendations.html          # Main widget file
  /assets/
    provider-placeholder.svg    # Default logo if missing
  /styles/
    recommendations.inline.css  # For development (gets inlined)
  /scripts/
    recommendations.inline.js   # Event handlers (gets inlined)
```

---

## Design Handoff Notes

**For Developers:**
- All pixel values should use design token references
- Test on actual ChatGPT sandbox before deploying
- Verify CSP headers don't block inline styles
- Use `widgetAccessible: true` in tool definition
- Set `widgetPrefersBorder: true` for better separation

**For QA:**
- Test all 3 breakpoints with real devices
- Verify keyboard navigation without mouse
- Test with screen reader (NVDA on Windows, VoiceOver on Mac)
- Check color contrast with browser DevTools
- Validate loading states by throttling network

**For Product:**
- Testimonials should be pre-filtered to 2 lines max
- Provider names truncate elegantly at 25 characters
- Service area uses city name only (no ZIP codes shown)
- Star ratings rounded to 1 decimal place

---

**Last Updated**: 2025-10-22
**Version**: 1.0
**Status**: Ready for Development
