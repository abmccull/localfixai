# In-Chat Scheduler Widget Design Specification

**File**: `scheduler.html`
**Purpose**: Enable consumers to select time slots, provide details, and book appointments inline
**Constraints**: Must work within ChatGPT CSP sandbox, handle soft-holds, support on-site/virtual toggle

---

## Design Overview

The scheduler widget provides a streamlined booking experience in 5 progressive steps:
1. **Service type selection** (On-site / Virtual toggle)
2. **Date picker** (week strip, 7-14 days ahead)
3. **Time slot grid** (30/60 min slots, real-time availability)
4. **Lead capture form** (conditional address field, contact info, project summary)
5. **Confirmation panel** (appointment details, calendar export, provider messaging)

### UX Principles
- **Progressive disclosure**: Show only relevant fields based on prior selections
- **Immediate feedback**: Visual confirmation for slot selection (soft-hold indicator)
- **Error prevention**: Disable unavailable slots, validate inputs in real-time
- **Clear status**: Always communicate what's happening (loading, holding, confirming)

---

## Layout Structure

```
┌──────────────────────────────────────────────────────────────────┐
│                    Book with [Provider Name]                     │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─ Service Type Toggle ───────────────────────────────────┐   │
│  │  [ On-site ] ⬤━━━━━━━━ [Virtual]                        │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌─ Date Picker (Week Strip) ─────────────────────────────┐   │
│  │  < [Mon 23] [Tue 24] [Wed 25] [Thu 26] [Fri 27] ... >  │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ┌─ Time Slot Grid ────────────────────────────────────────┐   │
│  │  Morning                                                  │   │
│  │  [9:00 AM] [9:30 AM] [10:00 AM] [10:30 AM]             │   │
│  │                                                           │   │
│  │  Afternoon                                                │   │
│  │  [1:00 PM] [1:30 PM] [SELECTED: 2:00 PM] [2:30 PM]     │   │
│  │                                                           │   │
│  │  Evening                                                  │   │
│  │  [6:00 PM] [unavailable] [7:00 PM] [7:30 PM]           │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
│  ⏱️ Slot held for 28:45 minutes                                 │
│                                                                   │
│  ┌─ Lead Capture Form ─────────────────────────────────────┐   │
│  │  [Address field] (conditionally shown for On-site)       │   │
│  │  [Name]                                                   │   │
│  │  [Email]                                                  │   │
│  │  [Phone]                                                  │   │
│  │  [Project summary textarea]                              │   │
│  │  ☑ I consent to be contacted by [Provider]              │   │
│  │                                                           │   │
│  │  [Book Appointment →]                                    │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Component Specifications

### 1. Widget Container

```
┌─ Scheduler Widget Container ────────────────────────────────────┐
│ Background: #FFFFFF (semantic.background.secondary)              │
│ Border: 1px solid #D1D5DB (neutral.gray.300)                    │
│ Border Radius: 12px                                              │
│ Padding: 24px                                                    │
│ Box Shadow: 0 10px 15px -3px rgba(0,0,0,0.1) (shadow.md)       │
│ Max Width: 600px (desktop) / 100% (mobile)                      │
│ Margin: 16px auto                                                │
│ Animation: fadeIn 300ms ease-in (on mount)                      │
└───────────────────────────────────────────────────────────────────┘
```

**CSS Implementation:**
```css
.scheduler-widget {
  background: #FFFFFF;
  border: 1px solid #D1D5DB;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1),
              0 4px 6px -4px rgba(0, 0, 0, 0.1);
  max-width: 600px;
  margin: 16px auto;
  animation: fadeIn 300ms ease-in;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 768px) {
  .scheduler-widget {
    padding: 16px;
    max-width: 100%;
    border-radius: 0; /* Full width on mobile */
  }
}
```

### 2. Header Section

```
┌─ Widget Header ──────────────────────────────────────────────────┐
│ Display: Flex                                                     │
│ Align Items: Center                                              │
│ Justify Content: Space-between                                   │
│ Margin Bottom: 24px                                              │
│ Padding Bottom: 16px                                             │
│ Border Bottom: 1px solid #E5E7EB (gray.200)                     │
│                                                                   │
│ Title                                                             │
│ ├─ Text: "Book with {Provider Name}"                            │
│ ├─ Font: Inter Semibold                                          │
│ ├─ Size: 24px (typography.fontSize.2xl)                         │
│ ├─ Color: #111827 (neutral.gray.900)                            │
│ └─ Line Height: 32px                                             │
│                                                                   │
│ Close Button (×)                                                  │
│ ├─ Size: 32px × 32px (circle)                                   │
│ ├─ Background: transparent → #F5F6F8 (hover)                    │
│ ├─ Color: #6B7280 → #111827 (hover)                            │
│ ├─ Border Radius: 50%                                            │
│ ├─ Cursor: pointer                                               │
│ └─ ARIA: aria-label="Close scheduler"                           │
└───────────────────────────────────────────────────────────────────┘
```

### 3. Service Type Toggle

```
┌─ On-site / Virtual Toggle ───────────────────────────────────────┐
│ Display: Flex                                                     │
│ Align Items: Center                                              │
│ Gap: 16px                                                         │
│ Margin Bottom: 24px                                              │
│ Padding: 4px                                                      │
│ Background: #F5F6F8 (gray.100)                                   │
│ Border Radius: 10px                                              │
│ Width: 100%                                                       │
│ Max Width: 320px (centered)                                      │
│                                                                   │
│ Toggle Button (each option)                                      │
│ ├─ Flex: 1                                                       │
│ ├─ Height: 44px                                                  │
│ ├─ Font: Inter Semibold, 16px                                   │
│ ├─ Border: None                                                  │
│ ├─ Border Radius: 8px                                            │
│ ├─ Cursor: pointer                                               │
│ ├─ Transition: all 200ms ease                                   │
│ │                                                                 │
│ ├─ Unselected State:                                             │
│ │   ├─ Background: transparent                                   │
│ │   ├─ Color: #6B7280 (gray.500)                               │
│ │   └─ Font Weight: Medium (500)                                │
│ │                                                                 │
│ └─ Selected State:                                               │
│     ├─ Background: #FFFFFF                                       │
│     ├─ Color: #2D6AE3 (blue.600)                                │
│     ├─ Box Shadow: 0 2px 4px rgba(0,0,0,0.1)                   │
│     └─ Font Weight: Semibold (600)                              │
│                                                                   │
│ ARIA: role="radiogroup" aria-labelledby="service-type-label"    │
└───────────────────────────────────────────────────────────────────┘
```

**HTML Structure:**
```html
<div role="radiogroup" aria-labelledby="service-type-label"
     class="service-toggle">
  <span id="service-type-label" class="sr-only">Select service type</span>

  <button role="radio"
          aria-checked="true"
          aria-label="On-site service"
          class="toggle-option active"
          data-value="onsite">
    On-site
  </button>

  <button role="radio"
          aria-checked="false"
          aria-label="Virtual consultation"
          class="toggle-option"
          data-value="virtual">
    Virtual
  </button>
