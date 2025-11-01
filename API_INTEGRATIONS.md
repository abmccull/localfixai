# LocalFix.ai API Integrations Documentation

This document provides comprehensive information about all external API integrations implemented in the LocalFix.ai platform.

## Table of Contents

1. [Google Places API](#google-places-api)
2. [Google Calendar FreeBusy API](#google-calendar-freebusy-api)
3. [Stripe Billing API](#stripe-billing-api)
4. [AWS S3 Storage](#aws-s3-storage)
5. [SendGrid Email Service](#sendgrid-email-service)
6. [Twilio SMS Service](#twilio-sms-service)
7. [Configuration](#configuration)
8. [Error Handling](#error-handling)
9. [Rate Limiting](#rate-limiting)
10. [Monitoring](#monitoring)

---

## Google Places API

### Overview

The Google Places API integration provides provider discovery, rating verification, and compliance monitoring functionality.

### Features

- **Provider Search**: Search for service providers by location and trade type
- **Rating Verification**: Verify providers meet minimum rating requirements (≥4.0★, ≥30 reviews)
- **Nightly Sync**: Automated sync job to refresh provider ratings and review counts
- **Compliance Checking**: Monitor providers for probation (< 3.9★) and suspension (< 3.5★)
- **Review Snippets**: Extract top-rated reviews for display

### Configuration

```env
GOOGLE_PLACES_API_KEY=your-google-places-api-key
MIN_GOOGLE_RATING=4.0
MIN_REVIEW_COUNT=30
```

### Usage

```typescript
import { googlePlacesService } from './integrations/google/places.service';

// Search for providers
const providers = await googlePlacesService.searchProviders({
  query: 'plumber',
  location: { lat: 40.7608, lng: -111.8910 },
  radius: 25000,
  type: 'plumber'
});

// Get place details
const details = await googlePlacesService.getPlaceDetails('ChIJN1t_tDeuEmsRUsoyG83frY4');

// Check compliance
const compliance = await googlePlacesService.checkCompliance({
  rating: 4.5,
  review_count: 50
});

// Sync provider data
const googleData = await googlePlacesService.syncProviderData('ChIJN1t_tDeuEmsRUsoyG83frY4');
```

### Rate Limiting

- **Limit**: 60 requests per minute
- **Strategy**: Client-side rate limiting with request counting
- **Behavior**: Throws `ExternalServiceError` when limit exceeded

### Nightly Sync Job

The nightly sync job runs at 2 AM Mountain Time and:

1. Fetches updated Google data for all active providers
2. Checks compliance against rating/review thresholds
3. Places providers on probation if rating < 3.9★
4. Suspends providers if rating < 3.5★ or reviews < 20
5. Reactivates providers if rating improves to ≥ 4.0★
6. Sends email notifications for status changes

### Error Handling

- **Network Errors**: Retried up to 3 times with exponential backoff
- **API Errors**: Circuit breaker opens after 5 consecutive failures
- **Rate Limit**: Immediate failure with descriptive error message

---

## Google Calendar FreeBusy API

### Overview

OAuth2-based integration for provider calendar access and availability management.

### Features

- **OAuth2 Flow**: Complete OAuth2 PKCE flow for calendar access
- **FreeBusy Queries**: Check provider availability across date ranges
- **Available Slots**: Calculate available time slots based on working hours
- **Event Management**: Create, update, and delete calendar events
- **Concurrent Queries**: Query multiple provider calendars simultaneously
- **Timezone Support**: Full timezone conversion and handling

### Configuration

```env
GOOGLE_CALENDAR_CLIENT_ID=your-google-calendar-client-id
GOOGLE_CALENDAR_CLIENT_SECRET=your-google-calendar-client-secret
GOOGLE_CALENDAR_REDIRECT_URI=http://localhost:3000/auth/google/callback
```

### OAuth2 Flow

```typescript
import { googleCalendarService } from './integrations/google/calendar.service';

// Step 1: Generate authorization URL
const authUrl = googleCalendarService.generateAuthUrl('state-token');
// Redirect user to authUrl

// Step 2: Exchange authorization code for tokens
const tokens = await googleCalendarService.exchangeCodeForTokens(code);
// Store tokens.access_token and tokens.refresh_token

// Step 3: Refresh access token when expired
const newTokens = await googleCalendarService.refreshAccessToken(refreshToken);
```

### FreeBusy Queries

```typescript
// Query single provider availability
const busyPeriods = await googleCalendarService.queryFreeBusy(
  ['provider-calendar-id@gmail.com'],
  new Date('2025-01-01'),
  new Date('2025-01-07'),
  'America/Denver',
  accessToken
);

// Get available slots
const slots = await googleCalendarService.getAvailableSlots(
  'provider-calendar-id@gmail.com',
  new Date('2025-01-01'),
  new Date('2025-01-07'),
  60, // 60-minute slots
  'America/Denver',
  accessToken,
  { start: '08:00', end: '18:00' }
);
```

### Event Management

```typescript
// Create appointment event
const eventId = await googleCalendarService.createEvent(
  'provider-calendar-id@gmail.com',
  'Plumbing Service - John Doe',
  'Emergency plumbing repair',
  new Date('2025-01-05T10:00:00'),
  new Date('2025-01-05T11:00:00'),
  'America/Denver',
  accessToken,
  'customer@example.com'
);

// Update event
await googleCalendarService.updateEvent(
  'provider-calendar-id@gmail.com',
  eventId,
  {
    startTime: new Date('2025-01-05T11:00:00'),
    endTime: new Date('2025-01-05T12:00:00'),
  },
  'America/Denver',
  accessToken
);

// Delete event
await googleCalendarService.deleteEvent(
  'provider-calendar-id@gmail.com',
  eventId,
  accessToken
);
```

### Token Management

- **Access Tokens**: Valid for 1 hour
- **Refresh Tokens**: Valid indefinitely (unless revoked)
- **Auto-Refresh**: Implement automatic token refresh before expiry
- **Storage**: Store tokens securely in database with encryption

---

## Stripe Billing API

### Overview

Metered billing system for tracking lead generation and managing provider subscriptions.

### Features

- **Customer Management**: Create and manage Stripe customers
- **Metered Subscriptions**: Usage-based billing per lead
- **Invoice Management**: Automated weekly invoicing
- **Payment Methods**: Secure payment method collection
- **Credits**: Issue credits for invalid leads (duplicates, out-of-area)
- **Webhooks**: Handle payment events and subscription changes
- **Emergency Uplift**: Apply emergency pricing multiplier

### Configuration

```env
STRIPE_SECRET_KEY=sk_test_your-stripe-secret-key
STRIPE_PUBLISHABLE_KEY=pk_test_your-stripe-publishable-key
STRIPE_WEBHOOK_SECRET=whsec_your-webhook-secret
```

### Usage

```typescript
import { stripeBillingService } from './integrations/stripe/billing.service';

// Create customer
const customer = await stripeBillingService.createCustomer({
  email: 'provider@example.com',
  name: 'ABC Plumbing',
  metadata: { provider_id: 'prov_123' }
});

// Create metered subscription
const subscription = await stripeBillingService.createMeteredSubscription({
  customerId: customer.id,
  priceId: 'price_metered_leads',
  metadata: { plan: 'standard' }
});

// Report usage (lead generated)
await stripeBillingService.reportUsage({
  subscriptionItemId: subscription.items.data[0].id,
  quantity: 1, // 1 lead
  action: 'increment'
});

// Issue credit for invalid lead
const creditNote = await stripeBillingService.createCreditNote(
  invoiceId,
  2500, // $25.00
  'Duplicate lead - credit issued',
  { lead_id: 'lead_123' }
);
```

### Webhook Handling

```typescript
// Verify webhook signature
const event = stripeBillingService.verifyWebhookSignature(
  request.body,
  request.headers['stripe-signature']
);

// Handle webhook events
switch (event.type) {
  case 'invoice.paid':
    await stripeBillingService.handleInvoicePaid(event.data.object);
    break;
  case 'invoice.payment_failed':
    await stripeBillingService.handlePaymentFailed(event.data.object);
    break;
  case 'customer.subscription.updated':
    await stripeBillingService.handleSubscriptionUpdated(event.data.object);
    break;
}
```

### Billing Cycle

- **Anchor**: Weekly billing on Mondays
- **Threshold**: Invoice sent when $500 accumulated
- **Due Date**: 7 days from invoice date
- **Retry**: 3 automatic retry attempts for failed payments

---

## AWS S3 Storage

### Overview

Secure document storage for provider licenses, insurance certificates, and logos.

### Features

- **Document Upload**: Encrypted upload to S3
- **Presigned URLs**: Temporary URLs for secure downloads
- **File Validation**: Type and size validation
- **Metadata Tagging**: Document metadata for organization
- **Direct Upload**: Client-side direct upload via presigned URLs

### Configuration

```env
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=us-west-2
AWS_S3_BUCKET=localfix-documents
```

### Usage

```typescript
import { s3StorageService } from './integrations/aws/s3.service';

// Upload document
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

// Generate presigned URL for download
const downloadUrl = await s3StorageService.getPresignedUrl({
  key: result.key,
  expiresIn: 3600, // 1 hour
  operation: 'getObject'
});

// Generate presigned URL for direct upload
const { url, key } = await s3StorageService.getPresignedUploadUrl(
  'prov_123',
  'insurance',
  'insurance-cert.pdf',
  'application/pdf',
  900 // 15 minutes
);

// Validate file before upload
const isValidType = s3StorageService.validateFileType('document.pdf', 'license');
const isValidSize = s3StorageService.validateFileSize(fileSize, 10); // 10MB max
```

### File Structure

```
s3://localfix-documents/
└── providers/
    └── {providerId}/
        ├── license/
        │   └── {timestamp}-{uuid}.pdf
        ├── insurance/
        │   └── {timestamp}-{uuid}.pdf
        └── logo/
            └── {timestamp}-{uuid}.png
```

### Allowed File Types

- **License**: PDF, JPG, JPEG, PNG
- **Insurance**: PDF, JPG, JPEG, PNG
- **Logo**: JPG, JPEG, PNG, SVG, WEBP

### File Size Limits

- **Default**: 10 MB
- **Logos**: 5 MB
- **Documents**: 10 MB

---

## SendGrid Email Service

### Overview

Transactional email service for appointments, reminders, and provider notifications.

### Features

- **Appointment Confirmations**: Email with ICS attachment
- **Reminders**: 24-hour and 1-hour reminders
- **Provider Notifications**: New lead alerts
- **Compliance Warnings**: Document expiry notifications
- **HTML Templates**: Professional email templates
- **Delivery Tracking**: Track email delivery status

### Configuration

```env
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@localfix.ai
```

### Usage

```typescript
import { emailService } from './integrations/communications/email.service';

// Send appointment confirmation
await emailService.sendAppointmentConfirmation('customer@example.com', {
  customerName: 'John Doe',
  providerName: 'ABC Plumbing',
  serviceName: 'Plumbing Repair',
  appointmentDate: 'January 5, 2025',
  appointmentTime: '10:00 AM - 11:00 AM',
  address: '123 Main St, Salt Lake City, UT',
  visitType: 'OnSite',
  providerPhone: '+1-801-555-1234',
  icsContent: calendarICS
});

// Send 24-hour reminder
await emailService.send24HourReminder('customer@example.com', appointmentData);

// Send 1-hour reminder
await emailService.send1HourReminder('customer@example.com', appointmentData);

// Send provider lead notification
await emailService.sendProviderLeadNotification('provider@example.com', {
  customerName: 'John Doe',
  serviceName: 'Plumbing Repair',
  appointmentTime: '10:00 AM',
  phoneNumber: '+1-801-555-5678',
  projectSummary: 'Leaking pipe under kitchen sink'
});

// Send compliance expiry warning
await emailService.sendComplianceExpiryWarning('provider@example.com', {
  providerName: 'ABC Plumbing',
  documentType: 'license',
  expiryDate: '2025-02-01',
  daysUntilExpiry: 15
});
```

### Email Templates

All emails include:
- Professional HTML formatting
- Mobile-responsive design
- LocalFix.ai branding
- Plain text fallback
- Unsubscribe links (where applicable)

---

## Twilio SMS Service

### Overview

SMS messaging service for time-sensitive notifications and reminders.

### Features

- **Appointment Reminders**: 24-hour and 1-hour SMS reminders
- **On My Way Notifications**: Technician en route alerts
- **Critical Alerts**: Urgent notifications
- **Provider Confirmations**: Appointment confirmation requests
- **Delivery Status**: Track message delivery

### Configuration

```env
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_FROM_PHONE=+1234567890
```

### Usage

```typescript
import { smsService } from './integrations/communications/sms.service';

// Send 24-hour reminder
const messageSid = await smsService.send24HourReminder('+18015551234', {
  customerName: 'John Doe',
  providerName: 'ABC Plumbing',
  appointmentDate: 'January 5',
  appointmentTime: '10:00 AM'
});

// Send 1-hour reminder
await smsService.send1HourReminder('+18015551234', {
  customerName: 'John Doe',
  providerName: 'ABC Plumbing',
  appointmentTime: '10:00 AM'
});

// Send "on my way" notification
await smsService.sendOnMyWayNotification('+18015551234', {
  customerName: 'John Doe',
  technicianName: 'Mike Johnson',
  estimatedArrival: '10:15 AM'
});

// Send critical alert
await smsService.sendCriticalAlert('+18015551234', {
  recipientName: 'John Doe',
  alertMessage: 'Technician running 30 minutes late'
});

// Check message status
const status = await smsService.getMessageStatus(messageSid);
```

### Phone Number Validation

```typescript
// Validate phone number format
const isValid = smsService.validatePhoneNumber('+18015551234'); // true
const isValid = smsService.validatePhoneNumber('8015551234');    // true (auto-normalized)
```

---

## Configuration

### Environment Variables

All configuration is managed through environment variables. Copy `.env.example` to `.env` and fill in your API credentials:

```bash
cp .env.example .env
```

### Required Configuration

- **Google Places API**: API key with Places API enabled
- **Google Calendar**: OAuth2 credentials with Calendar API enabled
- **Stripe**: Secret key and webhook secret
- **AWS S3**: Access key, secret key, and bucket name
- **SendGrid**: API key with transactional email permissions
- **Twilio**: Account SID, auth token, and phone number

### Optional Configuration

- Rate limiting settings
- Compliance thresholds
- SLA timeouts
- Logging levels

---

## Error Handling

All integrations implement comprehensive error handling:

### Error Classes

```typescript
- AppError: Base error class
- ValidationError: Input validation failures (400)
- NotFoundError: Resource not found (404)
- UnauthorizedError: Authentication failures (401)
- ForbiddenError: Authorization failures (403)
- ConflictError: Resource conflicts (409)
- RateLimitError: Rate limit exceeded (429)
- ExternalServiceError: Third-party API failures (502)
- DatabaseError: Database operation failures (500)
```

### Retry Logic

All external API calls implement automatic retry with:
- **Max Attempts**: 3
- **Initial Delay**: 1000ms
- **Backoff Multiplier**: 2x
- **Max Delay**: 30000ms
- **Jitter**: ±10%

### Circuit Breaker

External services use circuit breaker pattern:
- **Failure Threshold**: 5 consecutive failures
- **Timeout**: 60 seconds
- **Reset Timeout**: 30 seconds
- **States**: CLOSED, OPEN, HALF_OPEN

---

## Rate Limiting

### Google Places API

- **Limit**: 60 requests/minute
- **Strategy**: Client-side tracking
- **Behavior**: Immediate failure when exceeded

### Stripe API

- **Limit**: Managed by Stripe (typically 100 req/sec)
- **Strategy**: Automatic retry with exponential backoff
- **Behavior**: Honors Stripe rate limit headers

### SendGrid

- **Limit**: Based on plan (typically 100-1000 emails/day)
- **Strategy**: Queue-based sending
- **Behavior**: Fail gracefully with retry

### Twilio

- **Limit**: Based on plan (typically 100 messages/second)
- **Strategy**: Throttling with queue
- **Behavior**: Automatic retry on rate limit

---

## Monitoring

### Logging

All integrations log:
- Request/response metadata
- Errors and warnings
- Performance metrics
- PII is automatically redacted

### Metrics

Track:
- API call latency
- Success/failure rates
- Circuit breaker state
- Rate limit usage

### Health Checks

```typescript
// Check integration health
googlePlacesService.getCircuitBreakerState();
googleCalendarService.getCircuitBreakerState();
stripeBillingService.getCircuitBreakerState();
emailService.getCircuitBreakerState();
smsService.getCircuitBreakerState();
```

### Alerts

Set up alerts for:
- Circuit breaker opening
- Consecutive failures
- Rate limit approaching
- Payment failures

---

## Testing

### Unit Tests

Run unit tests for all integrations:

```bash
npm test
```

### Integration Tests

Run integration tests with sandbox environments:

```bash
npm run test:integration
```

### Mock Services

Test data available in `tests/mocks/`:
- Google Places responses
- Calendar availability
- Stripe webhooks
- Email/SMS delivery

---

## Best Practices

1. **Always use retry logic** for external API calls
2. **Monitor circuit breaker states** for early warning
3. **Validate input** before making API calls
4. **Store credentials securely** using environment variables or secrets manager
5. **Implement proper logging** without exposing sensitive data
6. **Test with sandbox environments** before production
7. **Handle rate limits gracefully** with exponential backoff
8. **Monitor API quotas** to avoid unexpected costs
9. **Implement webhook signature verification** for security
10. **Keep dependencies updated** for security patches

---

## Support

For issues or questions:
- Check error logs first
- Review circuit breaker states
- Verify API credentials
- Check API status pages
- Contact support: support@localfix.ai

---

## License

Proprietary - LocalFix.ai © 2025
