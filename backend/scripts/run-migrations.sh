#!/bin/bash
# Script to run database migrations for LocalFix.ai
# Usage: ./scripts/run-migrations.sh

set -e  # Exit on error

echo "========================================"
echo "LocalFix.ai Database Migration Runner"
echo "========================================"
echo ""

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo "Error: psql command not found. Please install PostgreSQL client."
    exit 1
fi

# Load database connection from .env if it exists
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Set default DATABASE_URL if not provided
if [ -z "$DATABASE_URL" ]; then
    echo "Warning: DATABASE_URL not set. Using default."
    DATABASE_URL="postgresql://postgres:postgres@localhost:5432/localfix"
fi

echo "Database: $DATABASE_URL"
echo ""

# Run migrations in order
MIGRATIONS_DIR="./migrations"

if [ ! -d "$MIGRATIONS_DIR" ]; then
    echo "Error: Migrations directory not found at $MIGRATIONS_DIR"
    exit 1
fi

echo "Running migrations..."
echo ""

# Run each migration file in order
for migration in $(ls $MIGRATIONS_DIR/*.sql | sort); do
    filename=$(basename "$migration")
    echo "Running migration: $filename"

    if psql "$DATABASE_URL" -f "$migration"; then
        echo "  ✓ Success: $filename"
    else
        echo "  ✗ Failed: $filename"
        exit 1
    fi
    echo ""
done

echo "========================================"
echo "All migrations completed successfully!"
echo "========================================"