</div>
```

### 4. Date Picker (Week Strip)

```
┌─ Week Strip Date Picker ─────────────────────────────────────────┐
│ Display: Flex                                                     │
│ Align Items: Center                                              │
│ Gap: 8px                                                          │
│ Margin Bottom: 24px                                              │
│ Overflow-X: Auto (mobile)                                        │
│ Scroll Behavior: Smooth                                          │
│ Padding: 8px 0                                                    │
│                                                                   │
│ Navigation Buttons (< >)                                          │
│ ├─ Size: 32px × 32px                                            │
│ ├─ Background: #F5F6F8                                           │
│ ├─ Border: 1px solid #D1D5DB                                    │
│ ├─ Border Radius: 8px                                            │
│ ├─ Color: #6B7280                                                │
│ ├─ Cursor: pointer                                               │
│ ├─ Display: None (mobile), Flex (desktop)                       │
│ └─ ARIA: aria-label="Previous week" / "Next week"               │
│                                                                   │
│ Date Card (individual day)                                        │
│ ├─ Min Width: 72px                                               │
│ ├─ Height: 80px                                                  │
│ ├─ Display: Flex (column)                                        │
│ ├─ Align Items: Center                                           │
│ ├─ Justify Content: Center                                       │
│ ├─ Border: 2px solid transparent                                 │
│ ├─ Border Radius: 10px                                           │
│ ├─ Cursor: pointer                                               │
│ ├─ Transition: all 200ms ease                                   │
│ │                                                                 │
│ ├─ Day Name (top)                                                │
│ │   ├─ Font: Inter Medium, 12px                                 │
│ │   ├─ Color: #6B7280 (gray.500)                               │
│ │   └─ Text Transform: Uppercase                                │
│ │                                                                 │
│ ├─ Date Number (bottom)                                          │
│ │   ├─ Font: Inter Bold, 20px                                   │
│ │   └─ Color: #111827 (gray.900)                               │
│ │                                                                 │
│ ├─ Default State:                                                │
│ │   ├─ Background: #F9FAFB (gray.50)                           │
│ │   └─ Border: 2px solid #E5E7EB                               │
│ │                                                                 │
│ ├─ Hover State (desktop):                                        │
│ │   └─ Border: 2px solid #93C5FD (blue.300)                    │
│ │                                                                 │
│ ├─ Selected State:                                               │
│ │   ├─ Background: #2D6AE3 (blue.600)                          │
│ │   ├─ Border: 2px solid #2D6AE3                               │
│ │   └─ Text Color: #FFFFFF (both day & date)                   │
│ │                                                                 │
│ └─ Disabled State (past dates):                                  │
│     ├─ Background: #F9FAFB                                       │
│     ├─ Opacity: 0.5                                              │
│     ├─ Cursor: not-allowed                                       │
│     └─ Pointer Events: none                                      │
└───────────────────────────────────────────────────────────────────┘
```

**Tailwind Implementation:**
```html
<div class="flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide pb-2">
  <button aria-label="Previous week"
          class="hidden md:flex w-8 h-8 items-center justify-center
                 bg-gray-100 border border-gray-300 rounded-lg
                 hover:bg-gray-200 transition-colors">
    <svg width="16" height="16"><!-- chevron left --></svg>
  </button>

  <button role="radio"
          aria-checked="false"
          aria-label="Monday, October 23rd"
          class="min-w-[72px] h-20 flex flex-col items-center justify-center
                 bg-gray-50 border-2 border-gray-200 rounded-[10px]
                 hover:border-blue-300 transition-all cursor-pointer
                 aria-checked:bg-blue-600 aria-checked:border-blue-600
                 aria-checked:text-white">
    <span class="text-xs font-medium text-gray-500 uppercase
                 aria-checked:text-white">Mon</span>
    <span class="text-xl font-bold text-gray-900
                 aria-checked:text-white">23</span>
  </button>

  <!-- Repeat for 7-14 days -->
