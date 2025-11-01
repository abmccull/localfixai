# AWS CloudWatch Setup Guide for LocalFix.ai Analytics

## Overview

This guide explains how to set up AWS CloudWatch for monitoring LocalFix.ai's analytics infrastructure, including custom metrics, dashboards, and alarms.

## Prerequisites

- AWS Account with appropriate permissions
- AWS CLI installed and configured
- LocalFix.ai backend deployed on AWS

## Table of Contents

1. [Environment Configuration](#environment-configuration)
2. [CloudWatch Logs Setup](#cloudwatch-logs-setup)
3. [Custom Metrics Configuration](#custom-metrics-configuration)
4. [Dashboard Creation](#dashboard-creation)
5. [Alarm Configuration](#alarm-configuration)
6. [Integration Testing](#integration-testing)

---

## Environment Configuration

### Required NPM Packages

Install the AWS CloudWatch SDK packages:

```bash
cd backend
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

### Environment Variables

Add the following to your `.env` file:

```bash
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key

# CloudWatch Configuration
CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=LocalFix.ai
CLOUDWATCH_LOG_GROUP=/localfix/analytics
```

---

## CloudWatch Logs Setup

### 1. Create Log Group

Create a CloudWatch Logs group for analytics:

```bash
aws logs create-log-group \
  --log-group-name /localfix/analytics \
  --region us-east-1
```

### 2. Set Retention Policy

Configure log retention (30 days recommended):

```bash
aws logs put-retention-policy \
  --log-group-name /localfix/analytics \
  --retention-in-days 30 \
  --region us-east-1
```

### 3. Create Log Streams

Log streams are created automatically by the application, but you can create them manually:

```bash
aws logs create-log-stream \
  --log-group-name /localfix/analytics \
  --log-stream-name api-metrics \
  --region us-east-1
```

---

## Custom Metrics Configuration

### Available Metrics

The LocalFix.ai analytics system publishes the following custom metrics:

| Metric Name | Unit | Description |
|-------------|------|-------------|
| `APILatency` | Milliseconds | API endpoint response time |
| `SlotRenderLatency` | Milliseconds | Time to render available slots |
| `BookingSuccessRate` | Percent | Percentage of successful bookings |
| `CardCTR` | Percent | Click-through rate for provider cards |
| `DiscoveryPrecision` | Percent | Discovery algorithm precision |
| `DiscoveryRecall` | Percent | Discovery algorithm recall |
| `ExternalAPIError` | Count | External API failure count |
| `ErrorRate` | Percent | Platform error rate |

### Metric Dimensions

Metrics can be filtered by:
- `Endpoint` - API endpoint path
- `ProviderId` - Specific provider UUID
- `Category` - Service category (plumbing, electrical, etc.)
- `Provider` - External API provider name

---

## Dashboard Creation

### Option 1: Programmatic Dashboard Creation

Use the AWS CLI to create a dashboard from the configuration:

```bash
# Generate dashboard config
node -e "const cloudwatch = require('./dist/integrations/aws/cloudwatch.service').default; console.log(JSON.stringify(cloudwatch.getDashboardConfig()));" > dashboard-config.json

# Create dashboard
aws cloudwatch put-dashboard \
  --dashboard-name LocalFix-Analytics \
  --dashboard-body file://dashboard-config.json \
  --region us-east-1
```

### Option 2: Manual Dashboard Creation

1. Open AWS CloudWatch Console
2. Navigate to Dashboards → Create dashboard
3. Name: `LocalFix-Analytics`
4. Add the following widgets:

#### Widget 1: API Latency

```json
{
  "type": "metric",
  "properties": {
    "metrics": [
      ["LocalFix.ai", "APILatency", {"stat": "Average"}],
      ["...", {"stat": "p95"}],
      ["...", {"stat": "p99"}]
    ],
    "period": 300,
    "stat": "Average",
    "region": "us-east-1",
    "title": "API Latency",
    "yAxis": {"left": {"label": "Milliseconds"}}
  }
}
```

#### Widget 2: Slot Render Performance

```json
{
  "type": "metric",
  "properties": {
    "metrics": [
      ["LocalFix.ai", "SlotRenderLatency", {"stat": "Average"}]
    ],
    "period": 300,
    "stat": "Average",
    "region": "us-east-1",
    "title": "Slot Render Latency",
    "yAxis": {"left": {"label": "Milliseconds"}},
    "annotations": {
      "horizontal": [
        {
          "value": 500,
          "label": "Critical Threshold",
          "color": "#FF0000"
        }
      ]
    }
  }
}
```

#### Widget 3: Booking Success Rate

```json
{
  "type": "metric",
  "properties": {
    "metrics": [
      ["LocalFix.ai", "BookingSuccessRate", {"stat": "Average"}]
    ],
    "period": 300,
    "stat": "Average",
    "region": "us-east-1",
    "title": "Booking Success Rate",
    "yAxis": {"left": {"label": "Percent"}},
    "annotations": {
      "horizontal": [
        {
          "value": 85,
          "label": "Target",
          "color": "#FFA500"
        }
      ]
    }
  }
}
```

#### Widget 4: Discovery Metrics

```json
{
  "type": "metric",
  "properties": {
    "metrics": [
      ["LocalFix.ai", "DiscoveryPrecision", {"stat": "Average"}],
      ["LocalFix.ai", "DiscoveryRecall", {"stat": "Average"}]
    ],
    "period": 300,
    "stat": "Average",
    "region": "us-east-1",
    "title": "Discovery Precision & Recall",
    "yAxis": {"left": {"label": "Percent"}}
  }
}
```

---

## Alarm Configuration

### Critical Alarms

#### 1. API Latency Critical

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name LocalFix-APILatency-Critical \
  --alarm-description "API latency exceeded 200ms threshold" \
  --metric-name APILatency \
  --namespace LocalFix.ai \
  --statistic Average \
  --period 300 \
  --evaluation-periods 2 \
  --threshold 200 \
  --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --region us-east-1
```

#### 2. Slot Render Critical

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name LocalFix-SlotRender-Critical \
  --alarm-description "Slot render latency exceeded 500ms threshold" \
  --metric-name SlotRenderLatency \
  --namespace LocalFix.ai \
  --statistic Average \
  --period 300 \
  --evaluation-periods 2 \
  --threshold 500 \
  --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --region us-east-1
```

#### 3. Booking Success Warning

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name LocalFix-BookingSuccess-Warning \
  --alarm-description "Booking success rate below 85% target" \
  --metric-name BookingSuccessRate \
  --namespace LocalFix.ai \
  --statistic Average \
  --period 900 \
  --evaluation-periods 3 \
  --threshold 85 \
  --comparison-operator LessThanThreshold \
  --treat-missing-data notBreaching \
  --region us-east-1
```

#### 4. Error Rate Critical

```bash
aws cloudwatch put-metric-alarm \
  --alarm-name LocalFix-ErrorRate-Critical \
  --alarm-description "Error rate exceeded 1% threshold" \
  --metric-name ErrorRate \
  --namespace LocalFix.ai \
  --statistic Average \
  --period 300 \
  --evaluation-periods 2 \
  --threshold 1 \
  --comparison-operator GreaterThanThreshold \
  --treat-missing-data notBreaching \
  --region us-east-1
```

### SNS Notifications

Configure SNS topic for alarm notifications:

```bash
# Create SNS topic
aws sns create-topic \
  --name localfix-alerts \
  --region us-east-1

# Subscribe email to topic
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:ACCOUNT_ID:localfix-alerts \
  --protocol email \
  --notification-endpoint ops@localfix.ai \
  --region us-east-1

# Add alarm action
aws cloudwatch put-metric-alarm \
  --alarm-name LocalFix-APILatency-Critical \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:localfix-alerts \
  ... (other parameters)
```

---

## Integration Testing

### Test Metric Publishing

Run the application and publish a test metric:

```typescript
import cloudwatch from './src/integrations/aws/cloudwatch.service';

// Publish test metric
await cloudwatch.publishAPILatency('/api/v1/test', 150);
```

Verify in CloudWatch Console:
1. Navigate to CloudWatch → Metrics
2. Select "LocalFix.ai" namespace
3. View "APILatency" metric
4. Confirm data point appears

### Test Alarm Triggering

Intentionally trigger an alarm to test notifications:

```typescript
// Publish high latency to trigger alarm
await cloudwatch.publishSlotRenderLatency(600); // Exceeds 500ms threshold
```

Wait 5-10 minutes and verify:
1. Alarm state changes to "ALARM" in console
2. SNS notification email is received

### Test Dashboard

1. Open CloudWatch Console → Dashboards
2. Select "LocalFix-Analytics" dashboard
3. Verify all widgets display data
4. Check that annotations (thresholds) are visible

---

## Monitoring Best Practices

### 1. Regular Review

- Review dashboard daily
- Check alarm history weekly
- Analyze trends monthly

### 2. Threshold Tuning

- Monitor false positive rates
- Adjust thresholds based on baseline performance
- Update targets as system improves

### 3. Cost Optimization

- Use metric filters to reduce log ingestion costs
- Set appropriate retention periods
- Delete unused metrics and dashboards

### 4. Security

- Use IAM roles instead of access keys in production
- Restrict CloudWatch permissions to necessary users
- Enable CloudTrail logging for CloudWatch API calls

---

## Troubleshooting

### Metrics Not Appearing

1. **Check Environment Variable**
   ```bash
   echo $CLOUDWATCH_ENABLED
   # Should output: true
   ```

2. **Verify IAM Permissions**
   ```json
   {
     "Effect": "Allow",
     "Action": [
       "cloudwatch:PutMetricData",
       "logs:CreateLogGroup",
       "logs:CreateLogStream",
       "logs:PutLogEvents"
     ],
     "Resource": "*"
   }
   ```

3. **Check Application Logs**
   ```bash
   grep "CloudWatch" logs/app.log
   ```

### High CloudWatch Costs

1. **Review Metric Count**
   ```bash
   aws cloudwatch list-metrics --namespace LocalFix.ai
   ```

2. **Reduce Publish Frequency**
   - Batch metric publishing
   - Use metric filters instead of raw logs

3. **Clean Up Old Metrics**
   - Metrics expire after 15 months
   - Manually delete custom metrics if needed

---

## Additional Resources

- [AWS CloudWatch Documentation](https://docs.aws.amazon.com/cloudwatch/)
- [CloudWatch Pricing](https://aws.amazon.com/cloudwatch/pricing/)
- [CloudWatch Best Practices](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Best_Practice_Recommended_Alarms_AWS_Services.html)

---

## Support

For CloudWatch setup assistance:
- Internal: ops@localfix.ai
- AWS Support: Create a support case
