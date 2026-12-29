# LocalFix.ai MCP Server

A comprehensive Model Context Protocol (MCP) server implementation for LocalFix.ai, enabling ChatGPT integration for finding, comparing, and booking local service professionals.

## Plank & Go MCP package

A separate mock-backed MCP server for Plank & Go flooring estimates and in-home measure booking lives in [`packages/plankandgo-mcp`](packages/plankandgo-mcp). It is intended for local Claude/Cursor clients and does not call production Plank & Go APIs.

## Overview

LocalFix.ai connects consumers with vetted local professionals (plumbing, roofing, electrical, HVAC, flooring) through a ChatGPT-powered interface. This server implements four core MCP tools that enable seamless discovery, scheduling, and booking workflows.

## Features

### Core MCP Tools

1. **find_pros** (Read Tool)
   - Finds top 2 vetted providers by category and ZIP code
   - Filters: Licensed, insured, ≥4.0★ Google rating, ≥30 reviews, active status
   - Returns provider metadata with ratings, reviews, licenses, and service areas
   - Sub-500ms response time with Redis caching

2. **fetch_timeslots** (Read Tool)
   - Queries Google Calendar FreeBusy API for provider availability
   - Generates 30/60-minute slots for 7-14 days ahead
   - Respects provider buffers and existing soft holds
   - Returns available slots with timezone information

3. **capture_lead** (Write Tool)
   - Validates user contact information and project details
   - Creates lead record with soft-hold status ("HeldA")
   - Assigns to territory with fairness rotation
   - Returns leadId and 30-minute soft-hold expiry

4. **create_appointment** (Write Tool)
   - Converts soft-hold to hard booking
   - Creates appointment with SLA monitoring (15 min emergency / 2 hour standard)
   - Integrates with Google Calendar
   - Generates ICS calendar link
   - Implements backup provider workflow if primary misses SLA

### Additional Features

- **OpenAI GPT-4 Integration**: Natural language processing for category/ZIP extraction
- **Soft-Hold System**: Redis-based optimistic locking with 30-minute expiration
- **SLA Monitoring**: Automatic backup provider offering on confirmation timeout
- **Performance Optimization**: Database indexing and Redis caching for <500ms slot rendering
- **Security**: Input validation, rate limiting, audit logging, PII protection
- **Backup Provider Workflow**: Automatic failover if primary provider doesn't confirm

## Tech Stack

- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with connection pooling
- **Cache**: Redis (ioredis) for soft-holds and performance
- **AI**: OpenAI GPT-4 for natural language processing
- **Calendar**: Google Calendar FreeBusy API
- **Payment**: Stripe for billing integration
- **Testing**: Jest with >80% coverage target
- **Security**: Helmet, CORS, rate limiting, JWT

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL >= 13
- Redis >= 6.0
- OpenAI API key
- Google Cloud project with Calendar API enabled
- Stripe account

## Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd localfix.ai
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Set up PostgreSQL database**
```bash
createdb localfix_db
psql localfix_db < src/database/schema.sql
```

5. **Start Redis**
```bash
redis-server
```

## Configuration

Create a `.env` file based on `.env.example`:

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/localfix_db

# Redis
REDIS_URL=redis://localhost:6379

# OpenAI
OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_MODEL=gpt-4-turbo-preview

# Google APIs
GOOGLE_PLACES_API_KEY=your-google-places-api-key
GOOGLE_CALENDAR_CLIENT_ID=your-client-id
GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret

# Stripe
STRIPE_SECRET_KEY=sk_test_your-stripe-secret-key

# Application Settings
SOFT_HOLD_DURATION_MINUTES=30
EMERGENCY_SLA_MINUTES=15
STANDARD_SLA_MINUTES=120
MIN_GOOGLE_RATING=4.0
MIN_REVIEW_COUNT=30
```

## Running the Server

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

### Running Tests
```bash
# Run all tests
npm test

# Run tests with coverage
npm test -- --coverage

# Run tests in watch mode
npm run test:watch
```

## API Endpoints

### MCP Tools

#### Find Providers
```http
GET /api/v1/tools/find_pros?category=plumbing&zip=84101
```

**Response:**
```json
{
  "success": true,
  "data": {
    "providers": [
      {
        "providerId": "uuid",
        "name": "Best Plumbing Co",
        "rating": 4.8,
        "reviewCount": 125,
        "snippet": "Professional plumbing services",
        "serviceAreas": ["84101", "84102"],
        "licenses": [{"type": "Master Plumber", "state": "UT"}],
        "insuranceBadges": ["General Liability", "Workers Comp"],
        "categories": ["plumbing"]
      }
    ],
    "matchedCategory": "plumbing",
    "territory": "Salt Lake City Metro"
  }
}
```

#### Fetch Time Slots
```http
GET /api/v1/tools/fetch_timeslots?providerId=uuid&startDate=2025-01-15&days=7&visitType=OnSite&zip=84101
```

**Response:**
```json
{
  "success": true,
  "data": {
    "providerId": "uuid",
    "providerName": "Best Plumbing Co",
    "slots": [
      {
        "slotId": "slot_20250115_1",
        "startTime": "2025-01-15T10:00:00Z",
        "endTime": "2025-01-15T10:30:00Z",
        "durationMins": 30,
        "available": true
      }
    ],
    "timeZone": "America/Denver"
  }
}
```

#### Capture Lead
```http
POST /api/v1/leads/capture
Content-Type: application/json

