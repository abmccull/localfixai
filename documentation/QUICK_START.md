# LocalFix.ai API Integrations - Quick Start Guide

This guide will help you get started with the LocalFix.ai external API integrations quickly.

## Prerequisites

- Node.js 18+ installed
- npm 9+ installed
- API credentials ready (see below)

## 5-Minute Setup

### 1. Install Dependencies

```bash
cd /Users/abmccull/Desktop/localfix.ai
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your API credentials:

```env
# Google APIs (required for provider discovery)
GOOGLE_PLACES_API_KEY=your-api-key
GOOGLE_CALENDAR_CLIENT_ID=your-client-id
GOOGLE_CALENDAR_CLIENT_SECRET=your-client-secret

# Stripe (required for billing)
STRIPE_SECRET_KEY=sk_test_your-key
STRIPE_WEBHOOK_SECRET=whsec_your-secret

# AWS S3 (required for documents)
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_S3_BUCKET=localfix-documents

# SendGrid (required for emails)
SENDGRID_API_KEY=your-api-key

# Twilio (required for SMS)
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_FROM_PHONE=+1234567890

# Database (configure separately)
DATABASE_URL=postgresql://user:pass@localhost:5432/localfix_db
REDIS_URL=redis://localhost:6379
```

### 3. Build and Test

```bash
# Build TypeScript
npm run build

# Run tests
npm test

# Start development server
npm run dev
```

## Getting API Credentials

### Google Places API
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project
3. Enable "Places API"
4. Create credentials → API key
5. Restrict API key to Places API

### Google Calendar API
1. Same project as above
2. Enable "Google Calendar API"
3. Create OAuth 2.0 Client ID
4. Add authorized redirect URI: `http://localhost:3000/auth/google/callback`
5. Copy Client ID and Client Secret

