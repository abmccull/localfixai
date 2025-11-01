-- LocalFix.ai Database Seed Data
-- Migration: 007 - Reseed Sample Leads with New Statuses
-- Date: 2025-10-28
-- Purpose: Create realistic sample leads across all 7 pipeline stages for testing

-- Delete existing sample leads (keeping real production data safe)
DELETE FROM lead WHERE user_email LIKE '%@email.com';

-- Get the first provider org ID and territories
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

  -- Insert sample leads with new statuses distributed realistically

  -- NEW LEADS (2-3 fresh leads needing immediate attention)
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
    NOW() - INTERVAL '3 hours',
    NOW() - INTERVAL '3 hours'
  ),
  (
    'Sarah Johnson',
    'sarah.j@email.com',
    '+18015551002',
    'plumbing',
    '84102',
    'Kitchen sink drain completely clogged. Water backing up into both sinks.',
    provider_id,
    'New',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '8 hours',
    NOW() - INTERVAL '8 hours'
  ),
  (
    'Michael Chen',
    'mchen@email.com',
    '+18015551003',
    'plumbing',
    '84105',
    'Need estimate for bathroom remodel - new fixtures, shower, and updating pipes',
    provider_id,
    'New',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '18 hours',
    NOW() - INTERVAL '18 hours'
  ),

  -- CONTACTED LEADS (3-4 leads we have reached out to)
  (
    'Emily Davis',
    'emily.davis@email.com',
    '+18015551004',
    'plumbing',
    '84103',
    'Toilet running constantly. Also interested in fixing leaky bathroom faucet.',
    provider_id,
    'Contacted',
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
    'Low water pressure throughout entire house. Possibly need pipe inspection.',
    provider_id,
    'Contacted',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '2 days'
  ),
  (
    'Patricia Wilson',
    'pwilson@email.com',
    '+18015551015',
    'plumbing',
    '84101',
    'Garbage disposal not working and dishwasher drain is slow',
    provider_id,
    'Contacted',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '1 day'
  ),
  (
    'Thomas Anderson',
    'tanderson@email.com',
    '+18015551016',
    'plumbing',
    '84108',
    'Need someone to install new tankless water heater. Already purchased.',
    provider_id,
    'Contacted',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '12 hours'
  ),

  -- QUOTED LEADS (2-3 leads with estimates provided, awaiting decision)
  (
    'Lisa Anderson',
    'lisa.anderson@email.com',
    '+18015551006',
    'plumbing',
    '84101',
    'Replace garbage disposal and fix dishwasher connection leak - Quote sent: $485',
    provider_id,
    'Quoted',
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
    'Install new water softener system. Quote provided: $1,250 including parts',
    provider_id,
    'Quoted',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '2 days'
  ),
  (
    'Margaret Taylor',
    'mtaylor@email.com',
    '+18015551017',
    'plumbing',
    '84103',
    'Shower valve replacement and pressure balancing. Quote: $680',
    provider_id,
    'Quoted',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '3 days',
    NOW() - INTERVAL '1 day'
  ),

  -- SCHEDULED LEADS (3-4 appointments booked on calendar)
  (
    'Jennifer Taylor',
    'jtaylor@email.com',
    '+18015551008',
    'plumbing',
    '84102',
    'Scheduled for Tomorrow 2pm: Fix shower valve and check water pressure',
    provider_id,
    'Scheduled',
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
    'Scheduled for Friday 10am: Replace 40-gal water heater, remove old unit',
    provider_id,
    'Scheduled',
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
    'Scheduled for Thursday 1pm: Install new kitchen faucet and check disposal',
    provider_id,
    'Scheduled',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '6 days',
    NOW() - INTERVAL '2 days'
  ),
  (
    'Richard Moore',
    'rmoore@email.com',
    '+18015551018',
    'plumbing',
    '84106',
    'Scheduled for Wed 9am: Main sewer line camera inspection and cleaning',
    provider_id,
    'Scheduled',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '5 days',
    NOW() - INTERVAL '1 day'
  ),

  -- IN PROGRESS LEADS (2-3 jobs currently being worked on)
  (
    'Susan Miller',
    'smiller@email.com',
    '+18015551019',
    'plumbing',
    '84102',
    'IN PROGRESS: Replacing main water line from street to house',
    provider_id,
    'InProgress',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '3 hours'
  ),
  (
    'Charles Davis',
    'cdavis@email.com',
    '+18015551020',
    'plumbing',
    '84108',
    'IN PROGRESS: Full bathroom rough-in plumbing for remodel',
    provider_id,
    'InProgress',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '12 days',
    NOW() - INTERVAL '5 hours'
  ),
  (
    'Nancy Garcia',
    'ngarcia@email.com',
    '+18015551021',
    'plumbing',
    '84101',
    'IN PROGRESS: Emergency repair - burst pipe in wall behind toilet',
    provider_id,
    'InProgress',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '1 day',
    NOW() - INTERVAL '2 hours'
  ),

  -- COMPLETED LEADS (3-4 successfully finished jobs)
  (
    'Christopher Lee',
    'clee@email.com',
    '+18015551011',
    'plumbing',
    '84106',
    'COMPLETED: Fixed main water line leak in front yard. Customer very satisfied.',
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
    'COMPLETED: Unclogged main sewer line, camera inspection completed',
    provider_id,
    'Completed',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '12 days',
    NOW() - INTERVAL '5 days'
  ),
  (
    'Kevin Martinez',
    'kmartinez@email.com',
    '+18015551022',
    'plumbing',
    '84103',
    'COMPLETED: Installed new tankless water heater, removed old tank',
    provider_id,
    'Completed',
    territory_plumbing_downtown,
    'None',
    NOW() - INTERVAL '9 days',
    NOW() - INTERVAL '4 days'
  ),
  (
    'Barbara Thomas',
    'bthomas@email.com',
    '+18015551023',
    'plumbing',
    '84105',
    'COMPLETED: Repiped entire second floor bathroom, all fixtures working',
    provider_id,
    'Completed',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '15 days',
    NOW() - INTERVAL '8 days'
  ),

  -- LOST LEADS (2-3 leads that did not convert)
  (
    'Daniel Harris',
    'dharris@email.com',
    '+18015551013',
    'plumbing',
    '84102',
    'LOST: Customer went with another provider - price shopping multiple quotes',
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
    'LOST: Could not reach customer after multiple phone and email attempts',
    provider_id,
    'Lost',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '15 days',
    NOW() - INTERVAL '12 days'
  ),
  (
    'Joseph Rodriguez',
    'jrodriguez@email.com',
    '+18015551024',
    'plumbing',
    '84106',
    'LOST: Customer decided to postpone project indefinitely due to budget',
    provider_id,
    'Lost',
    territory_plumbing_east,
    'None',
    NOW() - INTERVAL '11 days',
    NOW() - INTERVAL '9 days'
  );

END $$;

-- Add comment
COMMENT ON TABLE lead IS 'Consumer leads with realistic test data across all 7 service provider pipeline stages';
