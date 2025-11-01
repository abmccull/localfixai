# Event Ingestion System - Setup Instructions

## Quick Start

Follow these steps to set up and test the event ingestion system:

### 1. Database Setup

Create the required database tables by running the migration:

```bash
# Connect to your PostgreSQL database
psql -U your_username -d your_database_name

# Or if using environment variables
psql -U $DB_USER -d $DB_NAME

# Run the migration
\i migrations/create_events_tables.sql

# Verify tables were created
\dt

# Expected tables:
# - events_log
# - leads
# - contact_attempts
# - appointments
# - jobs
```

### 2. Environment Variables

Ensure your `.env` file has the following database configuration:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=your_username
DB_PASSWORD=your_password
DB_NAME=your_database_name
DB_MAX_CONNECTIONS=20

# API Configuration
PORT=3000
NODE_ENV=development
API_VERSION=v1

# CORS Configuration
CORS_ORIGIN=http://localhost:3001
CORS_CREDENTIALS=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 3. Install Dependencies

If not already installed:

```bash
npm install
```

The event ingestion system uses:
- `joi` - Schema validation (already in dependencies)
- `pg` - PostgreSQL client (already in dependencies)
- Express middleware (already configured)

### 4. Start the Server

```bash
# Development mode
npm run dev

# Or production mode
npm start
```

Expected output:
```
[INFO] Database connection successful
[INFO] Middleware configured
[INFO] Routes configured
[INFO] Error handling configured
[INFO] Server started { port: 3000, environment: 'development' }
[INFO] API available at http://localhost:3000/api/v1
```

### 5. Verify Installation

Check that the event routes are registered:

```bash
curl http://localhost:3000/api/v1 | jq '.'
```

Expected output should include:
```json
{
  "endpoints": {
    ...
    "ingest": "/ingest"
  }
}
```

Check health endpoint:

```bash
curl http://localhost:3000/api/v1/ingest/health | jq '.'
```

Expected output:
```json
{
  "success": true,
  "status": "healthy",
  "message": "Event ingestion system operational",
  "data": {
    "unprocessed_events_exist": false
  }
}
```

### 6. Run Tests

Execute the test script to verify all functionality:

```bash
# Make script executable (first time only)
chmod +x test-events.sh

# Run all tests
./test-events.sh
```

The test script will:
1. Test lead_submitted event
2. Test lead_qualified event
3. Test contact_attempt event
4. Test appointment_booked event
5. Test job_won event
6. Test idempotency (duplicate event)
7. Test validation errors (missing event_type)
8. Test validation errors (invalid event_type)
9. Test validation errors (missing required fields)
10. Test event retrieval by ID
11. Test health check

### 7. Manual Testing

Test individual event types:

#### Lead Submitted Event

```bash
curl -X POST http://localhost:3000/api/v1/ingest/events \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440000",
    "event_type": "lead_submitted",
    "event_timestamp": "2025-01-15T10:30:00.000Z",
    "source_system": "api",
    "data": {
      "lead_id": "650e8400-e29b-41d4-a716-446655440001",
      "user_name": "John Smith",
      "user_email": "john.smith@example.com",
      "user_phone": "+15551234567",
      "category": "plumbing",
      "zip": "94102",
      "project_summary": "Need plumbing repair"
    }
  }' | jq '.'
```

Expected response:
```json
{
  "success": true,
  "message": "Event ingested successfully",
  "data": {
    "event_id": "550e8400-e29b-41d4-a716-446655440000",
    "is_duplicate": false,
    "stored_at": "2025-01-15T10:30:01.234Z"
  }
}
```

#### Process Events

```bash
curl -X POST http://localhost:3000/api/v1/ingest/events/process | jq '.'
```

Expected response:
```json
{
  "success": true,
  "message": "Event processing completed",
  "data": {
    "total": 1,
    "success": 1,
    "failed": 0,
    "results": [...]
  }
}
```

### 8. Verify Database

Check that data was written correctly:

