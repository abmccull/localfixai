import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'localfix_dev',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
});

async function runStatusMigrations() {
  const client = await pool.connect();

  try {
    console.log('Running status update migrations...\n');

    // Run migration 006 - Update statuses
    console.log('Running migration: 006_update_lead_statuses.sql');
    const migration006Path = path.join(__dirname, '../migrations/006_update_lead_statuses.sql');
    const sql006 = fs.readFileSync(migration006Path, 'utf8');

    try {
      await client.query(sql006);
      console.log('✓ 006_update_lead_statuses.sql completed successfully\n');
    } catch (error) {
      if (error instanceof Error) {
        console.error('✗ Error in 006_update_lead_statuses.sql:', error.message);
        throw error;
      }
    }

    // Run migration 007 - Reseed with new statuses
    console.log('Running migration: 007_reseed_leads.sql');
    const migration007Path = path.join(__dirname, '../migrations/007_reseed_leads.sql');
    const sql007 = fs.readFileSync(migration007Path, 'utf8');

    try {
      await client.query(sql007);
      console.log('✓ 007_reseed_leads.sql completed successfully\n');
    } catch (error) {
      if (error instanceof Error) {
        console.error('✗ Error in 007_reseed_leads.sql:', error.message);
        throw error;
      }
    }

    console.log('✓ Status update completed successfully!');
    console.log('\nNew lead statuses: New, Contacted, Quoted, Scheduled, InProgress, Completed, Lost');
  } catch (error) {
    console.error('\n✗ Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runStatusMigrations();
