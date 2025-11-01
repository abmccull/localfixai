#!/bin/bash

# Event Ingestion API Test Script
# Tests the event ingestion endpoints with sample payloads

API_BASE_URL="${API_BASE_URL:-http://localhost:3000/api/v1}"
INGEST_ENDPOINT="$API_BASE_URL/ingest/events"

echo "======================================"
echo "Event Ingestion API Test Script"
echo "======================================"
echo "API Base URL: $API_BASE_URL"
echo "Ingest Endpoint: $INGEST_ENDPOINT"
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Lead Submitted Event
echo -e "${YELLOW}Test 1: Lead Submitted Event${NC}"
curl -X POST "$INGEST_ENDPOINT" \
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
      "project_summary": "Need emergency plumbing repair for leaking pipe in kitchen",
      "utm_source": "google",
      "utm_medium": "cpc",
      "utm_campaign": "plumbing-emergency-2025"
    }
  }' | jq '.'
echo ""
echo ""

# Test 2: Lead Qualified Event
echo -e "${YELLOW}Test 2: Lead Qualified Event${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440002",
    "event_type": "lead_qualified",
    "event_timestamp": "2025-01-15T10:31:00.000Z",
    "source_system": "worker",
    "data": {
      "lead_id": "650e8400-e29b-41d4-a716-446655440001",
      "is_qualified": true,
      "qualification_timestamp": "2025-01-15T10:31:00.000Z",
      "is_spam": false,
      "spam_score": 0.05,
      "geo_validated": true,
      "geo_validation_message": "Service available in ZIP code 94102",
      "service_validated": true,
      "service_validation_message": "Plumbing services available",
      "lead_score": 85,
      "lead_priority": "high"
    }
  }' | jq '.'
echo ""
echo ""

# Test 3: Contact Attempt Event
echo -e "${YELLOW}Test 3: Contact Attempt Event${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440003",
    "event_type": "contact_attempt",
    "event_timestamp": "2025-01-15T10:35:00.000Z",
    "source_system": "api",
    "data": {
      "lead_id": "650e8400-e29b-41d4-a716-446655440001",
      "provider_id": "750e8400-e29b-41d4-a716-446655440010",
      "contact_method": "phone",
      "contact_timestamp": "2025-01-15T10:35:00.000Z",
      "contact_status": "connected",
      "contact_duration_seconds": 180,
      "is_first_contact": true,
      "time_since_lead_submitted_minutes": 5
    }
  }' | jq '.'
echo ""
echo ""

# Test 4: Appointment Booked Event
echo -e "${YELLOW}Test 4: Appointment Booked Event${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440004",
    "event_type": "appointment_booked",
    "event_timestamp": "2025-01-15T10:40:00.000Z",
    "source_system": "api",
    "data": {
      "lead_id": "650e8400-e29b-41d4-a716-446655440001",
      "appointment_id": "850e8400-e29b-41d4-a716-446655440020",
      "provider_id": "750e8400-e29b-41d4-a716-446655440010",
      "start_time": "2025-01-16T09:00:00.000Z",
      "end_time": "2025-01-16T11:00:00.000Z",
      "visit_type": "OnSite",
      "booked_timestamp": "2025-01-15T10:40:00.000Z",
      "estimated_value": 250.00
    }
  }' | jq '.'
echo ""
echo ""

# Test 5: Job Won Event
echo -e "${YELLOW}Test 5: Job Won Event${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440005",
    "event_type": "job_won",
    "event_timestamp": "2025-01-16T11:30:00.000Z",
    "source_system": "api",
    "data": {
      "lead_id": "650e8400-e29b-41d4-a716-446655440001",
      "job_id": "950e8400-e29b-41d4-a716-446655440030",
      "appointment_id": "850e8400-e29b-41d4-a716-446655440020",
      "provider_id": "750e8400-e29b-41d4-a716-446655440010",
      "job_type": "emergency",
      "won_timestamp": "2025-01-16T11:30:00.000Z",
      "estimated_value": 250.00,
      "actual_value": 285.00,
      "deposit_amount": 100.00,
      "customer_rating": 5,
      "customer_feedback": "Excellent service!"
    }
  }' | jq '.'
echo ""
echo ""

# Test 6: Idempotency Test (resend same event)
echo -e "${YELLOW}Test 6: Idempotency Test (resending lead_submitted)${NC}"
curl -X POST "$INGEST_ENDPOINT" \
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
      "category": "plumbing",
      "zip": "94102"
    }
  }' | jq '.'
echo ""
echo ""

# Test 7: Validation Error - Missing event_type
echo -e "${YELLOW}Test 7: Validation Error - Missing event_type${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440006",
    "event_timestamp": "2025-01-15T10:30:00.000Z",
    "data": {}
  }' | jq '.'
echo ""
echo ""

# Test 8: Validation Error - Invalid event_type
echo -e "${YELLOW}Test 8: Validation Error - Invalid event_type${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440007",
    "event_type": "invalid_event",
    "event_timestamp": "2025-01-15T10:30:00.000Z",
    "data": {}
  }' | jq '.'
echo ""
echo ""

# Test 9: Validation Error - Missing required fields
echo -e "${YELLOW}Test 9: Validation Error - Missing required fields${NC}"
curl -X POST "$INGEST_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "event_id": "550e8400-e29b-41d4-a716-446655440008",
    "event_type": "lead_submitted",
    "event_timestamp": "2025-01-15T10:30:00.000Z",
    "data": {
      "user_name": "John Smith"
    }
  }' | jq '.'
echo ""
echo ""

# Test 10: Get Event by ID
echo -e "${YELLOW}Test 10: Get Event by ID${NC}"
EVENT_ID="550e8400-e29b-41d4-a716-446655440000"
curl -X GET "$INGEST_ENDPOINT/$EVENT_ID" \
  -H "Content-Type: application/json" | jq '.'
echo ""
echo ""

# Test 11: Health Check
echo -e "${YELLOW}Test 11: Health Check${NC}"
curl -X GET "$API_BASE_URL/ingest/health" \
  -H "Content-Type: application/json" | jq '.'
echo ""
echo ""

echo -e "${GREEN}======================================"
echo "All tests completed!"
echo -e "======================================${NC}"