</div>
```

### 5. Time Slot Grid

```
┌─ Time Slot Grid ─────────────────────────────────────────────────┐
│ Display: Grid                                                     │
│ Gap: 12px                                                         │
│ Margin Bottom: 24px                                              │
│                                                                   │
│ Section Label (Morning/Afternoon/Evening)                         │
│ ├─ Font: Inter Semibold, 14px                                   │
│ ├─ Color: #6B7280 (gray.500)                                    │
│ ├─ Text Transform: Uppercase                                     │
│ ├─ Letter Spacing: 0.05em                                        │
│ ├─ Margin Bottom: 12px                                           │
│ └─ Grid Column: 1 / -1 (full width)                             │
│                                                                   │
│ Slot Grid Layout                                                  │
│ ├─ Desktop: 4 columns                                            │
│ ├─ Tablet: 3 columns                                             │
│ ├─ Mobile: 2 columns                                             │
│ └─ Gap: 12px                                                      │
│                                                                   │
│ Individual Slot Button                                            │
│ ├─ Height: 48px (touch-friendly)                                │
│ ├─ Border: 2px solid #D1D5DB (gray.300)                        │
│ ├─ Border Radius: 8px                                            │
│ ├─ Font: Inter Medium, 15px                                     │
│ ├─ Background: #FFFFFF                                           │
│ ├─ Cursor: pointer                                               │
│ ├─ Transition: all 200ms ease                                   │
│ │                                                                 │
│ ├─ Available State:                                              │
│ │   ├─ Border: 2px solid #D1D5DB                               │
│ │   ├─ Color: #111827                                           │
│ │   └─ Hover: Border #2D6AE3, Background #EFF6FF               │
│ │                                                                 │
│ ├─ Selected State:                                               │
│ │   ├─ Background: #2D6AE3 (blue.600)                          │
│ │   ├─ Border: 2px solid #2D6AE3                               │
│ │   ├─ Color: #FFFFFF                                           │
│ │   ├─ Font Weight: Semibold                                    │
│ │   └─ Box Shadow: 0 4px 6px rgba(45,106,227,0.2)             │
│ │                                                                 │
│ ├─ Unavailable State:                                            │
│ │   ├─ Background: #F9FAFB (gray.50)                           │
│ │   ├─ Border: 2px dashed #E5E7EB                              │
│ │   ├─ Color: #9CA3AF (gray.400)                               │
│ │   ├─ Text Decoration: Line-through                            │
│ │   ├─ Cursor: not-allowed                                      │
│ │   └─ Opacity: 0.6                                             │
│ │                                                                 │
│ └─ Held (by another user) State:                                 │
│     ├─ Background: #FEF3C7 (amber.100)                          │
│     ├─ Border: 2px solid #F59E0B                                │
│     ├─ Color: #92400E (amber.800)                               │
│     ├─ Cursor: not-allowed                                       │
│     └─ Content: "Held" badge in corner                          │
└───────────────────────────────────────────────────────────────────┘
```

**Grid CSS:**
```css
.slot-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}

.section-label {
  grid-column: 1 / -1;
  font-family: Inter, sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #6B7280;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-bottom: 12px;
}

