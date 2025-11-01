import { db } from './connection';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

/**
 * Seed script to populate database with sample data for testing
 */
async function seed() {
  try {
    logger.info('Starting database seed...');

    // Create sample territories
    const territories = [
      {
        id: uuidv4(),
        name: 'Salt Lake City - Plumbing',
        zips: ['84101', '84102', '84103', '84104', '84105'],
        category: 'plumbing',
        maxProviders: 3,
      },
      {
        id: uuidv4(),
        name: 'Salt Lake City - Electrical',
        zips: ['84101', '84102', '84103', '84104', '84105'],
        category: 'electrical',
        maxProviders: 3,
      },
      {
        id: uuidv4(),
        name: 'Salt Lake City - HVAC',
        zips: ['84101', '84102', '84103', '84104', '84105'],
        category: 'hvac',
        maxProviders: 3,
      },
      {
        id: uuidv4(),
        name: 'Salt Lake City - Roofing',
        zips: ['84101', '84102', '84103', '84104', '84105'],
        category: 'roofing',
        maxProviders: 3,
      },
      {
        id: uuidv4(),
        name: 'Salt Lake City - Flooring',
        zips: ['84101', '84102', '84103', '84104', '84105'],
        category: 'flooring',
        maxProviders: 3,
      },
    ];

    for (const territory of territories) {
      await db.query(
        `INSERT INTO territory (id, name, zips, category, max_providers)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [territory.id, territory.name, territory.zips, territory.category, territory.maxProviders]
      );
    }

    logger.info(`Created ${territories.length} territories`);

    // Create sample providers
    const providers = [
      {
        id: uuidv4(),
        name: 'Best Plumbing Co',
        categories: ['plumbing'],
        serviceAreas: ['84101', '84102', '84103', '84104', '84105'],
        licenses: [
          {
            type: 'Master Plumber',
            number: 'MPL-12345',
            expiry: new Date('2026-12-31'),
            state: 'UT',
          },
        ],
        insurance: [
          {
            provider: 'State Farm',
            policyNumber: 'GL-987654',
            expiry: new Date('2026-06-30'),
            coverageAmount: 1000000,
          },
          {
            provider: 'Liberty Mutual',
            policyNumber: 'WC-456789',
            expiry: new Date('2026-06-30'),
            coverageAmount: 500000,
          },
        ],
        googleData: {
          placeId: 'ChIJtest123',
          rating: 4.8,
          reviewCount: 125,
          snippet: 'Professional plumbing services with 20+ years experience',
          lastSync: new Date(),
        },
        availability: {
          integration: 'google_calendar',
          resourceId: 'plumber@localfix.ai',
          timeZone: 'America/Denver',
        },
        capacity: {
          slotLengthMins: [30, 60],
          maxDailyEstimates: 8,
          buffers: {
            beforeMins: 15,
            afterMins: 15,
          },
        },
        billing: {
          plan: 'pay_per_lead',
          leadFee: 35,
          emergencyUplift: 15,
        },
        notifySettings: {
          email: 'dispatch@bestplumbing.com',
          sms: '+18015551234',
          webhookUrl: 'https://bestplumbing.com/webhook',
        },
        territoryId: territories[0].id,
      },
      {
        id: uuidv4(),
        name: 'Quick Spark Electrical',
        categories: ['electrical'],
        serviceAreas: ['84101', '84102', '84103', '84104', '84105'],
        licenses: [
          {
            type: 'Master Electrician',
            number: 'ME-67890',
            expiry: new Date('2026-12-31'),
            state: 'UT',
          },
        ],
        insurance: [
          {
            provider: 'Allstate',
            policyNumber: 'GL-123456',
            expiry: new Date('2026-06-30'),
            coverageAmount: 2000000,
          },
        ],
        googleData: {
          placeId: 'ChIJtest456',
          rating: 4.6,
          reviewCount: 89,
          snippet: 'Licensed electrician for residential and commercial',
          lastSync: new Date(),
        },
        availability: {
          integration: 'google_calendar',
          resourceId: 'electrician@localfix.ai',
          timeZone: 'America/Denver',
        },
        capacity: {
          slotLengthMins: [60, 90],
          maxDailyEstimates: 6,
          buffers: {
            beforeMins: 20,
            afterMins: 20,
          },
        },
        billing: {
          plan: 'pay_per_lead',
          leadFee: 40,
        },
        notifySettings: {
          email: 'info@quickspark.com',
        },
        territoryId: territories[1].id,
      },
      {
        id: uuidv4(),
        name: 'Comfort HVAC Solutions',
        categories: ['hvac'],
        serviceAreas: ['84101', '84102', '84103', '84104', '84105'],
        licenses: [
          {
            type: 'HVAC Contractor',
            number: 'HVAC-11111',
            expiry: new Date('2026-12-31'),
            state: 'UT',
          },
        ],
        insurance: [
          {
            provider: 'Progressive',
            policyNumber: 'GL-555555',
            expiry: new Date('2026-06-30'),
            coverageAmount: 1500000,
          },
        ],
        googleData: {
          placeId: 'ChIJtest789',
          rating: 4.9,
          reviewCount: 203,
          snippet: 'Heating and cooling experts since 1995',
          lastSync: new Date(),
        },
        availability: {
          integration: 'google_calendar',
          resourceId: 'hvac@localfix.ai',
          timeZone: 'America/Denver',
        },
        capacity: {
          slotLengthMins: [60, 120],
          maxDailyEstimates: 5,
          buffers: {
            beforeMins: 30,
            afterMins: 30,
          },
        },
        billing: {
          plan: 'pay_per_lead',
          leadFee: 45,
          emergencyUplift: 20,
        },
        notifySettings: {
          email: 'service@comforthvac.com',
          sms: '+18015559999',
        },
        territoryId: territories[2].id,
      },
    ];

    for (const provider of providers) {
      await db.query(
        `INSERT INTO provider_org (
          id, name, categories, service_areas, licenses, insurance,
          google_data, availability, capacity, billing, notify_settings
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT DO NOTHING`,
        [
          provider.id,
          provider.name,
          provider.categories,
          provider.serviceAreas,
          JSON.stringify(provider.licenses),
          JSON.stringify(provider.insurance),
          JSON.stringify(provider.googleData),
          JSON.stringify(provider.availability),
          JSON.stringify(provider.capacity),
          JSON.stringify(provider.billing),
          JSON.stringify(provider.notifySettings),
        ]
      );

      // Update territory with active provider
      await db.query(
        `UPDATE territory
         SET active_provider_ids = array_append(active_provider_ids, $1)
         WHERE id = $2 AND NOT ($1 = ANY(active_provider_ids))`,
        [provider.id, provider.territoryId]
      );
    }

    logger.info(`Created ${providers.length} providers`);

    logger.info('Database seed completed successfully!');

    // Print summary
    console.log('\n=== Seed Summary ===');
    console.log(`Territories created: ${territories.length}`);
    console.log(`Providers created: ${providers.length}`);
    console.log('\nSample Provider IDs:');
    providers.forEach((p) => {
      console.log(`  ${p.name}: ${p.id}`);
    });
    console.log('\nYou can now test the MCP tools with these providers!');
    console.log('===\n');

    process.exit(0);
  } catch (error) {
    logger.error('Error seeding database', error);
    process.exit(1);
  }
}

// Run seed if called directly
if (require.main === module) {
  seed();
}

export default seed;
