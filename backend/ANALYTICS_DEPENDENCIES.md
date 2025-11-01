# Analytics System - Required Dependencies

## Overview

The LocalFix.ai Analytics System requires additional npm packages for AWS CloudWatch integration. This document provides installation instructions and dependency information.

---

## Required Packages

### Production Dependencies

```json
{
  "@aws-sdk/client-cloudwatch": "^3.914.0",
  "@aws-sdk/client-cloudwatch-logs": "^3.914.0"
}
```

### Installation

```bash
# From the backend directory
cd backend

# Install both CloudWatch packages
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs

# Or using yarn
yarn add @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs

# Or using pnpm
pnpm add @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

---

## Verification

### Check Installation

```bash
# Verify packages are installed
npm list | grep cloudwatch

# Expected output:
# ├── @aws-sdk/client-cloudwatch@3.914.0
# └── @aws-sdk/client-cloudwatch-logs@3.914.0
```

### Test Import

```bash
# Test that the packages can be imported
node -e "const { CloudWatchClient } = require('@aws-sdk/client-cloudwatch'); console.log('✅ CloudWatch SDK installed');"
```

---

## Existing Dependencies

The analytics system leverages existing dependencies already in your `package.json`:

### Already Available
- `pg` - PostgreSQL database client
- `redis` - Redis caching
- `express` - API framework
- `winston` - Logging
- `uuid` - ID generation

### DevDependencies
- `@types/node` - TypeScript Node types
- `jest` - Testing framework
- `supertest` - API testing

---

## Optional Dependencies

### For Enhanced Monitoring (Optional)

```bash
# Datadog integration (alternative to CloudWatch)
npm install dd-trace

# New Relic integration (alternative to CloudWatch)
npm install newrelic

# Prometheus metrics (alternative to CloudWatch)
npm install prom-client
```

---

## Package Sizes

| Package | Installed Size | Description |
|---------|---------------|-------------|
| @aws-sdk/client-cloudwatch | ~2.5 MB | CloudWatch metrics and alarms |
| @aws-sdk/client-cloudwatch-logs | ~2.0 MB | CloudWatch log streaming |
| **Total** | **~4.5 MB** | Both packages |

---

## Compatibility

### Node.js Version
- **Required:** Node.js 18.0.0 or higher
- **Recommended:** Node.js 20.x (LTS)

### AWS SDK Version
- **Current:** v3.x (modular architecture)
- **Minimum:** 3.900.0
- **Recommended:** Latest patch version

### TypeScript Version
- **Required:** TypeScript 5.0.0 or higher
- **Current:** 5.9.3

---

## Build Configuration

### TypeScript Configuration

No changes needed to `tsconfig.json`. The AWS SDK v3 packages work with existing configuration.

### ESLint Configuration

No changes needed. The AWS SDK follows standard JavaScript/TypeScript patterns.

---

## Environment Variables

After installing dependencies, configure these environment variables:

```bash
# Required for CloudWatch
CLOUDWATCH_ENABLED=true
CLOUDWATCH_NAMESPACE=LocalFix.ai
CLOUDWATCH_LOG_GROUP=/localfix/analytics

# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key_here
AWS_SECRET_ACCESS_KEY=your_secret_here
```

---

## Troubleshooting

### Installation Failures

#### Issue: npm install fails with EACCES

**Solution:**
```bash
# Fix npm permissions
sudo chown -R $USER:$GROUP ~/.npm
sudo chown -R $USER:$GROUP ~/.config

# Then retry install
npm install @aws-sdk/client-cloudwatch @aws-sdk/client-cloudwatch-logs
```

#### Issue: Module not found after installation

**Solution:**
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

#### Issue: TypeScript compilation errors

**Solution:**
```bash
# Ensure TypeScript is up to date
npm install -D typescript@latest

# Rebuild
npm run build
```

---

## Security Considerations

### Dependency Vulnerabilities

```bash
# Check for vulnerabilities
npm audit

# Auto-fix (if available)
npm audit fix

# Manual review
npm audit --json
```

### Version Locking

The `package-lock.json` file ensures consistent installations across environments. Always commit this file to version control.

---

## Alternative CloudWatch Integration

If you prefer not to use AWS SDK directly, you can:

1. **Disable CloudWatch** (Set `CLOUDWATCH_ENABLED=false`)
2. **Use Alternative Monitoring** (Datadog, New Relic, Prometheus)
3. **Use CloudWatch Agent** (Run on EC2 instances)

The analytics system will work without CloudWatch - metrics will still be tracked in PostgreSQL, but won't be published to AWS.

---

## Production Deployment

### Docker

Add to `Dockerfile`:

```dockerfile
# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# The CloudWatch packages will be included automatically
```

### AWS Lambda

Include in `serverless.yml` or SAM template:

```yaml
functions:
  analytics:
    runtime: nodejs20.x
    handler: dist/analytics.handler
    # AWS SDK is pre-installed in Lambda runtime
    # No need to bundle @aws-sdk packages
```

**Note:** AWS Lambda includes AWS SDK v3 by default. You can exclude these from the deployment bundle to reduce size.

---

## Cost Implications

### NPM Package Costs
- **Free** - No licensing fees for AWS SDK

### AWS CloudWatch Costs (when enabled)
- **Custom Metrics:** $0.30 per metric per month
- **API Requests:** $0.01 per 1,000 requests
- **Log Ingestion:** $0.50 per GB
- **Log Storage:** $0.03 per GB per month

**Estimated Monthly Cost:** $10-50 for typical usage (see [CloudWatch Pricing](https://aws.amazon.com/cloudwatch/pricing/))

---

## Next Steps

After installing dependencies:

1. ✅ Run database migration
2. ✅ Configure environment variables
3. ✅ Start application
4. ✅ Verify analytics endpoints
5. ✅ Set up CloudWatch dashboard (optional)

See [ANALYTICS_INSTALLATION.md](./ANALYTICS_INSTALLATION.md) for complete setup guide.

---

## Support

For dependency issues:
- NPM Registry: https://www.npmjs.com
- AWS SDK Docs: https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/
- GitHub Issues: https://github.com/aws/aws-sdk-js-v3/issues
- Internal Support: dev@localfix.ai