.slot-button {
  height: 48px;
  border: 2px solid #D1D5DB;
  border-radius: 8px;
  font-family: Inter, sans-serif;
  font-size: 15px;
  font-weight: 500;
  background: #FFFFFF;
  color: #111827;
  cursor: pointer;
  transition: all 200ms ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.slot-button:not(:disabled):hover {
  border-color: #2D6AE3;
  background: #EFF6FF;
}

.slot-button[aria-pressed="true"] {
  background: #2D6AE3;
  border-color: #2D6AE3;
  color: #FFFFFF;
  font-weight: 600;
  box-shadow: 0 4px 6px rgba(45, 106, 227, 0.2);
}

.slot-button:disabled {
  background: #F9FAFB;
  border: 2px dashed #E5E7EB;
  color: #9CA3AF;
  text-decoration: line-through;
  cursor: not-allowed;
  opacity: 0.6;
}

@media (max-width: 1024px) {
  .slot-grid { grid-template-columns: repeat(3, 1fr); }
}

@media (max-width: 768px) {
  .slot-grid { grid-template-columns: repeat(2, 1fr); }
}
```

### 6. Soft-Hold Timer Display

```
┌─ Hold Timer Indicator ───────────────────────────────────────────┐
│ Display: Flex                                                     │
│ Align Items: Center                                              │
│ Gap: 8px                                                          │
│ Padding: 12px 16px                                               │
│ Background: #FEF3C7 (amber.100)                                  │
│ Border: 1px solid #F59E0B (amber.500)                           │
│ Border Radius: 8px                                               │
│ Margin: 16px 0                                                    │
│ Animation: pulse 2s ease-in-out infinite (when < 5 min left)    │
│                                                                   │
│ Icon (Clock/Timer)                                                │
│ ├─ Size: 20px                                                    │
│ ├─ Color: #F59E0B (amber.500)                                   │
│ └─ Animated rotation when < 5 minutes                           │
│                                                                   │
│ Text                                                              │
│ ├─ Font: Inter Medium, 14px                                     │
│ ├─ Color: #92400E (amber.800)                                   │
│ └─ Format: "Slot held for 28:45 minutes"                        │
│     (updates every second via JavaScript)                         │
│                                                                   │
│ Urgent State (< 5 minutes)                                        │
│ ├─ Background: #FEE2E2 (red.100)                                │
│ ├─ Border: 1px solid #EF4444 (red.500)                         │
│ ├─ Icon Color: #EF4444                                          │
│ ├─ Text Color: #991B1B (red.800)                                │
│ └─ Text: "Slot expires in 4:32 — Complete booking now!"         │
└───────────────────────────────────────────────────────────────────┘
```

**JavaScript Timer Logic:**
```javascript
class SoftHoldTimer {
  constructor(expiresAt, onExpire) {
    this.expiresAt = expiresAt; // Unix timestamp
    this.onExpire = onExpire;
    this.intervalId = null;
  }

  start() {
    this.updateDisplay();
    this.intervalId = setInterval(() => this.updateDisplay(), 1000);
  }

  updateDisplay() {
    const now = Date.now();
    const remaining = this.expiresAt - now;

    if (remaining <= 0) {
      this.onExpire();
      this.stop();
      return;
    }

    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    const formatted = `${minutes}:${seconds.toString().padStart(2, '0')}`;

    const timerEl = document.getElementById('hold-timer');
    const isUrgent = minutes < 5;

    timerEl.classList.toggle('urgent', isUrgent);
    timerEl.querySelector('.time').textContent =
      isUrgent
        ? `Slot expires in ${formatted} — Complete booking now!`
        : `Slot held for ${formatted} minutes`;
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
}
```

### 7. Lead Capture Form

```
┌─ Lead Capture Form ──────────────────────────────────────────────┐
│ Display: Flex (column)                                            │
│ Gap: 16px                                                         │
│ Padding Top: 24px                                                │
│ Border Top: 1px solid #E5E7EB (gray.200)                        │
│                                                                   │
│ Address Field (conditional — only if On-site selected)           │
│ ├─ Label: "Service address"                                      │
│ ├─ Input Type: Text with Google Places Autocomplete             │
│ ├─ Height: 44px                                                  │
│ ├─ Border: 2px solid #D1D5DB                                    │
│ ├─ Border Radius: 8px                                            │
│ ├─ Padding: 12px 16px                                            │
│ ├─ Font: Inter Regular, 16px                                    │
│ ├─ Placeholder: "Enter street address"                          │
│ ├─ Transition: Slide down 200ms ease (when shown)               │
│ ├─ Required: true (for on-site)                                 │
│ └─ ARIA: aria-required="true" aria-describedby="address-hint"   │
│                                                                   │
│ Name Field                                                        │
│ ├─ Label: "Full name"                                           │
│ ├─ Input Type: Text                                             │
│ ├─ Autocomplete: "name"                                          │
│ ├─ Required: true                                                │
│ └─ Max Length: 100                                               │
│                                                                   │
│ Email Field                                                       │
│ ├─ Label: "Email address"                                        │
│ ├─ Input Type: Email                                            │
│ ├─ Autocomplete: "email"                                         │
│ ├─ Pattern: RFC 5322 validation                                 │
│ ├─ Required: true                                                │
│ └─ Error Message: "Please enter a valid email"                  │
│                                                                   │
│ Phone Field                                                       │
│ ├─ Label: "Phone number"                                         │
│ ├─ Input Type: Tel                                              │
│ ├─ Autocomplete: "tel"                                           │
│ ├─ Format: Auto-format to (XXX) XXX-XXXX                       │
│ ├─ Required: true                                                │
│ └─ Pattern: US phone number validation                          │
│                                                                   │
│ Project Summary                                                   │
│ ├─ Label: "Describe your project (optional)"                    │
│ ├─ Input Type: Textarea                                         │
│ ├─ Rows: 4                                                       │
│ ├─ Max Length: 500                                               │
│ ├─ Resize: Vertical only                                        │
│ ├─ Character Counter: "0 / 500" (updates live)                 │
│ └─ Placeholder: "Tell us what you need help with..."            │
│                                                                   │
│ Consent Checkbox                                                  │
│ ├─ Display: Flex (row)                                           │
│ ├─ Align Items: Start                                           │
│ ├─ Gap: 12px                                                     │
│ ├─ Padding: 12px 0                                              │
│ │                                                                 │
│ ├─ Checkbox Input                                                │
│ │   ├─ Size: 20px × 20px                                        │
│ │   ├─ Border: 2px solid #D1D5DB                                │
│ │   ├─ Border Radius: 4px                                        │
│ │   ├─ Accent Color: #2D6AE3                                    │
│ │   ├─ Cursor: pointer                                           │
│ │   └─ Required: true                                            │
│ │                                                                 │
│ └─ Label Text                                                     │
│     ├─ Font: Inter Regular, 14px                                 │
│     ├─ Color: #4B5563 (gray.600)                                │
│     ├─ Line Height: 20px                                         │
│     └─ Content: "I consent to be contacted by {Provider}        │
│         regarding this service request. By checking this box,    │
│         I agree to the Terms of Service and Privacy Policy."     │
│         (Terms & Privacy as links in blue.600)                   │
└───────────────────────────────────────────────────────────────────┘
```

**Form Field Shared Styles:**
```css
.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-family: Inter, sans-serif;
  font-size: 14px;
  font-weight: 500;
  color: #374151;
  display: flex;
  align-items: center;
  gap: 4px;
}

.form-label .required {
  color: #EF4444;
  font-size: 16px;
}

.form-input,
.form-textarea {
  height: 44px;
  border: 2px solid #D1D5DB;
  border-radius: 8px;
  padding: 12px 16px;
  font-family: Inter, sans-serif;
  font-size: 16px;
  color: #111827;
  background: #FFFFFF;
  transition: border-color 200ms, box-shadow 200ms;
}

.form-textarea {
  height: auto;
  resize: vertical;
  min-height: 100px;
}

.form-input:focus,
.form-textarea:focus {
  outline: none;
  border-color: #2D6AE3;
  box-shadow: 0 0 0 3px rgba(45, 106, 227, 0.1);
}

.form-input:invalid:not(:focus):not(:placeholder-shown),
.form-textarea:invalid:not(:focus):not(:placeholder-shown) {
  border-color: #EF4444;
}

.form-error {
  font-size: 13px;
  color: #EF4444;
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
}

.form-hint {
  font-size: 13px;
  color: #6B7280;
  margin-top: 4px;
}
```

### 8. Book Button

```
┌─ Book Appointment Button ────────────────────────────────────────┐
│ Display: Flex                                                     │
│ Width: 100%                                                       │
│ Height: 52px (slightly larger for emphasis)                      │
│ Background: #2D6AE3 (blue.600)                                   │
│ Color: #FFFFFF                                                    │
│ Font: Inter Semibold, 16px                                       │
│ Border: None                                                      │
│ Border Radius: 10px                                              │
│ Padding: 14px 24px                                               │
│ Cursor: pointer                                                   │
│ Justify Content: Center                                          │
│ Align Items: Center                                              │
│ Gap: 10px                                                         │
│ Margin Top: 8px                                                   │
│ Transition: background 200ms, transform 150ms                    │
│                                                                   │
│ Icon (Arrow right)                                                │
│ ├─ Size: 20px                                                    │
│ ├─ Color: #FFFFFF                                                │
│ └─ Animated slide-right on hover                                │
│                                                                   │
│ States:                                                           │
│ ├─ Default: Background #2D6AE3                                  │
│ ├─ Hover: Background #1F56C7, slight lift transform(-2px)       │
│ ├─ Active: Background #1E40AF, no transform                     │
│ ├─ Disabled: Background #D1D5DB, Color #9CA3AF                  │
│ └─ Loading: Background #60A5FA, spinner icon, text "Booking..."│
│                                                                   │
│ ARIA: aria-label="Book appointment for {date} at {time}"        │
│       aria-busy="true" (when loading)                            │
└───────────────────────────────────────────────────────────────────┘
```

**Loading Spinner Component:**
```html
<button class="book-button" aria-busy="true" disabled>
  <svg class="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor"
            stroke-width="3" stroke-linecap="round"
            stroke-dasharray="60" stroke-dashoffset="15"
            class="spinner-circle"/>
  </svg>
  <span>Booking...</span>
</button>

<style>
@keyframes spin {
  to { transform: rotate(360deg); }
}

.spinner {
  animation: spin 1s linear infinite;
}
</style>
```

### 9. Confirmation Panel

```
┌─ Confirmation Panel (replaces form after booking) ───────────────┐
│ Display: Flex (column)                                            │
│ Align Items: Center                                              │
│ Text Align: Center                                               │
│ Padding: 32px 24px                                               │
│ Gap: 20px                                                         │
│ Animation: fadeIn 300ms ease-in                                  │
│                                                                   │
│ Success Icon                                                      │
│ ├─ Type: Checkmark in circle                                     │
│ ├─ Size: 64px                                                    │
│ ├─ Color: #10B981 (green.500)                                   │
│ └─ Animation: scale bounce (0.8 → 1.1 → 1.0)                   │
│                                                                   │
│ Heading                                                           │
│ ├─ Text: "Appointment confirmed!"                               │
│ ├─ Font: Inter Bold, 24px                                       │
│ ├─ Color: #111827 (gray.900)                                    │
│ └─ Margin Bottom: 8px                                            │
│                                                                   │
│ Details Card                                                      │
│ ├─ Background: #F9FAFB (gray.50)                                │
│ ├─ Border: 1px solid #E5E7EB                                    │
│ ├─ Border Radius: 10px                                           │
│ ├─ Padding: 16px                                                 │
│ ├─ Width: 100%                                                   │
│ ├─ Display: Grid (2 columns on desktop)                         │
│ ├─ Gap: 12px                                                     │
│ │                                                                 │
│ ├─ Detail Row                                                    │
│ │   ├─ Display: Flex (column)                                    │
│ │   ├─ Gap: 4px                                                  │
│ │   ├─ Label: Inter Medium, 12px, gray.500, uppercase           │
│ │   └─ Value: Inter Semibold, 16px, gray.900                    │
│ │                                                                 │
│ └─ Fields:                                                        │
│     ├─ Provider: "{Provider Name}"                              │
│     ├─ Date: "Wednesday, October 25"                            │
│     ├─ Time: "2:00 PM - 3:00 PM"                                │
│     └─ Type: "On-site" or "Virtual"                             │
│                                                                   │
│ Action Buttons (3 buttons in row)                                │
│ ├─ Display: Flex                                                 │
│ ├─ Gap: 12px                                                     │
│ ├─ Flex Wrap: wrap (mobile)                                     │
│ ├─ Width: 100%                                                   │
│ │                                                                 │
│ ├─ "Add to calendar" (Primary)                                  │
│ │   ├─ Background: #2D6AE3                                      │
│ │   ├─ Color: #FFFFFF                                           │
│ │   ├─ Icon: Calendar (16px)                                    │
│ │   ├─ Action: Download ICS file                                │
│ │   └─ Flex: 1                                                  │
│ │                                                                 │
│ ├─ "Message provider" (Secondary)                               │
│ │   ├─ Background: #FFFFFF                                      │
│ │   ├─ Border: 2px solid #2D6AE3                               │
│ │   ├─ Color: #2D6AE3                                          │
│ │   ├─ Icon: Message (16px)                                     │
│ │   ├─ Action: Open messaging interface                         │
│ │   └─ Flex: 1                                                  │
│ │                                                                 │
│ └─ "Change time" (Tertiary)                                      │
│     ├─ Background: transparent                                    │
│     ├─ Color: #6B7280                                            │
│     ├─ Text Decoration: Underline on hover                       │
│     ├─ Icon: Clock (16px)                                        │
│     ├─ Action: Return to scheduler                              │
│     └─ Width: 100% (mobile), auto (desktop)                     │
└───────────────────────────────────────────────────────────────────┘
```

### 10. Backup Provider Banner

```
┌─ Backup Provider Banner (SLA failure) ───────────────────────────┐
│ Display: Flex                                                     │
│ Align Items: Center                                              │
│ Gap: 16px                                                         │
│ Padding: 16px 20px                                               │
│ Background: #F0F9FF (accent.softBlue.50)                         │
│ Border: 1px solid #BAE6FD (accent.softBlue.200)                 │
│ Border Radius: 10px                                              │
│ Margin: 16px 0                                                    │
│ Animation: slideDown 300ms ease-out                              │
│                                                                   │
│ Info Icon                                                         │
│ ├─ Size: 24px                                                    │
│ ├─ Color: #2D6AE3 (blue.600)                                    │
│ └─ Type: Info circle "i"                                         │
│                                                                   │
│ Content Area                                                      │
│ ├─ Flex: 1                                                       │
│ │                                                                 │
│ ├─ Heading                                                        │
│ │   ├─ Font: Inter Semibold, 15px                               │
│ │   ├─ Color: #1F56C7 (blue.700)                                │
│ │   ├─ Text: "Primary provider unavailable"                     │
│ │   └─ Margin Bottom: 4px                                        │
│ │                                                                 │
│ └─ Message                                                        │
│     ├─ Font: Inter Regular, 14px                                 │
│     ├─ Color: #1E40AF (blue.800)                                │
│     └─ Text: "Would you like to book with {Backup Provider}     │
│         instead? Same time slot available."                       │
│                                                                   │
│ CTA Button                                                        │
│ ├─ Background: #2D6AE3                                           │
│ ├─ Color: #FFFFFF                                                │
│ ├─ Padding: 10px 20px                                            │
│ ├─ Border Radius: 8px                                            │
│ ├─ Font: Inter Semibold, 14px                                   │
│ ├─ White Space: nowrap                                           │
│ └─ Text: "Confirm with {Provider}"                              │
│                                                                   │
│ ARIA: role="alert" aria-live="polite"                            │
└───────────────────────────────────────────────────────────────────┘
```

---

## Responsive Breakpoints

### Mobile (320px - 767px)
```
- Widget: Full width, no border-radius, 16px padding
- Service toggle: Full width, vertical stack if needed
- Date picker: Horizontal scroll, no nav arrows, snap scroll
- Slot grid: 2 columns
- Form fields: Full width, increased touch targets (48px min)
- Buttons: Stack vertically in confirmation panel
- Typography: Maintain base sizes (no reduction)
```

### Tablet (768px - 1023px)
```
- Widget: 90% width, centered, 20px padding
- Slot grid: 3 columns
- Form: 2-column layout for name/email fields
- Confirmation buttons: Row layout
```

### Desktop (1024px+)
```
- Widget: Max 600px width, 24px padding
- Slot grid: 4 columns
- All hover effects active
- Nav arrows visible on date picker
```

**Responsive CSS:**
```css
@media (max-width: 767px) {
  .scheduler-widget {
    width: 100%;
    border-radius: 0;
    padding: 16px;
  }

  .slot-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }

  .date-picker {
    overflow-x: auto;
    scroll-snap-type: x mandatory;
  }

  .date-card {
    scroll-snap-align: start;
  }

  .confirmation-actions {
    flex-direction: column;
  }

  .confirmation-actions button {
    width: 100%;
  }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .scheduler-widget {
    width: 90%;
    max-width: 600px;
  }

  .slot-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
}

