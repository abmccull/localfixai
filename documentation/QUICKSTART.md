# Quick Start Guide

Get LocalFix.ai MCP Server running in 5 minutes!

## Using Docker Compose (Recommended)

1. **Clone and setup**
```bash
cd /Users/abmccull/Desktop/localfix.ai
cp .env.example .env
```

2. **Edit .env file**
Add your API keys:
- `OPENAI_API_KEY`
- `GOOGLE_PLACES_API_KEY`
- `GOOGLE_CALENDAR_CLIENT_ID` and `GOOGLE_CALENDAR_CLIENT_SECRET`
- `STRIPE_SECRET_KEY`

3. **Start all services**
```bash
docker-compose up -d
```

4. **Check health**
```bash
curl http://localhost:3000/api/v1/health
```

5. **Seed test data** (optional)
```bash
docker-compose exec app node dist/database/seed.js
```

## Manual Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Start PostgreSQL
```bash
# macOS with Homebrew
brew services start postgresql@15

# Create database
createdb localfix_db
psql localfix_db < src/database/schema.sql
```

### 3. Start Redis
```bash
# macOS with Homebrew
brew services start redis
```

### 4. Configure Environment
```bash
cp .env.example .env
# Edit .env with your credentials
```

### 5. Run Development Server
```bash
npm run dev
```

Server will start on http://localhost:3000

## Testing the MCP Tools

### 1. Find Providers
```bash
curl "http://localhost:3000/api/v1/tools/find_pros?category=plumbing&zip=84101"
```

### 2. Fetch Time Slots
```bash
curl "http://localhost:3000/api/v1/tools/fetch_timeslots?providerId=<UUID>&startDate=2025-01-20&days=7&visitType=OnSite&zip=84101"
```

### 3. Capture Lead
```bash
curl -X POST http://localhost:3000/api/v1/leads/capture \
  -H "Content-Type: application/json" \
  -d '{
    "userName": "John Doe",
    "userEmail": "john@example.com",
    "userPhone": "+1234567890",
    "category": "plumbing",
    "zip": "84101",
    "projectSummary": "Fix leaky faucet",
    "consent": true,
    "selectedProviderId": "<UUID>"
  }'
```

### 4. Create Appointment
```bash
curl -X POST http://localhost:3000/api/v1/appointments/create \
  -H "Content-Type: application/json" \
  -d '{
    "leadId": "<UUID>",
    "slotId": "<SLOT_ID>",
    "visitType": "OnSite",
    "address": "123 Main St, Salt Lake City, UT 84101",
    "sourceSelection": "primary"
  }'
```

## Seeding Test Data

Create sample providers and territories for testing:

```bash
npm run migrate
```

This will create:
- 5 sample providers (1 per category)
- 3 territories for Salt Lake City area
- Sample licenses and insurance records
- Google Calendar integrations

## Common Issues

### Database Connection Error
```
Error: ECONNREFUSED localhost:5432
```
**Solution**: Ensure PostgreSQL is running on port 5432

### Redis Connection Error
```
Error: connect ECONNREFUSED localhost:6379
```
**Solution**: Ensure Redis is running on port 6379

### API Key Errors
```
Error: Missing required environment variable: OPENAI_API_KEY
```
**Solution**: Add all required API keys to `.env` file

## Next Steps

1. Review the [README.md](README.md) for full documentation
2. Check out the API endpoints in [API Documentation](README.md#api-endpoints)
3. Run tests: `npm test`
4. Deploy to production (see deployment guide)

## Development Workflow

```bash
# Install dependencies
npm install

# Run in development mode with auto-reload
npm run dev

# Run tests
npm test

# Run tests with coverage
npm test -- --coverage

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint

# Format code
npm run format
```

## Monitoring

Check application health:
```bash
curl http://localhost:3000/api/v1/health
```

View logs:
```bash
# Docker
docker-compose logs -f app

# Manual
tail -f logs/combined.log
```

## Stop Services

```bash
# Docker Compose
docker-compose down

# Or with volume cleanup
docker-compose down -v
```

## Need Help?

- Check the [README.md](README.md) for detailed documentation
- Review error logs in `logs/` directory
- Open an issue on GitHub
- Contact support@localfix.ai