{
  "userName": "John Doe",
  "userEmail": "john@example.com",
  "userPhone": "+1234567890",
  "category": "plumbing",
  "zip": "84101",
  "projectSummary": "Fix leaky faucet in kitchen",
  "consent": true,
  "selectedProviderId": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "leadId": "uuid",
    "status": "HeldA",
    "softHoldExpiry": "2025-01-15T10:30:00Z",
    "providerName": "Best Plumbing Co",
    "message": "Your request has been received! We've reserved a spot..."
  }
}
```

#### Create Appointment
```http
POST /api/v1/appointments/create
Content-Type: application/json

{
  "leadId": "uuid",
  "slotId": "slot_20250115_1",
  "visitType": "OnSite",
  "address": "123 Main St, Salt Lake City, UT 84101",
  "sourceSelection": "primary"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "appointmentId": "uuid",
    "confirmationDetails": {
      "providerName": "Best Plumbing Co",
      "startTime": "2025-01-15T10:00:00Z",
      "endTime": "2025-01-15T10:30:00Z",
      "visitType": "OnSite",
      "address": "123 Main St...",
      "slaDeadline": "2025-01-15T12:00:00Z"
    },
    "icsUrl": "data:text/calendar;base64,...",
    "message": "Your appointment has been booked!"
  }
}
```

## Database Schema

The database includes the following main tables:

- **provider_org**: Provider business information, licenses, insurance, Google data
- **territory**: ZIP cluster definitions for service areas
- **lead**: Consumer inquiries with soft-hold tracking
- **appointment**: Scheduled appointments with SLA monitoring
- **app_user**: Provider dashboard users with role-based access
- **slot_hold**: Time slot reservations
- **audit_log**: Compliance and tracking logs

See `src/database/schema.sql` for complete DDL.

## Architecture

```
src/
├── config/           # Configuration management
├── database/         # Database connection and schema
├── cache/           # Redis caching layer
├── repositories/    # Data access layer
├── services/        # Business logic
│   └── mcp/        # MCP tool implementations
├── controllers/     # HTTP request handlers
├── middleware/      # Express middleware
├── routes/          # API route definitions
├── types/           # TypeScript type definitions
├── utils/           # Utility functions
└── tests/           # Unit and integration tests
```

## Performance Optimization

- **Database Indexing**: Optimized indexes on frequently queried fields
- **Redis Caching**:
  - Provider eligibility: 1 hour TTL
  - Time slots: 5 minutes TTL
  - find_pros results: 5 minutes TTL
- **Connection Pooling**: PostgreSQL pool (2-10 connections)
- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Target Metrics**:
  - Slot render latency: <500ms (95th percentile)
  - find_pros response: <200ms
  - Discovery precision: ≥90%

## Security

- **Input Validation**: Joi schemas for all inputs
- **Authentication**: JWT with OAuth 2.1/PKCE
- **Authorization**: Role-based access control (RBAC)
- **Rate Limiting**: Per-endpoint and global limits
- **Audit Logging**: All write operations logged
- **PII Protection**: Redaction in logs, encryption at rest
- **CORS**: Configurable origin whitelist
- **Helmet**: Security headers enabled

## Backup Provider Workflow

When a primary provider doesn't confirm within the SLA window:

1. System detects SLA deadline exceeded
2. Original appointment is cancelled
3. Lead status updated to "OfferB"
4. Second-best provider is automatically offered
5. User is notified via soft-blue banner in chat
6. New SLA timer starts for backup provider
7. If backup also fails, lead is marked "Lost"

## Monitoring & Logging

- **Winston Logger**: Structured JSON logging
- **Metrics Tracked**:
  - API response times
  - Error rates
  - Cache hit ratios
  - SLA compliance rates
  - Booking conversion rates
- **Health Check**: `GET /api/v1/health`

## Testing

Run the test suite:
```bash
npm test
```

Test coverage includes:
- ✅ Input validation for all MCP tools
- ✅ Provider eligibility filtering
- ✅ Soft-hold creation and expiration
- ✅ Slot conflict detection
- ✅ SLA monitoring logic
- ✅ Error handling scenarios

Target: >80% code coverage

## Deployment

### Docker
```bash
docker build -t localfix-mcp-server .
docker run -p 3000:3000 --env-file .env localfix-mcp-server
```

### AWS ECS
See deployment guide for AWS ECS/Fargate setup with:
- RDS PostgreSQL (Multi-AZ)
- ElastiCache Redis
- Application Load Balancer
- Auto-scaling configuration

## Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new features
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file

## Support

For issues and questions:
- GitHub Issues: <repository-url>/issues
- Documentation: <docs-url>
- Email: support@localfix.ai

## Roadmap

- [ ] Multi-language support
- [ ] Advanced scheduling algorithms
- [ ] Provider CRM integrations
- [ ] Real-time notifications via WebSocket
- [ ] Mobile app API support
- [ ] Analytics dashboard
- [ ] Machine learning for demand forecasting