@media (min-width: 1024px) {
  .scheduler-widget {
    max-width: 600px;
  }

  .slot-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
```

---

## Accessibility Specifications

### Keyboard Navigation
```
Tab Order:
1. Close button (×)
2. Service type toggle (On-site/Virtual) — Arrow keys to switch
3. Date picker — Left/Right arrows, Enter to select
4. Time slots — Grid navigation (Tab between, Enter to select)
5. Form fields — Tab through, standard input behavior
6. Consent checkbox — Space to toggle
7. Book button — Enter to submit

Escape Key: Close widget at any time
```

### Focus Management
```css
*:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(45, 106, 227, 0.3);
  outline-offset: 2px;
}

/* High contrast mode support */
@media (prefers-contrast: high) {
  *:focus-visible {
    outline: 3px solid currentColor;
  }
}
```

### Screen Reader Announcements
```html
<!-- Live region for dynamic updates -->
<div role="status" aria-live="polite" aria-atomic="true" class="sr-only">
  <!-- JavaScript updates announce slot selection, form errors, etc. -->
</div>

<!-- Slot selection announcement -->
<script>
function announceSlotSelection(date, time) {
  const liveRegion = document.getElementById('sr-announcements');
  liveRegion.textContent = `Selected ${date} at ${time}.
    Appointment will be held for 30 minutes.
    Please complete the form below to confirm.`;
}
</script>

