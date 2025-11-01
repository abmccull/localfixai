-- LocalFix.ai Database Seed Data
-- Migration: 005 - Sample Leads
-- Date: 2025-10-28
-- Purpose: Create sample leads across all statuses for testing the provider dashboard

-- Get the first provider org ID (SLC Plumbing Pros)
DO $$
DECLARE
  provider_id UUID;
  territory_plumbing_downtown UUID;
  territory_plumbing_east UUID;
BEGIN
  -- Get provider ID
  SELECT id INTO provider_id FROM provider_org WHERE name = 'SLC Plumbing Pros' LIMIT 1;

  -- Get territory IDs
  SELECT id INTO territory_plumbing_downtown FROM territory
    WHERE category = 'plumbing' AND name = 'SLC Downtown' LIMIT 1;
  SELECT id INTO territory_plumbing_east FROM territory
    WHERE category = 'plumbing' AND name = 'SLC East' LIMIT 1;

  -- Insert sample leads with various statuses
  -- NEW LEADS (urgent attention needed)
  INSERT INTO lead (
    user_name, user_email, user_phone, category, zip,
    project_summary, selected_provider, status, territory_id,
    dispute_status, created_at, updated_at
  ) VALUES
  (
    'John Smith',
    'john.smith@email.com',
    '+18015551001',
    'plumbing',
    '84101',
    'Emergency: Water heater leaking in basement. Need immediate help!',
    provider_id,
    'New',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '2 hours',
    NOW() - INTERVAL '2 hours'
  ),
  (
    'Sarah Johnson',
    'sarah.j@email.com',
    '+18015551002',
    'plumbing',
    '84102',
    'Kitchen sink drain completely clogged. Water backing up.',
    provider_id,
    'New',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '5 hours',
    NOW() - INTERVAL '5 hours'
  ),
  (
    'Michael Chen',
    'mchen@email.com',
    '+18015551003',
    'plumbing',
    '84105',
    'Need estimate for bathroom remodel - new fixtures, pipes',
    provider_id,
    'New',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '1 day'
  ),

  -- HELDA LEADS (qualification in progress)
  (
    'Emily Davis',
    'emily.davis@email.com',
    '+18015551004',
    'plumbing',
    '84103',
    'Toilet running constantly. Also interested in fixing leaky faucet.',
    provider_id,
    'HeldA',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '1 day'
  ),
  (
    'Robert Martinez',
    'r.martinez@email.com',
    '+18015551005',
    'plumbing',
    '84106',
    'Low water pressure throughout house. Possibly need pipe inspection.',
    provider_id,
    'HeldA',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '2 days'
  ),

  -- CONFIRMED LEADS (ready to book)
  (
    'Lisa Anderson',
    'lisa.anderson@email.com',
    '+18015551006',
    'plumbing',
    '84101',
    'Replace garbage disposal and fix dishwasher connection leak',
    provider_id,
    'Confirmed',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '4 days',
    NOW() - INTERVAL '1 day'
  ),
  (
    'David Wilson',
    'dwilson@email.com',
    '+18015551007',
    'plumbing',
    '84108',
    'Install new water softener system. Already purchased unit.',
    provider_id,
    'Confirmed',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '2 days'
  ),

  -- BOOKED LEADS (appointments scheduled)
  (
    'Jennifer Taylor',
    'jtaylor@email.com',
    '+18015551008',
    'plumbing',
    '84102',
    'Scheduled appointment: Fix shower valve and check water pressure',
    provider_id,
    'Booked',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '7 days',
    NOW() - INTERVAL '1 day'
  ),
  (
    'James Brown',
    'james.brown@email.com',
    '+18015551009',
    'plumbing',
    '84105',
    'Scheduled: Replace water heater, remove old unit',
    provider_id,
    'Booked',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '8 days',
    NOW() - INTERVAL '3 days'
  ),
  (
    'Amanda White',
    'amanda.w@email.com',
    '+18015551010',
    'plumbing',
    '84103',
    'Scheduled: Install new kitchen faucet and check disposal',
    provider_id,
    'Booked',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '2 days'
  ),

  -- COMPLETED LEADS (work done)
  (
    'Christopher Lee',
    'clee@email.com',
    '+18015551011',
    'plumbing',
    '84106',
    'Completed: Fixed main water line leak in front yard',
    provider_id,
    'Completed',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '14 days',
    NOW() - INTERVAL '7 days'
  ),
  (
    'Michelle Garcia',
    'mgarcia@email.com',
    '+18015551012',
    'plumbing',
    '84101',
    'Completed: Unclogged main sewer line, camera inspection done',
    provider_id,
    'Completed',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '12 days',
    NOW() - INTERVAL '5 days'
  ),

  -- LOST LEADS (did not convert)
  (
    'Daniel Harris',
    'dharris@email.com',
    '+18015551013',
    'plumbing',
    '84102',
    'Customer went with another provider - price shopping',
    provider_id,
    'Lost',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '8 days'
  ),
  (
    'Karen Clark',
    'kclark@email.com',
    '+18015551014',
    'plumbing',
    '84108',
    'Could not reach customer after multiple attempts',
    provider_id,
    'Lost',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '15 days',
    NOW() - INTERVAL '12 days'
  );

END $$;

-- Add comment
COMMENT ON TABLE lead IS 'Consumer leads with realistic test data across all workflow stages';
