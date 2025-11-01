# Provider Dashboard Design System & Component Library

**Purpose**: Comprehensive design system for LocalFix.ai provider dashboard
**Framework**: React + TypeScript with Emotion (CSS-in-JS)
**Status**: Production-ready specifications

---

## Table of Contents
1. [Design Principles](#design-principles)
2. [Component Library](#component-library)
3. [Layout System](#layout-system)
4. [Navigation Patterns](#navigation-patterns)
5. [Data Visualization](#data-visualization)
6. [Implementation Examples](#implementation-examples)

---

## Design Principles

### Visual Language
- **Modern Flat Design**: Minimal depth, functional shadows
- **Professional & Approachable**: Trust-building without being sterile
- **Data-Dense**: Information-rich without overwhelming
- **Action-Oriented**: Clear CTAs, obvious next steps

### Design Constraints
- **Information Hierarchy**: 3-level max (primary → secondary → tertiary)
- **Color Palette**: Limited to design tokens (no arbitrary colors)
- **Touch Targets**: 44px minimum on mobile, 40px desktop
- **Spacing Scale**: 4px base unit (4, 8, 12, 16, 24, 32, 48, 64)
- **Typography Scale**: 6 sizes (12px, 14px, 16px, 18px, 20px, 24px, 32px)

---

## Component Library

### 1. Buttons

#### Primary Button
```
┌─ Primary Button ─────────────────────────────────────────────────┐
│ Use: Main actions (Save, Confirm, Submit)                        │
│ Height: 40px (desktop) / 44px (mobile)                          │
│ Padding: 12px 24px                                               │
│ Background: #2D6AE3 (blue.600)                                   │
│ Color: #FFFFFF                                                    │
│ Font: Inter Semibold, 15px                                       │
│ Border: None                                                      │
│ Border Radius: 8px                                               │
│ Box Shadow: 0 1px 2px rgba(0,0,0,0.05)                         │
│ Cursor: pointer                                                   │
│ Transition: background 200ms, transform 150ms                    │
│                                                                   │
│ States:                                                           │
│ ├─ :hover → Background: #1F56C7, Transform: translateY(-1px)   │
│ ├─ :active → Background: #1E40AF, Transform: translateY(0)     │
│ ├─ :focus-visible → Box Shadow: 0 0 0 3px rgba(45,106,227,0.3)│
│ ├─ :disabled → Background: #D1D5DB, Color: #9CA3AF, Cursor:    │
│ │               not-allowed, Opacity: 0.6                        │
│ └─ .loading → Background: #60A5FA, Pointer-events: none        │
└───────────────────────────────────────────────────────────────────┘
```

**React Component:**
```tsx
import styled from '@emotion/styled';
import { theme } from '../styles/theme';

interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const StyledButton = styled.button<ButtonProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${theme.spacing[2]};
  height: ${props => props.size === 'sm' ? '36px' : props.size === 'lg' ? '48px' : '40px'};
  padding: ${props => props.size === 'sm' ? '8px 16px' : props.size === 'lg' ? '14px 28px' : '12px 24px'};
  font-family: ${theme.typography.fontFamily.primary};
  font-size: ${props => props.size === 'sm' ? theme.typography.fontSize.sm : theme.typography.fontSize.base};
  font-weight: ${theme.typography.fontWeight.semibold};
  border: none;
  border-radius: ${theme.borderRadius.base};
  cursor: pointer;
  transition: background ${theme.transitions.base},
              transform ${theme.transitions.fast},
              box-shadow ${theme.transitions.base};
  white-space: nowrap;
  width: ${props => props.fullWidth ? '100%' : 'auto'};

  /* Variant styles */
  ${props => props.variant === 'primary' && `
    background: ${theme.colors.primary.blue[600]};
    color: ${theme.colors.semantic.text.inverse};
    box-shadow: ${theme.shadow.xs};

    &:hover:not(:disabled) {
      background: ${theme.colors.primary.blue[700]};
      transform: translateY(-1px);
    }

    &:active:not(:disabled) {
      background: ${theme.colors.primary.blue[800]};
      transform: translateY(0);
    }
  `}

  ${props => props.variant === 'secondary' && `
    background: ${theme.colors.semantic.background.secondary};
    color: ${theme.colors.primary.blue[600]};
    border: 2px solid ${theme.colors.primary.blue[600]};

    &:hover:not(:disabled) {
      background: ${theme.colors.primary.blue[50]};
    }

    &:active:not(:disabled) {
      background: ${theme.colors.primary.blue[100]};
    }
  `}

  ${props => props.variant === 'tertiary' && `
    background: transparent;
    color: ${theme.colors.neutral.gray[600]};

    &:hover:not(:disabled) {
      background: ${theme.colors.neutral.gray[100]};
    }
  `}

  ${props => props.variant === 'danger' && `
    background: ${theme.colors.accent.red[500]};
    color: ${theme.colors.semantic.text.inverse};

    &:hover:not(:disabled) {
      background: ${theme.colors.accent.red[600]};
    }
  `}

  &:focus-visible {
    outline: none;
    box-shadow: ${theme.shadow.focus};
  }

  &:disabled {
    background: ${theme.colors.neutral.gray[300]};
    color: ${theme.colors.neutral.gray[400]};
    cursor: not-allowed;
    opacity: 0.6;
  }

  ${props => props.loading && `
    pointer-events: none;
    position: relative;
    color: transparent;

    &::after {
      content: '';
      position: absolute;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255,255,255,0.3);
      border-radius: 50%;
      border-top-color: #FFFFFF;
      animation: spin 600ms linear infinite;
    }
  `}

  @media (max-width: ${theme.breakpoints.mobile}) {
    height: ${props => props.size === 'sm' ? '40px' : props.size === 'lg' ? '52px' : '44px'};
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    transform: none;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

export const Button: React.FC<ButtonProps & React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  iconPosition = 'left',
  children,
  ...props
}) => {
  return (
    <StyledButton
      variant={variant}
      size={size}
      loading={loading}
      disabled={disabled || loading}
      fullWidth={fullWidth}
      {...props}
    >
      {icon && iconPosition === 'left' && <span className="icon">{icon}</span>}
      {children}
      {icon && iconPosition === 'right' && <span className="icon">{icon}</span>}
    </StyledButton>
  );
};
```

#### Button Variants Summary
```
Primary    — Main actions (blue background)
Secondary  — Alternative actions (white with blue border)
Tertiary   — Low-emphasis actions (transparent, gray text)
Danger     — Destructive actions (red background)
```

### 2. Form Inputs

#### Text Input
```
┌─ Text Input Field ───────────────────────────────────────────────┐
│ Height: 40px (desktop) / 44px (mobile)                          │
│ Padding: 10px 14px                                               │
│ Background: #FFFFFF                                              │
│ Border: 2px solid #D1D5DB (gray.300)                           │
│ Border Radius: 8px                                               │
│ Font: Inter Regular, 15px                                        │
│ Color: #111827 (gray.900)                                        │
│ Transition: border-color 200ms, box-shadow 200ms                │
│                                                                   │
│ Label (above input)                                              │
│ ├─ Font: Inter Medium, 14px                                     │
│ ├─ Color: #374151 (gray.700)                                    │
│ ├─ Margin Bottom: 6px                                            │
│ └─ Required indicator: Red asterisk (*)                         │
│                                                                   │
│ Hint Text (below input)                                          │
│ ├─ Font: Inter Regular, 13px                                    │
│ ├─ Color: #6B7280 (gray.500)                                    │
│ └─ Margin Top: 4px                                               │
│                                                                   │
│ States:                                                           │
│ ├─ :focus → Border: #2D6AE3, Box Shadow: focus ring            │
│ ├─ :hover → Border: #9CA3AF (gray.400)                         │
│ ├─ :disabled → Background: #F9FAFB, Color: #9CA3AF            │
│ ├─ .error → Border: #EF4444 (red.500)                          │
│ └─ .success → Border: #10B981 (green.500)                      │
└───────────────────────────────────────────────────────────────────┘
```

**React Component:**
```tsx
import styled from '@emotion/styled';
import { theme } from '../styles/theme';

interface InputProps {
  label?: string;
  hint?: string;
  error?: string;
  success?: string;
  required?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
}

const InputWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing[1]};
  width: 100%;
`;

const Label = styled.label<{ required?: boolean }>`
  font-family: ${theme.typography.fontFamily.primary};
  font-size: ${theme.typography.fontSize.sm};
  font-weight: ${theme.typography.fontWeight.medium};
  color: ${theme.colors.neutral.gray[700]};

  ${props => props.required && `
    &::after {
      content: ' *';
      color: ${theme.colors.accent.red[500]};
    }
  `}
`;

const InputContainer = styled.div<{ hasIcon?: boolean; iconPosition?: 'left' | 'right' }>`
  position: relative;
  display: flex;
  align-items: center;

  .icon {
    position: absolute;
    ${props => props.iconPosition === 'left' ? 'left: 14px' : 'right: 14px'};
    display: flex;
    align-items: center;
    color: ${theme.colors.neutral.gray[400]};
    pointer-events: none;
  }
`;

const StyledInput = styled.input<{ hasError?: boolean; hasSuccess?: boolean; hasIcon?: boolean; iconPosition?: 'left' | 'right' }>`
  width: 100%;
  height: 40px;
  padding: 10px 14px;
  padding-left: ${props => props.hasIcon && props.iconPosition === 'left' ? '42px' : '14px'};
  padding-right: ${props => props.hasIcon && props.iconPosition === 'right' ? '42px' : '14px'};
  font-family: ${theme.typography.fontFamily.primary};
  font-size: ${theme.typography.fontSize.base};
  color: ${theme.colors.neutral.gray[900]};
  background: ${theme.colors.semantic.background.secondary};
  border: 2px solid ${theme.colors.neutral.gray[300]};
  border-radius: ${theme.borderRadius.base};
  transition: border-color ${theme.transitions.base},
              box-shadow ${theme.transitions.base};

  &::placeholder {
    color: ${theme.colors.neutral.gray[400]};
  }

  &:hover:not(:disabled) {
    border-color: ${theme.colors.neutral.gray[400]};
  }

  &:focus {
    outline: none;
    border-color: ${theme.colors.primary.blue[600]};
    box-shadow: ${theme.shadow.focus};
  }

  &:disabled {
    background: ${theme.colors.neutral.gray[50]};
    color: ${theme.colors.neutral.gray[400]};
    cursor: not-allowed;
  }

  ${props => props.hasError && `
    border-color: ${theme.colors.accent.red[500]};

    &:focus {
      border-color: ${theme.colors.accent.red[500]};
      box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
    }
  `}

  ${props => props.hasSuccess && `
    border-color: ${theme.colors.accent.green[500]};
  `}

  @media (max-width: ${theme.breakpoints.mobile}) {
    height: 44px;
  }
`;

const HintText = styled.span<{ isError?: boolean; isSuccess?: boolean }>`
  font-size: ${theme.typography.fontSize.xs};
  color: ${props =>
    props.isError
      ? theme.colors.accent.red[500]
      : props.isSuccess
      ? theme.colors.accent.green[500]
      : theme.colors.neutral.gray[500]};
  display: flex;
  align-items: center;
  gap: 4px;
`;

export const Input: React.FC<InputProps & React.InputHTMLAttributes<HTMLInputElement>> = ({
  label,
  hint,
  error,
  success,
  required = false,
  icon,
  iconPosition = 'left',
  ...props
}) => {
  return (
    <InputWrapper>
      {label && <Label required={required}>{label}</Label>}
      <InputContainer hasIcon={!!icon} iconPosition={iconPosition}>
        {icon && <span className="icon">{icon}</span>}
        <StyledInput
          hasError={!!error}
          hasSuccess={!!success}
          hasIcon={!!icon}
          iconPosition={iconPosition}
          aria-invalid={!!error}
          aria-describedby={error ? `${props.id}-error` : hint ? `${props.id}-hint` : undefined}
          required={required}
          {...props}
        />
      </InputContainer>
      {error && (
        <HintText id={`${props.id}-error`} isError role="alert">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          {error}
        </HintText>
      )}
      {success && (
        <HintText isSuccess>
          <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          {success}
        </HintText>
      )}
      {hint && !error && !success && (
        <HintText id={`${props.id}-hint`}>{hint}</HintText>
      )}
    </InputWrapper>
  );
};
```

### 3. Cards

#### Standard Card
```
┌─ Card Component ─────────────────────────────────────────────────┐
│ Background: #FFFFFF                                              │
│ Border: 1px solid #E5E7EB (gray.200)                           │
│ Border Radius: 12px                                              │
│ Padding: 24px                                                    │
│ Box Shadow: 0 1px 3px rgba(0,0,0,0.1) (shadow.sm)              │
│ Transition: box-shadow 200ms                                     │
│                                                                   │
│ Hover State (if clickable):                                      │
│ ├─ Box Shadow: 0 4px 6px rgba(0,0,0,0.1) (shadow.base)        │
│ └─ Transform: translateY(-2px)                                  │
│                                                                   │
│ Anatomy:                                                         │
│ ├─ Header (optional): Title + Actions                          │
│ ├─ Body: Main content                                           │
│ └─ Footer (optional): Secondary actions/info                    │
└───────────────────────────────────────────────────────────────────┘
```

#### KPI Card (Dashboard)
```
┌─ KPI Card ───────────────────────────────────────────────────────┐
│ Width: 100% (mobile) / calc(25% - 12px) (desktop, 4-col grid)  │
│ Min Height: 120px                                                │
│ Padding: 20px                                                    │
│ Display: Flex (column)                                           │
│ Gap: 8px                                                          │
│                                                                   │
│ Structure:                                                        │
│ ┌────────────────────────────────────────┐                     │
│ │  Icon              ↗️ +12% trend        │                     │
│ │                                         │                     │
│ │  $4,250            Label                │                     │
│ │  (large value)     (subtitle)           │                     │
│ └────────────────────────────────────────┘                     │
│                                                                   │
│ Icon                                                              │
│ ├─ Size: 40px circle                                            │
│ ├─ Background: blue.50                                           │
│ ├─ Icon Color: blue.600                                         │
│ └─ Icon Size: 20px                                               │
│                                                                   │
│ Value                                                             │
│ ├─ Font: Inter Bold, 32px                                       │
│ ├─ Color: gray.900                                              │
│ └─ Line Height: 1.2                                             │
│                                                                   │
│ Label                                                             │
│ ├─ Font: Inter Medium, 14px                                     │
│ ├─ Color: gray.500                                              │
│ └─ Text Transform: None                                         │
│                                                                   │
│ Trend Indicator                                                   │
│ ├─ Position: Top right                                          │
│ ├─ Font: Inter Semibold, 13px                                  │
│ ├─ Positive: green.600 with ↗️                                  │
│ ├─ Negative: red.600 with ↘️                                    │
│ └─ Neutral: gray.500 with →                                     │
└───────────────────────────────────────────────────────────────────┘
```

**React Component:**
```tsx
interface KPICardProps {
  icon: React.ReactNode;
  value: string | number;
  label: string;
  trend?: {
    value: number; // Percentage
    direction: 'up' | 'down' | 'neutral';
  };
  onClick?: () => void;
}

const KPICardContainer = styled.div<{ isClickable?: boolean }>`
  background: ${theme.colors.semantic.background.secondary};
  border: 1px solid ${theme.colors.neutral.gray[200]};
  border-radius: ${theme.borderRadius.lg};
  padding: ${theme.spacing[5]};
  box-shadow: ${theme.shadow.sm};
  min-height: 120px;
  display: flex;
  flex-direction: column;
  gap: ${theme.spacing[2]};
  transition: box-shadow ${theme.transitions.base},
              transform ${theme.transitions.fast};

  ${props => props.isClickable && `
    cursor: pointer;

    &:hover {
      box-shadow: ${theme.shadow.base};
      transform: translateY(-2px);
    }
  `}

  @media (max-width: ${theme.breakpoints.mobile}) {
    min-height: 100px;
  }
`;

const KPIHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: start;
`;

const IconWrapper = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: ${theme.colors.primary.blue[50]};
  display: flex;
  align-items: center;
  justify-content: center;
  color: ${theme.colors.primary.blue[600]};
`;

const TrendIndicator = styled.span<{ direction: 'up' | 'down' | 'neutral' }>`
  font-size: ${theme.typography.fontSize.xs};
  font-weight: ${theme.typography.fontWeight.semibold};
  display: flex;
  align-items: center;
  gap: 2px;

  ${props => {
    if (props.direction === 'up') {
      return `color: ${theme.colors.accent.green[600]};`;
    } else if (props.direction === 'down') {
      return `color: ${theme.colors.accent.red[600]};`;
    } else {
      return `color: ${theme.colors.neutral.gray[500]};`;
    }
  }}
`;

const KPIValue = styled.div`
  font-family: ${theme.typography.fontFamily.primary};
  font-size: 32px;
  font-weight: ${theme.typography.fontWeight.bold};
  color: ${theme.colors.neutral.gray[900]};
  line-height: 1.2;
`;

const KPILabel = styled.div`
  font-size: ${theme.typography.fontSize.sm};
  font-weight: ${theme.typography.fontWeight.medium};
  color: ${theme.colors.neutral.gray[500]};
`;

export const KPICard: React.FC<KPICardProps> = ({
  icon,
  value,
  label,
  trend,
  onClick
}) => {
  return (
    <KPICardContainer isClickable={!!onClick} onClick={onClick}>
      <KPIHeader>
        <IconWrapper>{icon}</IconWrapper>
        {trend && (
          <TrendIndicator direction={trend.direction}>
            {trend.direction === 'up' && '↗️'}
            {trend.direction === 'down' && '↘️'}
            {trend.direction === 'neutral' && '→'}
            {Math.abs(trend.value)}%
          </TrendIndicator>
        )}
      </KPIHeader>
      <KPIValue>{value}</KPIValue>
      <KPILabel>{label}</KPILabel>
    </KPICardContainer>
  );
};
```

### 4. Tables

#### Data Table
```
┌─ Data Table ─────────────────────────────────────────────────────┐
│ Width: 100%                                                       │
│ Border: 1px solid #E5E7EB                                        │
│ Border Radius: 12px                                              │
│ Overflow: hidden                                                  │
│                                                                   │
│ Table Header                                                      │
│ ├─ Background: #F9FAFB (gray.50)                                │
│ ├─ Border Bottom: 2px solid #E5E7EB                             │
│ ├─ Padding: 12px 16px                                            │
│ ├─ Font: Inter Semibold, 13px                                   │
│ ├─ Color: #6B7280 (gray.500)                                    │
│ ├─ Text Transform: Uppercase                                     │
│ └─ Letter Spacing: 0.05em                                        │
│                                                                   │
│ Table Row                                                         │
│ ├─ Height: 60px                                                  │
│ ├─ Border Bottom: 1px solid #F3F4F6                             │
│ ├─ Padding: 12px 16px (cells)                                   │
│ ├─ Font: Inter Regular, 14px                                    │
│ ├─ Color: #111827 (gray.900)                                    │
│ ├─ Transition: background 150ms                                  │
│ │                                                                 │
│ └─ :hover → Background: #F9FAFB                                 │
│                                                                   │
│ Empty State (no rows)                                             │
│ ├─ Padding: 64px 24px                                            │
│ ├─ Text Align: Center                                            │
│ ├─ Icon: 48px, gray.300                                         │
│ ├─ Message: Inter Medium, 16px, gray.500                        │
│ └─ Action: Optional CTA button                                  │
│                                                                   │
│ Loading State                                                     │
│ └─ Skeleton rows (3-5) with shimmer animation                   │
└───────────────────────────────────────────────────────────────────┘
```

### 5. Badges & Status Indicators

```
┌─ Status Badge ───────────────────────────────────────────────────┐
│ Display: Inline-flex                                              │
│ Align Items: Center                                              │
│ Gap: 6px                                                          │
│ Height: 24px                                                      │
│ Padding: 4px 10px                                                │
│ Border Radius: 9999px (full pill)                               │
│ Font: Inter Medium, 12px                                         │
│ Line Height: 1                                                    │
│ White Space: nowrap                                              │
│                                                                   │
│ Variants:                                                         │
│                                                                   │
│ Success                                                           │
│ ├─ Background: #ECFDF5 (green.50)                               │
│ ├─ Color: #065F46 (green.800)                                   │
│ ├─ Dot: 6px circle, green.500                                   │
│ └─ Use: Completed, Active, Confirmed                            │
│                                                                   │
│ Warning                                                           │
│ ├─ Background: #FEF3C7 (amber.100)                              │
│ ├─ Color: #92400E (amber.800)                                   │
│ ├─ Dot: amber.500                                                │
│ └─ Use: Pending, Held, Expiring                                 │
│                                                                   │
│ Error                                                             │
│ ├─ Background: #FEE2E2 (red.100)                                │
│ ├─ Color: #991B1B (red.800)                                     │
│ ├─ Dot: red.500                                                  │
│ └─ Use: Lost, Expired, Failed                                   │
│                                                                   │
│ Info                                                              │
│ ├─ Background: #DBEAFE (blue.100)                               │
│ ├─ Color: #1E40AF (blue.800)                                    │
│ ├─ Dot: blue.500                                                 │
│ └─ Use: New, Booked, Scheduled                                  │
│                                                                   │
│ Neutral                                                           │
│ ├─ Background: #F3F4F6 (gray.100)                               │
│ ├─ Color: #374151 (gray.700)                                    │
│ ├─ Dot: gray.400                                                 │
│ └─ Use: Draft, Archived                                         │
└───────────────────────────────────────────────────────────────────┘
```

**React Component:**
```tsx
type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  showDot?: boolean;
}

const variantStyles = {
  success: {
    background: '#ECFDF5',
    color: '#065F46',
    dotColor: '#10B981'
  },
  warning: {
    background: '#FEF3C7',
    color: '#92400E',
    dotColor: '#F59E0B'
  },
  error: {
    background: '#FEE2E2',
    color: '#991B1B',
    dotColor: '#EF4444'
  },
  info: {
    background: '#DBEAFE',
    color: '#1E40AF',
    dotColor: '#3B82F6'
  },
  neutral: {
    background: '#F3F4F6',
    color: '#374151',
    dotColor: '#9CA3AF'
  }
};

const StyledBadge = styled.span<{ variant: BadgeVariant }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 4px 10px;
  border-radius: 9999px;
  font-family: ${theme.typography.fontFamily.primary};
  font-size: ${theme.typography.fontSize.xs};
  font-weight: ${theme.typography.fontWeight.medium};
  line-height: 1;
  white-space: nowrap;
  background: ${props => variantStyles[props.variant].background};
  color: ${props => variantStyles[props.variant].color};
`;

const StatusDot = styled.span<{ variant: BadgeVariant }>`
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: ${props => variantStyles[props.variant].dotColor};
`;

export const Badge: React.FC<BadgeProps> = ({ variant, children, showDot = true }) => {
  return (
    <StyledBadge variant={variant}>
      {showDot && <StatusDot variant={variant} />}
      {children}
    </StyledBadge>
  );
};

// Usage examples:
<Badge variant="success">Confirmed</Badge>
<Badge variant="warning">Pending</Badge>
<Badge variant="error">Lost</Badge>
<Badge variant="info">New</Badge>
<Badge variant="neutral">Draft</Badge>
```

### 6. Modal/Dialog

```
┌─ Modal Component ────────────────────────────────────────────────┐
│ Overlay                                                           │
│ ├─ Position: Fixed, full viewport                               │
│ ├─ Background: rgba(0,0,0,0.5)                                  │
│ ├─ Z-Index: 1200 (zIndex.modal)                                 │
│ └─ Backdrop Blur: 4px (optional)                                │
│                                                                   │
│ Modal Container                                                   │
│ ├─ Position: Fixed, centered                                    │
│ ├─ Background: #FFFFFF                                           │
│ ├─ Border Radius: 16px                                           │
│ ├─ Box Shadow: 0 25px 50px -12px rgba(0,0,0,0.25) (shadow.xl) │
│ ├─ Max Width: 500px (sm) / 700px (md) / 900px (lg)            │
│ ├─ Max Height: 90vh                                              │
│ ├─ Padding: 32px                                                 │
│ ├─ Overflow-Y: Auto                                              │
│ └─ Animation: fadeIn + scaleUp 200ms                            │
│                                                                   │
│ Modal Header                                                      │
│ ├─ Display: Flex, space-between                                 │
│ ├─ Margin Bottom: 24px                                           │
│ ├─ Padding Bottom: 20px                                          │
│ ├─ Border Bottom: 1px solid gray.200                            │
│ │                                                                 │
│ ├─ Title: Inter Semibold, 24px, gray.900                        │
│ └─ Close Button: 32px circle, gray.400 icon                     │
│                                                                   │
│ Modal Body                                                        │
│ ├─ Min Height: 100px                                             │
│ ├─ Margin Bottom: 24px                                           │
│ └─ Overflow-Y: Auto if content exceeds height                   │
│                                                                   │
│ Modal Footer                                                      │
│ ├─ Display: Flex, justify-end                                   │
│ ├─ Gap: 12px                                                     │
│ ├─ Padding Top: 20px                                             │
│ └─ Border Top: 1px solid gray.200                               │
│                                                                   │
│ ARIA:                                                             │
│ ├─ role="dialog"                                                 │
│ ├─ aria-modal="true"                                             │
│ ├─ aria-labelledby="modal-title"                                │
│ └─ Focus trap: Keep focus within modal                          │
└───────────────────────────────────────────────────────────────────┘
```

### 7. Toast Notifications

```
┌─ Toast Notification ─────────────────────────────────────────────┐
│ Position: Fixed, top-right (desktop) / top-center (mobile)      │
│ Width: 360px (desktop) / calc(100% - 32px) (mobile)            │
│ Padding: 16px                                                    │
│ Border Radius: 12px                                              │
│ Box Shadow: 0 10px 15px -3px rgba(0,0,0,0.1)                   │
│ Animation: slideInRight (desktop) / slideInDown (mobile)         │
│ Auto-dismiss: 5 seconds (configurable)                          │
│ Z-Index: 1400 (zIndex.tooltip)                                  │
│                                                                   │
│ Structure:                                                        │
│ ├─ Icon (left): 20px, variant color                            │
│ ├─ Content (center): Title + optional message                   │
│ ├─ Close button (right): 16px × icon                           │
│ └─ Progress bar (bottom): Linear countdown                      │
│                                                                   │
│ Variants: success, error, warning, info                          │
│ (Same color scheme as badges)                                    │
└───────────────────────────────────────────────────────────────────┘
```

---

## Layout System

### Grid System
```css
.container {
  max-width: 1440px; /* breakpoints.wide */
  margin: 0 auto;
  padding: 0 24px;
}

.grid {
  display: grid;
  gap: 24px;
}

/* Common grid layouts */
.grid-2 { grid-template-columns: repeat(2, 1fr); }
.grid-3 { grid-template-columns: repeat(3, 1fr); }
.grid-4 { grid-template-columns: repeat(4, 1fr); }
.grid-auto-fit {
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}

@media (max-width: 1024px) {
  .grid-4 { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 768px) {
  .grid-2,
  .grid-3,
  .grid-4 {
    grid-template-columns: 1fr;
  }
}
```

### Dashboard Layout
```
┌────────────────────────────────────────────────────────────────┐
│ Header (fixed, 64px height)                                    │
├──────────┬─────────────────────────────────────────────────────┤
│          │                                                      │
│ Sidebar  │ Main Content Area                                   │
│ (240px)  │ (flex-grow)                                         │
│          │                                                      │
│          │ ┌─ Page Header ──────────────────┐                 │
│          │ │ Title + Actions                 │                 │
│          │ └─────────────────────────────────┘                 │
│          │                                                      │
│          │ ┌─ Content ──────────────────────┐                 │
│          │ │                                 │                 │
│          │ │                                 │                 │
│          │ │                                 │                 │
│          │ └─────────────────────────────────┘                 │
│          │                                                      │
└──────────┴─────────────────────────────────────────────────────┘

Mobile (< 768px):
┌────────────────────────────────────────────────────────────────┐
│ Header (56px) + Hamburger Menu                                 │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│ Main Content (full width)                                      │
│                                                                 │
│                                                                 │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
│ Bottom Nav (60px, fixed)                                       │
└────────────────────────────────────────────────────────────────┘
```

---

## Navigation Patterns

### Sidebar Navigation
```
┌─ Sidebar ────────────────────────────────────────────────────────┐
│ Width: 240px (expanded) / 64px (collapsed)                      │
│ Background: #FFFFFF                                              │
│ Border Right: 1px solid #E5E7EB                                 │
│ Padding: 24px 16px                                              │
│ Position: Fixed (desktop) / Overlay (mobile)                    │
│                                                                   │
│ Logo Section                                                      │
│ ├─ Height: 48px                                                 │
│ ├─ Margin Bottom: 32px                                           │
│ └─ Center aligned                                                │
│                                                                   │
│ Nav Item                                                          │
│ ├─ Height: 40px                                                  │
│ ├─ Padding: 10px 12px                                            │
│ ├─ Border Radius: 8px                                            │
│ ├─ Display: Flex, align-items center                            │
│ ├─ Gap: 12px                                                     │
│ ├─ Font: Inter Medium, 15px                                     │
│ ├─ Color: #6B7280 (gray.500)                                    │
│ ├─ Transition: all 150ms                                         │
│ │                                                                 │
│ ├─ Icon: 20px, currentColor                                     │
│ └─ Badge (optional): 18px × 18px, red dot for notifications    │
│                                                                   │
│ Active State                                                      │
│ ├─ Background: #EFF6FF (blue.50)                                │
│ ├─ Color: #2D6AE3 (blue.600)                                    │
│ └─ Font Weight: Semibold                                         │
│                                                                   │
│ Hover State (non-active)                                          │
│ ├─ Background: #F9FAFB (gray.50)                                │
│ └─ Color: #111827 (gray.900)                                    │
│                                                                   │
│ Section Divider                                                   │
│ ├─ Margin: 24px 0                                                │
│ ├─ Border Top: 1px solid #E5E7EB                                │
│ └─ Section Label: Inter Medium, 12px, gray.400, uppercase       │
└───────────────────────────────────────────────────────────────────┘
```

**Nav Items:**
```
Primary Navigation:
- Dashboard (home icon)
- Schedule (calendar icon)
- Leads (inbox icon)
- Analytics (chart icon)
- Billing (credit card icon)

Secondary Navigation:
- Settings (gear icon)
- Help (question icon)
- Sign Out (logout icon)
```

---

## Data Visualization

### Chart Specifications

#### Line Chart (Analytics)
```
Library: Recharts or Chart.js
Height: 300px (desktop) / 200px (mobile)
Colors: blue.600 (primary line), green.500 (comparison)
Grid: Horizontal lines only, gray.200, dashed
Axes: Inter Regular, 12px, gray.500
Tooltip: White bg, shadow.md, 2px blue.600 left border
Responsive: Hide labels on mobile, show on hover
```

#### Bar Chart (Revenue)
```
Bar Width: 24px (fixed)
Bar Color: blue.600 (fill), blue.700 (hover)
Bar Radius: 4px (top corners only)
Spacing: 12px between bars
Hover Effect: Slight scale (1.05) + darker shade
```

#### Donut Chart (Completion Rate)
```
Radius: 80px outer, 60px inner (20px thickness)
Colors: Segment-based (green.500 success, gray.200 remaining)
Center Text: Percentage (Inter Bold, 32px), Label below (14px)
Animation: Clockwise fill, 1s ease-out
```

---

## Implementation Checklist

**Foundation**
- [ ] Design tokens imported and theme provider configured
- [ ] Typography system with Inter font loaded
- [ ] Color palette applied across all components
- [ ] Spacing scale implemented (4px base unit)
- [ ] Border radius scale applied

**Core Components**
- [ ] Button (4 variants + loading state)
- [ ] Input (text, email, tel with validation)
- [ ] Textarea (with character counter)
- [ ] Select dropdown (native + custom styled)
- [ ] Checkbox and Radio button
- [ ] Toggle switch

**Composite Components**
- [ ] Card (standard + KPI variant)
- [ ] Table (with sorting, filtering, pagination)
- [ ] Modal/Dialog
- [ ] Toast notification system
- [ ] Badge/Status indicators
- [ ] Sidebar navigation

**Layout**
- [ ] Grid system responsive
- [ ] Dashboard shell (header + sidebar + main)
- [ ] Mobile bottom navigation
- [ ] Breadcrumbs

**Accessibility**
- [ ] All interactive elements keyboard accessible
- [ ] Focus indicators visible (3px blue outline)
- [ ] ARIA labels on all components
- [ ] Screen reader tested
- [ ] Color contrast verified (WCAG AA)

---

**Last Updated**: 2025-10-22
**Version**: 1.0
**Status**: Ready for Development