### Stripe
1. Go to [Stripe Dashboard](https://dashboard.stripe.com)
2. Get your test API keys (starts with `sk_test_`)
3. Set up a webhook endpoint: `https://your-domain.com/api/webhooks/stripe`
4. Copy webhook signing secret (starts with `whsec_`)

### AWS S3
1. Go to [AWS Console](https://console.aws.amazon.com)
2. Create an S3 bucket (e.g., `localfix-documents`)
3. Enable default encryption (AES-256)
4. Create IAM user with S3 permissions
5. Generate access key and secret key

### SendGrid
1. Go to [SendGrid](https://sendgrid.com)
2. Sign up for free account
3. Create an API key with "Mail Send" permission
4. Verify your sender email address

### Twilio
1. Go to [Twilio Console](https://console.twilio.com)
2. Sign up for free account
3. Get Account SID and Auth Token
4. Purchase a phone number

## Quick Usage Examples

### Google Places - Find Providers

```typescript
import { googlePlacesService } from './src/integrations/google/places.service';

const providers = await googlePlacesService.searchProviders({
  query: 'plumber',
  location: { lat: 40.7608, lng: -111.8910 }, // Salt Lake City
  radius: 25000 // 25km
});

console.log(`Found ${providers.length} providers`);
```

### Google Calendar - Get Availability

```typescript
import { googleCalendarService } from './src/integrations/google/calendar.service';

// Step 1: Get OAuth URL
const authUrl = googleCalendarService.generateAuthUrl();
console.log('Visit:', authUrl);

// Step 2: Exchange code for tokens (after user authorizes)
const tokens = await googleCalendarService.exchangeCodeForTokens(code);

// Step 3: Check availability
const slots = await googleCalendarService.getAvailableSlots(
  'calendar@gmail.com',
  new Date('2025-01-01'),
  new Date('2025-01-07'),
  60, // 60-minute slots
  'America/Denver',
  tokens.access_token
);

console.log(`Found ${slots.length} available slots`);
```

### Stripe - Track Lead Usage

```typescript
import { stripeBillingService } from './src/integrations/stripe/billing.service';

// Create customer (one-time)
const customer = await stripeBillingService.createCustomer({
  email: 'provider@example.com',
  name: 'ABC Plumbing'
});

// Create subscription (one-time)
const subscription = await stripeBillingService.createMeteredSubscription({
  customerId: customer.id,
  priceId: 'price_metered_leads'
});

// Report usage (per lead)
await stripeBillingService.reportUsage({
  subscriptionItemId: subscription.items.data[0].id,
  quantity: 1
});

console.log('Usage reported for 1 lead');
```

### Send Email & SMS

```typescript
import { emailService } from './src/integrations/communications/email.service';
import { smsService } from './src/integrations/communications/sms.service';

// Send appointment confirmation
await emailService.sendAppointmentConfirmation('customer@example.com', {
  customerName: 'John Doe',
  providerName: 'ABC Plumbing',
  serviceName: 'Plumbing Repair',
  appointmentDate: 'January 5, 2025',
  appointmentTime: '10:00 AM',
  address: '123 Main St',
  visitType: 'OnSite',
  providerPhone: '+1-801-555-1234'
});

// Send SMS reminder
await smsService.send1HourReminder('+18015551234', {
  customerName: 'John Doe',
  providerName: 'ABC Plumbing',
  appointmentTime: '10:00 AM'
});

console.log('Notifications sent');
```

### Upload Document to S3

```typescript
import { s3StorageService } from './src/integrations/aws/s3.service';
import fs from 'fs';

const fileBuffer = fs.readFileSync('license.pdf');

const result = await s3StorageService.uploadDocument({
  file: fileBuffer,
  filename: 'license.pdf',
  contentType: 'application/pdf',
  providerId: 'prov_123',
  documentType: 'license',
  metadata: {
    license_number: 'LIC-12345',
    state: 'UT'
  }
});

console.log('Uploaded to:', result.url);
```

## Running the Nightly Sync Job

```typescript
import { googlePlacesSyncJob } from './src/jobs/google-places-sync.job';

// Start scheduled job (runs at 2 AM daily)
googlePlacesSyncJob.start();

// Or run manually
const results = await googlePlacesSyncJob.run();
console.log(`Synced ${results.length} providers`);
```

## Testing

### Run All Tests

```bash
npm test
```

### Run Specific Test File

```bash
npm test -- tests/unit/google-places.test.ts
```

### Check Coverage

```bash
npm test -- --coverage
```

### Watch Mode (for development)

```bash
npm run test:watch
```

## Common Issues & Solutions

### Issue: "Google Places API key is not configured"

**Solution**: Make sure `.env` file has `GOOGLE_PLACES_API_KEY` set

### Issue: "Stripe webhook signature verification failed"

**Solution**:
1. Check `STRIPE_WEBHOOK_SECRET` matches Stripe dashboard
2. Ensure request body is raw (not JSON parsed)

### Issue: "AWS S3 access denied"

**Solution**:
1. Verify IAM user has `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` permissions
2. Check bucket exists and is in correct region

### Issue: "SendGrid email not sending"

**Solution**:
1. Verify API key has "Mail Send" permission
2. Check sender email is verified in SendGrid
3. Check daily sending limit (100 for free tier)

### Issue: "Twilio SMS failing"

**Solution**:
1. Verify Account SID and Auth Token are correct
2. Check "from" phone number is verified
3. Ensure trial account has destination number verified

## Health Checks

Check integration status:

```typescript
import { googlePlacesService } from './src/integrations/google/places.service';
import { googleCalendarService } from './src/integrations/google/calendar.service';
import { stripeBillingService } from './src/integrations/stripe/billing.service';

console.log('Places Circuit Breaker:', googlePlacesService.getCircuitBreakerState());
console.log('Calendar Circuit Breaker:', googleCalendarService.getCircuitBreakerState());
console.log('Stripe Circuit Breaker:', stripeBillingService.getCircuitBreakerState());

// Expected: "CLOSED" for all (healthy)
// "OPEN" means service is experiencing failures
// "HALF_OPEN" means service is recovering
```

## Documentation

- **Full API Docs**: See `/API_INTEGRATIONS.md`
- **Implementation Details**: See `/IMPLEMENTATION_SUMMARY.md`
- **Project Overview**: See `/README.md`
- **Environment Variables**: See `/.env.example`

## Support

- Email: support@localfix.ai
- Documentation: `/API_INTEGRATIONS.md`
- Issues: Check logs in `./logs/` directory

## Next Steps

1. ✅ Set up all API credentials
2. ✅ Configure `.env` file
3. ✅ Install dependencies (`npm install`)
4. ✅ Run tests (`npm test`)
5. ⬜ Set up database (PostgreSQL)
6. ⬜ Set up Redis cache
7. ⬜ Create API endpoints
8. ⬜ Deploy to staging
9. ⬜ Test end-to-end flows
10. ⬜ Deploy to production

---

**You're all set!** Start integrating these services into your application.