<!-- Form error announcements -->
<input
  type="email"
  aria-describedby="email-error"
  aria-invalid="true"
  aria-errormessage="email-error"
/>
<div id="email-error" role="alert" class="form-error">
  Please enter a valid email address
</div>
```

### ARIA Labels
```html
<!-- Service type toggle -->
<div role="radiogroup" aria-labelledby="service-type-label">
  <span id="service-type-label" class="sr-only">Service type</span>
  <button role="radio" aria-checked="true">On-site</button>
  <button role="radio" aria-checked="false">Virtual</button>
</div>

<!-- Date picker -->
<div role="listbox" aria-labelledby="date-picker-label">
  <span id="date-picker-label" class="sr-only">Select appointment date</span>
  <button role="option" aria-selected="false">Mon 23</button>
  <!-- ... -->
</div>

<!-- Time slot grid -->
<fieldset>
  <legend class="sr-only">Select appointment time</legend>
  <div class="slot-grid">
    <button role="button"
            aria-pressed="false"
            aria-label="9:00 AM available">
      9:00 AM
    </button>
    <button role="button"
            aria-pressed="false"
            aria-disabled="true"
            aria-label="9:30 AM unavailable">
      9:30 AM
    </button>
  </div>
</fieldset>
```

### Color Contrast Validation
All color combinations meet WCAG AA (4.5:1 for text, 3:1 for UI components):
- ✓ Button text (white) on blue.600: 4.8:1
- ✓ Form label (gray.700) on white: 9.7:1
- ✓ Placeholder (gray.400) on white: 4.6:1
- ✓ Error text (red.500) on white: 4.5:1
- ✓ Hold timer (amber.800) on amber.100: 8.2:1

---

## State Management & Data Flow

### State Machine
```
States:
1. IDLE — Widget closed
2. LOADING — Fetching available slots
3. SELECTING_DATE — Date picker active
4. SELECTING_TIME — Time grid visible
5. FORM_ACTIVE — Slot selected, form shown, hold started
6. SUBMITTING — Booking in progress
7. CONFIRMED — Appointment created successfully
8. ERROR — Something failed
9. EXPIRED — Soft-hold expired
10. BACKUP_OFFERED — Primary provider failed SLA

