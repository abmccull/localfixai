import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'localfix',
});

async function seedTestData() {
  const client = await pool.connect();

  try {
    console.log('Starting database seed...');

    // Get the test user
    const userResult = await client.query(
      'SELECT id, provider_org_id FROM app_user WHERE email = $1',
      ['test@localfix.ai']
    );

    if (userResult.rows.length === 0) {
      console.error('Test user not found! Please ensure test@localfix.ai exists.');
      return;
    }

    const testUser = userResult.rows[0];
    let providerOrgId = testUser.provider_org_id;

    // Create provider org if it doesn't exist
    if (!providerOrgId) {
      providerOrgId = uuidv4();
      console.log('Creating provider organization...');

      await client.query(`
        INSERT INTO provider_org (
          id, name, categories, service_areas, licenses, insurance,
          google_data, availability, capacity, billing, notify_settings
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
        )
      `, [
        providerOrgId,
        'Test Plumbing & HVAC',
        ['plumbing', 'hvac'],
        ['94107', '94110', '94103'],
        JSON.stringify([
          { type: 'Contractor', number: 'C-123456', expiry: '2026-12-31' },
          { type: 'Plumbing', number: 'P-789012', expiry: '2026-06-30' }
        ]),
        JSON.stringify([
          { provider: 'State Farm', policyNumber: 'INS-123456', expiry: '2025-12-31' }
        ]),
        JSON.stringify({
          placeId: 'ChIJtest123',
          rating: 4.7,
          reviewCount: 127,
          lastSync: new Date().toISOString()
        }),
        JSON.stringify({
          integration: 'google_calendar',
          resourceId: 'test-calendar@group.calendar.google.com',
          timeZone: 'America/Los_Angeles'
        }),
        JSON.stringify({
          slotLengthMins: 60,
          maxDailyEstimates: 8,
          buffers: { travel: 30, setup: 15 }
        }),
        JSON.stringify({
          stripeCustomerId: 'cus_test123',
          plan: 'professional',
          leadFee: 45.00
        }),
        JSON.stringify({
          email: 'test@localfix.ai',
          sms: '+14155551234',
          webhookUrl: null
        })
      ]);

      // Update user with provider_org_id
      await client.query(
        'UPDATE app_user SET provider_org_id = $1 WHERE id = $2',
        [providerOrgId, testUser.id]
      );

      console.log(`Created provider org: ${providerOrgId}`);
    } else {
      console.log(`Using existing provider org: ${providerOrgId}`);
    }

    // Create territory
    const territoryId = uuidv4();
    console.log('Creating territory...');

    await client.query(`
      INSERT INTO territory (id, name, zips, category, max_providers, active_provider_ids)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT DO NOTHING
    `, [
      territoryId,
      'San Francisco - SOMA',
      ['94107', '94110', '94103'],
      'plumbing',
      3,
      [providerOrgId]
    ]);

    console.log('Creating leads...');

    // Sample customer data
    const customers = [
      { name: 'Sarah Johnson', email: 'sarah.j@email.com', phone: '+14155551001' },
      { name: 'Michael Chen', email: 'mchen@email.com', phone: '+14155551002' },
      { name: 'Emily Rodriguez', email: 'emily.r@email.com', phone: '+14155551003' },
      { name: 'David Kim', email: 'dkim@email.com', phone: '+14155551004' },
      { name: 'Jessica Martinez', email: 'jmartinez@email.com', phone: '+14155551005' },
      { name: 'Robert Taylor', email: 'rtaylor@email.com', phone: '+14155551006' },
      { name: 'Amanda White', email: 'awhite@email.com', phone: '+14155551007' },
      { name: 'Christopher Lee', email: 'clee@email.com', phone: '+14155551008' },
    ];

    const projectSummaries = [
      'Leaking pipe under kitchen sink',
      'Water heater not producing hot water',
      'Toilet running constantly',
      'Garbage disposal jammed',
      'Bathtub drain clogged',
      'Low water pressure throughout house',
      'Sump pump not working',
      'Shower head dripping',
    ];

    const statuses = ['HeldA', 'OfferB', 'Booked', 'Completed', 'Lost'];
    const leadIds: string[] = [];

    for (let i = 0; i < 15; i++) {
      const leadId = uuidv4();
      leadIds.push(leadId);

      const customer = customers[i % customers.length];
      const summary = projectSummaries[i % projectSummaries.length];
      const status = statuses[Math.floor(Math.random() * statuses.length)];

      const daysAgo = Math.floor(Math.random() * 30);
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - daysAgo);

      await client.query(`
        INSERT INTO lead (
          id, user_name, user_email, user_phone, category, zip,
          project_summary, selected_provider, consent_at, status,
          territory_id, created_at, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13
        )
      `, [
        leadId,
        customer.name,
        customer.email,
        customer.phone,
        'plumbing',
        ['94107', '94110', '94103'][i % 3],
        summary,
        providerOrgId,
        createdAt,
        status,
        territoryId,
        createdAt,
        createdAt
      ]);

      console.log(`Created lead ${i + 1}/15: ${status} - ${summary.substring(0, 30)}...`);

      // Create appointments for Booked and Completed leads
      if (status === 'Booked' || status === 'Completed') {
        const appointmentId = uuidv4();
        const appointmentStart = new Date(createdAt);
        appointmentStart.setDate(appointmentStart.getDate() + Math.floor(Math.random() * 7) + 1);
        appointmentStart.setHours(9 + Math.floor(Math.random() * 8), 0, 0, 0);

        const appointmentEnd = new Date(appointmentStart);
        appointmentEnd.setHours(appointmentEnd.getHours() + 1);

        await client.query(`
          INSERT INTO appointment (
            id, lead_id, provider_id, start_time, end_time,
            visit_type, address, status, source_selection,
            created_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
          )
        `, [
          appointmentId,
          leadId,
          providerOrgId,
          appointmentStart,
          appointmentEnd,
          'OnSite',
          `${100 + i} Main St, San Francisco, CA ${['94107', '94110', '94103'][i % 3]}`,
          status === 'Completed' ? 'Completed' : 'Confirmed',
          'primary',
          createdAt,
          createdAt
        ]);

        console.log(`  → Created appointment for ${appointmentStart.toLocaleDateString()}`);
      }
    }

    console.log('\n✅ Database seeded successfully!');
    console.log(`\nProvider Organization ID: ${providerOrgId}`);
    console.log(`Total Leads Created: 15`);
    console.log(`Total Appointments Created: ${leadIds.length}`);
    console.log('\nYou can now log in with:');
    console.log('Email: test@localfix.ai');
    console.log('Password: Test1234!');

  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run the seed function
seedTestData()
  .then(() => {
    console.log('\n🎉 Seed complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
