-- LocalFix.ai Database Migration
-- Migration: 004 - Fix Lead Statuses
-- Date: 2025-10-28
-- Purpose: Add missing 'New' and 'Confirmed' statuses to lead table

-- Drop the existing CHECK constraint
ALTER TABLE lead DROP CONSTRAINT IF EXISTS lead_status_check;

-- Add the updated CHECK constraint with all statuses
ALTER TABLE lead ADD CONSTRAINT lead_status_check
  CHECK (status IN ('New', 'HeldA', 'OfferB', 'HeldB', 'Confirmed', 'Booked', 'Completed', 'Lost'));

-- Add comment documenting the status workflow
COMMENT ON COLUMN lead.status IS 'Lead status workflow: New -> HeldA -> OfferB -> HeldB -> Confirmed -> Booked -> Completed (or Lost at any stage)';
