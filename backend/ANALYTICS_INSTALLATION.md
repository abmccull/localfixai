# LocalFix.ai Analytics System - Installation Guide

## Overview

This guide provides step-by-step instructions for installing and configuring the comprehensive analytics tracking and monitoring system for LocalFix.ai.

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Redis 6+
- AWS Account (optional, for CloudWatch integration)

---

## Installation Steps

### Step 1: Install NPM Dependencies

The analytics system requires additional AWS SDK packages for CloudWatch integration.

```bash
cd backend

# Install CloudWatch dependencies
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

**Verify Installation:**
```bash
npm list | grep cloudwatch
```

Expected output:
```
├── @aws-sdk/client-cloudwatch@3.x.x
└── @aws-sdk/client-cloudwatch-logs@3.x.x
```

---

### Step 2: Run Database Migrations

Apply the analytics schema migration to create all required tables.

```bash
# Method 1: Using npm script
npm run migrate

# Method 2: Direct SQL execution
psql $DATABASE_URL -f migrations/003_analytics_schema.sql
```

**Verify Migration:**
```sql
-- Connect to database
psql $DATABASE_URL

-- Check tables exist
\dt analytics_*

-- Should show:
-- analytics_events
-- provider_metrics
-- system_metrics
-- discovery_metrics
-- api_metrics
-- external_api_tracking
-- mcp_tool_tracking
```

---

### Step 3: Configure Environment Variables

Add the following to your `.env` file:

```bash
# ============================================
# ANALYTICS CONFIGURATION
# ============================================

# Enable analytics tracking
ANALYTICS_ENABLED=true

# Redis cache TTL for analytics (seconds)
ANALYTICS_CACHE_TTL=300

# Data retention periods (days)
ANALYTICS_EVENT_RETENTION=90
TELEMETRY_RETENTION=30

# ============================================
# CLOUDWATCH CONFIGURATION (Optional)
# ============================================

# Enable CloudWatch integration
CLOUDWATCH_ENABLED=true

# CloudWatch namespace (appears in metrics dashboard)
CLOUDWATCH_NAMESPACE=LocalFix.ai

# CloudWatch log group name
CLOUDWATCH_LOG_GROUP=/localfix/analytics

# AWS Region
AWS_REGION=us-east-1

# AWS Credentials (use IAM roles in production)
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
```

**Production Recommendations:**
- Use AWS IAM roles instead of access keys
- Set `CLOUDWATCH_ENABLED=false` in development
- Use environment-specific namespaces (e.g., `LocalFix.ai-prod`)

---

### Step 4: Verify Redis Connection

The analytics system uses Redis for caching. Verify connectivity:

```bash
# Test Redis connection
redis-cli ping
# Expected: PONG

# Check Redis is accessible from your app
node -e "const redis = require('redis'); const client = redis.createClient(); client.on('connect', () => console.log('Redis connected!')); client.connect();"
```

---

### Step 5: Initialize CloudWatch (Optional)

If using CloudWatch integration, set up log groups and initial configuration.

```bash
# Create CloudWatch log group
aws logs create-log-group \
  --log-group-name /localfix/analytics \
  --region us-east-1

# Set retention policy (30 days)
aws logs put-retention-policy \
  --log-group-name /localfix/analytics \
  --retention-in-days 30 \
  --region us-east-1
```

See [docs/CLOUDWATCH_SETUP.md](./docs/CLOUDWATCH_SETUP.md) for complete CloudWatch configuration.

---

### Step 6: Build and Start the Application

```bash
# Build TypeScript
npm run build

# Start application
npm start

# Or for development with auto-reload
npm run dev
```

**Verify Startup:**
Check logs for analytics initialization:
```bash
tail -f logs/app.log | grep -i analytics
```

Expected output:
```
[INFO] Analytics services initialized
[INFO] CloudWatch integration initialized (or disabled if CLOUDWATCH_ENABLED=false)
[INFO] Analytics routes mounted at /api/v1/analytics
```

---

### Step 7: Verify Installation

#### Test 1: Health Check

```bash
curl http://localhost:3000/api/v1/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-20T10:00:00Z",
  "version": "v1"
}
```

#### Test 2: System Health Endpoint

```bash
curl http://localhost:3000/api/v1/analytics/system/health
```

Expected response:
```json
{
  "success": true,
  "data": {
    "timestamp": "2025-01-20T10:00:00Z",
    "platform": { ... },
    "apiPerformance": [ ... ],
    "externalAPIs": [ ... ]
  }
}
```

#### Test 3: Event Tracking

```bash
# Test event tracking via application code
node -e "
const events = require('./dist/services/events.service').default;
events.trackProviderImpression('test-provider-123', 'test-session-456', {test: true})
  .then(id => console.log('Event tracked:', id))
  .catch(err => console.error('Error:', err));
"
```

#### Test 4: Verify Database

```sql
-- Check analytics events table
SELECT COUNT(*) FROM analytics_events;