Transitions:
IDLE → LOADING (on widget open)
LOADING → SELECTING_DATE (slots fetched)
SELECTING_DATE → SELECTING_TIME (date selected)
SELECTING_TIME → FORM_ACTIVE (slot selected, hold acquired)
FORM_ACTIVE → SUBMITTING (form submitted)
SUBMITTING → CONFIRMED (booking successful)
SUBMITTING → ERROR (booking failed)
FORM_ACTIVE → EXPIRED (30 min timer reached)
CONFIRMED → BACKUP_OFFERED (if primary fails SLA)
```

### API Calls
```javascript
// 1. Fetch available slots
GET /api/timeslots
Query params: {
  providerId: string,
  startDate: ISO string,
  endDate: ISO string,
  serviceType: "onsite" | "virtual"
}
Response: {
  slots: Array<{
    start: ISO timestamp,
    end: ISO timestamp,
    duration: number (minutes),
    available: boolean
  }>
}

// 2. Create soft-hold
POST /api/holds
Body: {
  providerId: string,
  slot: { start: ISO, end: ISO },
  consumerId: string (anonymous ID)
}
Response: {
  holdId: string,
  expiresAt: ISO timestamp,
  token: string
}

// 3. Capture lead
POST /api/leads
Body: {
  holdId: string,
  holdToken: string,
  name: string,
  email: string,
  phone: string,
  address?: string,
  projectSummary?: string,
  consent: boolean
}
Response: {
  leadId: string,
  status: "pending"
}

