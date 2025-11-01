-- LocalFix.ai Database Migration
-- Migration: 006 - Update Lead Statuses to Service Provider Pipeline
-- Date: 2025-10-28
-- Purpose: Replace confusing marketplace statuses with straightforward 7-stage pipeline

-- First drop the existing CHECK constraint so we can update the data
ALTER TABLE lead DROP CONSTRAINT IF EXISTS lead_status_check;

-- Now update existing leads to map old statuses to new ones
-- Mapping strategy:
--   New -> New (unchanged)
--   HeldA -> Contacted (customer has been reached)
--   OfferB -> Quoted (estimate has been provided)
--   HeldB -> Quoted (also in estimation phase)
--   Confirmed -> Quoted (confirmed estimate, not yet scheduled)
--   Booked -> Scheduled (appointment is booked)
--   Completed -> Completed (unchanged)
--   Lost -> Lost (unchanged)

UPDATE lead SET status = 'New' WHERE status = 'New';
UPDATE lead SET status = 'Contacted' WHERE status = 'HeldA';
UPDATE lead SET status = 'Quoted' WHERE status IN ('OfferB', 'HeldB', 'Confirmed');
UPDATE lead SET status = 'Scheduled' WHERE status = 'Booked';
UPDATE lead SET status = 'Completed' WHERE status = 'Completed';
UPDATE lead SET status = 'Lost' WHERE status = 'Lost';

-- Add the new CHECK constraint with simplified service provider statuses
ALTER TABLE lead ADD CONSTRAINT lead_status_check
  CHECK (status IN ('New', 'Contacted', 'Quoted', 'Scheduled', 'InProgress', 'Completed', 'Lost'));

-- Update the column comment to reflect the new workflow
COMMENT ON COLUMN lead.status IS 'Service provider pipeline: New -> Contacted -> Quoted -> Scheduled -> InProgress -> Completed (or Lost at any stage)';
