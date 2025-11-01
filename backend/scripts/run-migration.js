const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localfix_user:localfix_password@localhost:5432/localfix_db'
});

async function runMigration(filename) {
  const filePath = path.join(__dirname, '..', 'migrations', filename);
  const sql = fs.readFileSync(filePath, 'utf8');

  console.log(`\nRunning migration: ${filename}`);
  console.log('='.repeat(60));

  try {
    await pool.query(sql);
    console.log(`✅ Success: ${filename} completed`);
    return true;
  } catch (error) {
    console.error(`❌ Error in ${filename}:`, error.message);
    return false;
  }
}

async function main() {
  const migrations = process.argv.slice(2);

  if (migrations.length === 0) {
    console.log('Usage: node run-migration.js <migration1.sql> [migration2.sql] ...');
    process.exit(1);
  }

  let allSucceeded = true;

  for (const migration of migrations) {
    const success = await runMigration(migration);
    if (!success) {
      allSucceeded = false;
    }
  }

  await pool.end();

  if (allSucceeded) {
    console.log('\n✅ All migrations completed successfully\n');
    process.exit(0);
  } else {
    console.log('\n❌ Some migrations failed\n');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