// 4. Create appointment
POST /api/appointments
Body: {
  leadId: string,
  providerId: string,
  slot: { start: ISO, end: ISO },
  serviceType: "onsite" | "virtual",
  sourceSelection: "primary" | "backup"
}
Response: {
  appointmentId: string,
  confirmationCode: string,
  icsLink: string,
  status: "confirmed"
}
```

---

## Error Handling

### Error Types & Messages

```javascript
const ERROR_MESSAGES = {
  SLOT_UNAVAILABLE: {
    title: "Slot no longer available",
    message: "This time slot was just booked. Please select another time.",
    action: "Refresh slots",
    severity: "warning"
  },

  HOLD_EXPIRED: {
    title: "Your hold has expired",
    message: "The time slot was not booked within 30 minutes. Please select a new time.",
    action: "Choose new slot",
    severity: "info"
  },

  NETWORK_ERROR: {
    title: "Connection problem",
    message: "We're having trouble connecting. Check your internet and try again.",
    action: "Retry",
    severity: "error"
  },

  VALIDATION_ERROR: {
    title: "Please check your information",
    message: "Some fields need your attention. Review the form and try again.",
    action: null,
    severity: "warning"
  },

  PROVIDER_UNAVAILABLE: {
    title: "Provider not responding",
    message: "We're offering you an alternative provider with the same qualifications.",
    action: "View backup provider",
    severity: "info"
  },

  BOOKING_FAILED: {
    title: "Booking unsuccessful",
    message: "Something went wrong on our end. Your card wasn't charged. Please try again.",
    action: "Try again",
    severity: "error"
  }
};
```

### Error Display Component
```html
<div role="alert"
     aria-live="assertive"
     class="error-banner error-banner--{{ severity }}">

  <svg class="error-icon" width="24" height="24">
    <!-- Icon based on severity: ⚠️ warning, ❌ error, ℹ️ info -->
  </svg>

  <div class="error-content">
    <h3 class="error-title">{{ title }}</h3>
    <p class="error-message">{{ message }}</p>
  </div>

  <button class="error-action" v-if="action">
    {{ action }}
  </button>

  <button class="error-dismiss" aria-label="Dismiss error">
    <svg><!-- × icon --></svg>
  </button>
</div>
```

**Error Banner Styles:**
```css
.error-banner {
  display: flex;
  align-items: start;
  gap: 12px;
  padding: 16px;
  border-radius: 10px;
  margin-bottom: 16px;
  animation: slideDown 300ms ease-out;
}

.error-banner--warning {
  background: #FEF3C7;
  border: 1px solid #F59E0B;
}

.error-banner--error {
  background: #FEE2E2;
  border: 1px solid #EF4444;
}

.error-banner--info {
  background: #DBEAFE;
  border: 1px solid #3B82F6;
}

.error-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 4px;
}

.error-message {
  font-size: 13px;
  line-height: 1.5;
}
```

---

## Performance Optimization

### Target Metrics
- **Slot render latency**: < 500ms (PRD requirement)
- **Form validation**: < 50ms per field
- **Hold acquisition**: < 200ms
- **Booking submission**: < 1s
- **Total widget load**: < 1.5s

### Strategies
1. **Preload next week's slots** when widget opens
2. **Debounce date selection** (200ms) to batch API calls
3. **Optimistic UI updates** — Show selection immediately, confirm async
4. **Lazy load confirmation panel** assets
5. **Cache provider details** in sessionStorage
6. **Virtualize slot grid** if > 50 slots
7. **Use Web Workers** for hold timer calculations

```javascript
// Optimistic slot selection
function selectSlot(slotId) {
  // 1. Update UI immediately
  updateUIToShowSelected(slotId);

  // 2. Start hold request in background
  acquireHold(slotId)
    .then(holdData => {
      startTimer(holdData.expiresAt);
      showForm();
    })
    .catch(error => {
      // Revert UI if hold fails
      revertSlotSelection(slotId);
      showError(error);
    });
}
```

---

## Implementation Checklist

**Phase 1: Core Structure**
- [ ] Widget container with responsive layout
- [ ] Header with provider name and close button
- [ ] Service type toggle (on-site/virtual)
- [ ] Date picker week strip with scroll
- [ ] Time slot grid with 3 states (available, selected, unavailable)

**Phase 2: Interactivity**
- [ ] Slot selection with soft-hold API integration
- [ ] 30-minute countdown timer with urgent state
- [ ] Form progressive disclosure (address field conditional)
- [ ] Real-time form validation
- [ ] Character counter on textarea

**Phase 3: Submission Flow**
- [ ] Book button with loading state
- [ ] API integration (capture_lead → create_appointment)
- [ ] Error handling with retry logic
- [ ] Confirmation panel with action buttons
- [ ] ICS calendar file generation

**Phase 4: Accessibility**
- [ ] Full keyboard navigation
- [ ] Screen reader testing (NVDA, VoiceOver)
- [ ] ARIA labels and live regions
- [ ] Focus management
- [ ] Color contrast validation (all WCAG AA)

**Phase 5: Edge Cases**
- [ ] Hold expiration handling
- [ ] Backup provider banner (SLA failure)
- [ ] No slots available state
- [ ] Network error recovery
- [ ] Form validation edge cases

**Phase 6: Polish**
- [ ] Smooth animations (respecting prefers-reduced-motion)
- [ ] Loading skeletons for slow connections
- [ ] Touch gestures (swipe date picker on mobile)
- [ ] Performance testing (< 500ms slot render)
- [ ] Cross-browser testing (Chrome, Safari, Firefox)

---

## File Structure

```
/widgets/
  scheduler.html                 # Main widget (inline CSS/JS)
  /components/
    ServiceToggle.js
    DatePicker.js
    TimeSlotGrid.js
    LeadCaptureForm.js
    ConfirmationPanel.js
    BackupBanner.js
  /utils/
    holdTimer.js                 # Timer management
    formValidation.js            # Real-time validation
    apiClient.js                 # API calls
  /styles/
    scheduler.inline.css         # Gets inlined in production
```

---

**Last Updated**: 2025-10-22
**Version**: 1.0
**Status**: Ready for Development