```sql
-- Check events_log
SELECT event_id, event_type, processed, created_at
FROM events_log
ORDER BY created_at DESC
LIMIT 10;

-- Check leads table
SELECT lead_id, user_name, category, zip, status
FROM leads
ORDER BY created_at DESC
LIMIT 10;

-- Check unprocessed events
SELECT COUNT(*) as unprocessed_count
FROM events_log
WHERE processed = FALSE;
```

## Troubleshooting

### Issue: Database connection failed

**Solution:**
1. Verify PostgreSQL is running: `pg_isready`
2. Check database credentials in `.env`
3. Verify database exists: `psql -l`
4. Check network connectivity

### Issue: Tables don't exist

**Solution:**
1. Run the migration: `\i migrations/create_events_tables.sql`
2. Verify tables: `\dt`
3. Check migration logs for errors

### Issue: Validation errors

**Solution:**
1. Check event payload against schema in `EVENT_INGESTION_README.md`
2. Ensure all required fields are present
3. Verify data types and formats
4. Check validation error details in response

### Issue: Events not processing

**Solution:**
1. Check for errors in server logs
2. Verify database has the required tables
3. Manually trigger processing: `POST /api/v1/ingest/events/process`
4. Check events_log table for unprocessed events

### Issue: Port already in use

**Solution:**
1. Kill process on port 3000: `lsof -ti:3000 | xargs kill -9`
2. Or change PORT in `.env` file

## API Testing with Postman/Insomnia

### Import Collection

Create a new collection with these requests:

1. **Ingest Event**
   - Method: POST
   - URL: `http://localhost:3000/api/v1/ingest/events`
   - Headers: `Content-Type: application/json`
   - Body: Use samples from `test-events.json`

2. **Process Events**
   - Method: POST
   - URL: `http://localhost:3000/api/v1/ingest/events/process`

3. **Get Event**
   - Method: GET
   - URL: `http://localhost:3000/api/v1/ingest/events/:event_id`

4. **Health Check**
   - Method: GET
   - URL: `http://localhost:3000/api/v1/ingest/health`

## Production Deployment Checklist

Before deploying to production:

- [ ] Run database migrations in production
- [ ] Set NODE_ENV=production
- [ ] Configure production database credentials
- [ ] Set up database backups
- [ ] Configure monitoring and alerting
- [ ] Set up log aggregation
- [ ] Add API authentication
- [ ] Configure rate limiting
- [ ] Set up SSL/TLS certificates
- [ ] Configure CORS for production domains
- [ ] Set up event processing worker (cron/scheduler)
- [ ] Configure auto-scaling policies
- [ ] Set up health check monitoring
- [ ] Document incident response procedures
- [ ] Set up database indexes (already included in migration)
- [ ] Configure connection pool size based on load

## Monitoring

### Key Metrics to Monitor

1. **Ingestion Rate**: Events per second
2. **Processing Lag**: Time between ingestion and processing
3. **Error Rate**: Failed validations and processing errors
4. **Idempotency Rate**: Percentage of duplicate events
5. **Database Performance**: Query times and connection pool usage
6. **API Response Times**: P50, P95, P99 latencies

### Log Queries

```bash
# Watch logs in real-time
tail -f logs/combined.log | grep -i event

# Count events by type
grep "Event ingested" logs/combined.log | grep -oP 'event_type":"\\K[^"]+' | sort | uniq -c

# Check for errors
grep -i error logs/error.log
```

## Next Steps

After successful setup:

1. **Set up automated event processing**: Create a cron job or worker to call the process endpoint
2. **Build analytics queries**: Use processed data for reporting
3. **Add monitoring**: Set up Prometheus/CloudWatch metrics
4. **Configure alerts**: Alert on processing delays or errors
5. **Document for team**: Share API documentation with stakeholders

## Support

For questions or issues:
1. Check `EVENT_INGESTION_README.md` for API documentation
2. Review `IMPLEMENTATION_SUMMARY.md` for technical details
3. Check server logs for error details
4. Verify database schema matches migration file

## Summary

You should now have:
- ✅ Database tables created
- ✅ Server running
- ✅ API endpoints responding
- ✅ Events being validated and stored
- ✅ Processing working correctly

The event ingestion system is ready to accept analytics events!