-- View recent events
SELECT event_type, created_at
FROM analytics_events
ORDER BY created_at DESC
LIMIT 10;
```

---

### Step 8: Run Tests

Execute the test suite to verify all components:

```bash
# Run all tests
npm test

# Run specific test suites
npm run test:unit
npm run test:integration

# Run with coverage
npm test -- --coverage
```

**Expected Results:**
- All tests should pass
- Coverage should be >80%

---

## Post-Installation Configuration

### 1. Set Up Automated Daily Aggregation

Create a cron job to aggregate daily metrics:

```bash
# Add to crontab
crontab -e

# Run daily at 1 AM
0 1 * * * cd /path/to/backend && node -e "require('./dist/services/metrics.service').default.aggregateDailyProviderMetrics()" >> /var/log/analytics-cron.log 2>&1
```

### 2. Configure Data Retention Cleanup

Create a cron job for data retention:

```bash
# Add to crontab
crontab -e

# Run daily at 2 AM
0 2 * * * cd /path/to/backend && node -e "require('./dist/services/events.service').default.deleteOldEvents(90); require('./dist/services/telemetry.service').default.deleteOldTelemetryData(30);" >> /var/log/cleanup-cron.log 2>&1
```

### 3. Create CloudWatch Dashboard

```bash
# Generate dashboard configuration
node -e "console.log(JSON.stringify(require('./dist/integrations/aws/cloudwatch.service').default.getDashboardConfig()))" > dashboard-config.json

# Create dashboard in AWS
aws cloudwatch put-dashboard \
  --dashboard-name LocalFix-Analytics \
  --dashboard-body file://dashboard-config.json \
  --region us-east-1
```

### 4. Configure CloudWatch Alarms

Run the alarm setup script:

```bash
# Create all critical alarms
node scripts/setup-cloudwatch-alarms.js
```

Or manually create alarms (see [docs/CLOUDWATCH_SETUP.md](./docs/CLOUDWATCH_SETUP.md)).

---

## Validation Checklist

Use this checklist to verify successful installation:

- [ ] NPM packages installed (@aws-sdk/client-cloudwatch, @aws-sdk/client-cloudwatch-logs)
- [ ] Database migration applied (analytics_events table exists)
- [ ] Environment variables configured
- [ ] Redis connection verified
- [ ] CloudWatch log group created (if enabled)
- [ ] Application starts without errors
- [ ] Health check endpoint responds
- [ ] System health endpoint returns data
- [ ] Event tracking works (test event created)
- [ ] All tests pass
- [ ] Cron jobs configured
- [ ] CloudWatch dashboard created (if enabled)
- [ ] Alarms configured (if enabled)

---

## Troubleshooting

### Issue: Migration Fails

**Error:** `relation "analytics_events" already exists`

**Solution:**
```sql
-- Check if migration already applied
\dt analytics_events

-- If table exists, migration was already run
-- To reapply, drop and recreate:
DROP TABLE IF EXISTS analytics_events CASCADE;
-- Then rerun migration
```

### Issue: CloudWatch Metrics Not Appearing

**Possible Causes:**
1. `CLOUDWATCH_ENABLED=false` in .env
2. Invalid AWS credentials
3. Insufficient IAM permissions

**Solution:**
```bash
# Verify environment variable
echo $CLOUDWATCH_ENABLED

# Test AWS credentials
aws sts get-caller-identity

# Check IAM permissions
# Required: cloudwatch:PutMetricData, logs:CreateLogGroup, logs:PutLogEvents
```

### Issue: Redis Connection Error

**Error:** `Redis connection refused`

**Solution:**
```bash
# Check Redis is running
redis-cli ping

# If not running, start Redis
redis-server

# Check connection string in .env
# Default: redis://localhost:6379
```

### Issue: Test Failures

**Error:** `Cannot find module 'dist/...'`

**Solution:**
```bash
# Rebuild TypeScript
npm run build

# Rerun tests
npm test
```

---

## Next Steps

After successful installation:

1. **Read Documentation**
   - [ANALYTICS_README.md](./docs/ANALYTICS_README.md) - System overview
   - [ANALYTICS_API.md](./docs/ANALYTICS_API.md) - API reference
   - [CLOUDWATCH_SETUP.md](./docs/CLOUDWATCH_SETUP.md) - Monitoring setup

2. **Integrate with Application**
   - Add event tracking to existing endpoints
   - Implement provider dashboard analytics views
   - Set up automated reporting

3. **Monitor Performance**
   - Review CloudWatch dashboard daily
   - Check alarm notifications
   - Analyze metric trends

4. **Optimize**
   - Tune cache TTL based on usage patterns
   - Adjust alarm thresholds based on baselines
   - Optimize slow queries

---

## Support

For installation assistance:
- Email: dev@localfix.ai
- Documentation: https://docs.localfix.ai
- GitHub Issues: https://github.com/localfix/backend/issues
