# LocalFix.ai Provider Dashboard

A production-ready React/Next.js dashboard for service providers using LocalFix.ai. This application provides comprehensive tools for managing leads, schedules, analytics, billing, and business settings.

## Features

### Authentication & Security
- JWT-based authentication with secure token management
- Role-based access control (Owner/Admin, Dispatcher, Tech)
- Protected routes with middleware
- Session management with automatic token refresh

### Core Functionality

#### Dashboard
- Real-time KPI cards (impressions, clicks, bookings, revenue)
- Recent activity feed
- Performance metrics with trends

#### Schedule Management
- Weekly calendar view with time slots
- Drag-and-drop appointment management
- Travel and setup buffer visualization
- Real-time appointment updates

#### Leads Pipeline
- Kanban-style board with drag-and-drop
- Lead status tracking (New, HeldA, Confirmed, Booked, Completed, Lost)
- Search and filtering capabilities
- Detailed lead information modals

#### Analytics
- Interactive charts (Line, Bar, Pie)
- Booking and revenue trends
- Category breakdown analysis
- Export functionality for reports
- Date range filtering

#### Billing
- Invoice management and history
- Stripe integration for payments
- Payment method management
- Credits and refunds tracking

#### Settings
- Profile management
- Notification preferences (Email, SMS, Webhook)
- Service area configuration
- Compliance document upload
- 2FA setup (ready for integration)

## Tech Stack

### Core Framework
- **Next.js 14** - React framework with App Router
- **React 18** - UI library
- **TypeScript** - Type safety

### Styling
- **Emotion** - CSS-in-JS with theme support
- **Design Tokens** - Consistent colors, typography, spacing
- **Responsive Design** - Mobile-first approach

### State Management
- **React Query (TanStack Query)** - Server state management
- **React Context** - User session and theme
- **react-hook-form** - Form handling and validation

### Data Visualization
- **Recharts** - Charts and graphs
- **react-big-calendar** - Calendar component

### Development Tools
- **ESLint** - Code linting
- **Prettier** - Code formatting
- **Jest** - Unit testing
- **React Testing Library** - Component testing
- **TypeScript Strict Mode** - Enhanced type checking

## Getting Started

### Prerequisites
- Node.js 18.0 or higher
- npm 9.0 or higher

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd provider-dashboard
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

Edit `.env.local` with your configuration:
```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_key
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_key
```

4. Run the development server:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Building for Production

```bash
npm run build
npm start
```

## Project Structure

```
provider-dashboard/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── layout.tsx         # Root layout with providers
│   │   ├── page.tsx           # Home page (redirects)
│   │   ├── login/             # Authentication
│   │   └── dashboard/         # Dashboard routes
│   │       ├── page.tsx       # Main dashboard
│   │       ├── schedule/      # Schedule management
│   │       ├── leads/         # Lead pipeline
│   │       ├── analytics/     # Analytics & reports
│   │       ├── billing/       # Billing & invoices
│   │       └── settings/      # Settings & preferences
│   ├── components/
│   │   ├── ui/                # Reusable UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Select.tsx
│   │   │   └── Toast.tsx
│   │   └── layout/            # Layout components
│   │       ├── Header.tsx
│   │       ├── Sidebar.tsx
│   │       └── DashboardLayout.tsx
│   ├── features/              # Feature-specific components
│   ├── hooks/                 # Custom React hooks
│   │   ├── useAuth.ts
│   │   └── useDashboard.ts
│   ├── services/              # API service layer
│   │   ├── api.ts
│   │   ├── auth.service.ts
│   │   └── dashboard.service.ts
│   ├── styles/                # Global styles and theme
│   │   ├── theme.ts
│   │   └── globalStyles.ts
│   ├── types/                 # TypeScript type definitions
│   │   └── index.ts
│   ├── utils/                 # Utility functions
│   └── middleware/            # Route middleware
├── public/                    # Static assets
├── .eslintrc.json            # ESLint configuration
├── .prettierrc               # Prettier configuration
├── tsconfig.json             # TypeScript configuration
├── next.config.js            # Next.js configuration
├── jest.config.js            # Jest configuration
└── package.json              # Dependencies and scripts
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Run TypeScript type checking
- `npm test` - Run tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Generate test coverage report

## API Integration

The dashboard communicates with the backend API through a centralized service layer. All API calls include:

- Automatic JWT token injection
- Request/response interceptors
- Error handling and retry logic
- TypeScript type safety

### Example API Configuration

```typescript
// src/services/api.ts
const apiService = new ApiService({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 30000,
});
```

### Making API Calls

```typescript
// Using React Query hooks
const { data, isLoading, error } = useLeads({ status: 'New' });

// Using mutation hooks
const updateLead = useUpdateLeadStatus();
updateLead.mutate({ id: leadId, status: 'Confirmed' });
```

## Design System

### Colors
- **Primary Blue**: #2D6AE3 (buttons, links, highlights)
- **Neutral Grays**: #F5F6F8 (backgrounds) to #111827 (text)
- **Accent Green**: #10B981 (success)
- **Accent Red**: #EF4444 (errors)
- **Accent Yellow**: #F59E0B (warnings)

### Typography
- **Font Family**: Inter
- **Sizes**: 12px to 36px scale
- **Weights**: 400 (normal), 500 (medium), 600 (semibold), 700 (bold)

### Spacing
- **Scale**: 4px base unit (4, 8, 12, 16, 24, 32, 48, 64, 80, 96)

### Border Radius
- **Small**: 4px
- **Base**: 8px
- **Medium**: 10px
- **Large**: 12px
- **Full**: 9999px (pills)

## Accessibility

The application is built with WCAG AA compliance in mind:

- Semantic HTML elements
- ARIA labels and roles
- Keyboard navigation support
- Focus indicators on all interactive elements
- Color contrast ratios meeting AA standards
- Screen reader friendly

### Keyboard Shortcuts
- `Tab` / `Shift+Tab` - Navigate between elements
- `Enter` / `Space` - Activate buttons and links
- `Esc` - Close modals and dropdowns

## Performance Optimization

- **Code Splitting**: Dynamic imports for heavy components
- **Lazy Loading**: Images and non-critical components
- **React Query Caching**: Intelligent data caching and revalidation
- **Optimized Bundle**: Tree-shaking and minification
- **CDN-Ready**: Optimized for static asset delivery

## Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

### Test Structure

```
src/
├── components/
│   └── ui/
│       ├── Button.tsx
│       └── Button.test.tsx
├── hooks/
│   ├── useAuth.ts
│   └── useAuth.test.ts
└── services/
    ├── api.ts
    └── api.test.ts
```

## Deployment

### Vercel (Recommended)

1. Push code to GitHub
2. Import project in Vercel
3. Configure environment variables
4. Deploy

### Docker

```bash
# Build image
docker build -t localfix-dashboard .

# Run container
docker run -p 3000:3000 localfix-dashboard
```

### AWS / Other Platforms

Build the static export:
```bash
npm run build
```

Deploy the `.next` folder and `public` directory to your hosting platform.

## Environment Variables

Required environment variables:

- `NEXT_PUBLIC_API_URL` - Backend API endpoint
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` - Stripe public key
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` - Google Maps API key

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## Contributing

1. Create a feature branch
2. Make your changes
3. Run tests and linting
4. Submit a pull request

## License

Proprietary - LocalFix.ai

## Support

For issues or questions:
- Email: support@localfix.ai
- Documentation: https://docs.localfix.ai
- Status: https://status.localfix.ai

---

Built with care by the LocalFix.ai team
