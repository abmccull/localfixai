#!/bin/bash

# LocalFix.ai Backend Setup Verification Script
# Run this to verify your installation is complete and working

set -e

echo "======================================"
echo "LocalFix.ai Backend Setup Verification"
echo "======================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Node.js
echo -n "Checking Node.js version... "
NODE_VERSION=$(node -v 2>/dev/null || echo "not found")
if [[ $NODE_VERSION == v18* ]] || [[ $NODE_VERSION == v19* ]] || [[ $NODE_VERSION == v20* ]]; then
    echo -e "${GREEN}✓ $NODE_VERSION${NC}"
else
    echo -e "${RED}✗ Node.js 18+ required (found: $NODE_VERSION)${NC}"
    exit 1
fi

# Check npm
echo -n "Checking npm... "
NPM_VERSION=$(npm -v 2>/dev/null || echo "not found")
if [ "$NPM_VERSION" != "not found" ]; then
    echo -e "${GREEN}✓ v$NPM_VERSION${NC}"
else
    echo -e "${RED}✗ npm not found${NC}"
    exit 1
fi

# Check dependencies
echo -n "Checking node_modules... "
if [ -d "node_modules" ]; then
    echo -e "${GREEN}✓ Installed${NC}"
else
    echo -e "${YELLOW}⚠ Run 'npm install' first${NC}"
    exit 1
fi

# Check TypeScript compilation
echo -n "Checking TypeScript build... "
if npm run build > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Compiles successfully${NC}"
else
    echo -e "${RED}✗ Build failed${NC}"
    exit 1
fi

# Check tests
echo -n "Running tests... "
if npm test -- --silent --passWithNoTests > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Tests passing${NC}"
else
    echo -e "${YELLOW}⚠ Some tests failed (check with 'npm test')${NC}"
fi

# Check for .env file
echo -n "Checking .env file... "
if [ -f ".env" ]; then
    echo -e "${GREEN}✓ Found${NC}"
else
    echo -e "${YELLOW}⚠ Not found - copy .env.example to .env${NC}"
fi

# Check PostgreSQL connectivity (if DATABASE_URL is set)
if [ -f ".env" ]; then
    source .env
    if [ -n "$DATABASE_URL" ]; then
        echo -n "Checking PostgreSQL connection... "
        if psql "$DATABASE_URL" -c "SELECT 1" > /dev/null 2>&1; then
            echo -e "${GREEN}✓ Connected${NC}"
        else
            echo -e "${YELLOW}⚠ Cannot connect to database${NC}"
        fi
    fi

    # Check Redis connectivity
    if [ -n "$REDIS_HOST" ]; then
        echo -n "Checking Redis connection... "
        if redis-cli -h "$REDIS_HOST" -p "${REDIS_PORT:-6379}" ping > /dev/null 2>&1; then
            echo -e "${GREEN}✓ Connected${NC}"
        else
            echo -e "${YELLOW}⚠ Cannot connect to Redis${NC}"
        fi
    fi
fi

# Check required files
echo ""
echo "Checking required files..."
FILES=(
    "src/server.ts"
    "src/app.ts"
    "src/config/database.ts"
    "src/config/redis.ts"
    "src/config/s3.ts"
    "migrations/001_initial_schema.sql"
    "migrations/002_seed_data.sql"
    "package.json"
    "tsconfig.json"
    "README.md"
)

for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo -e "  ${GREEN}✓${NC} $file"
    else
        echo -e "  ${RED}✗${NC} $file (missing)"
    fi
done

echo ""
echo "======================================"
echo -e "${GREEN}Setup verification complete!${NC}"
echo "======================================"
echo ""
echo "Next steps:"
echo "1. Copy .env.example to .env and configure"
echo "2. Start PostgreSQL and Redis"
echo "3. Run migrations: npm run migrate"
echo "4. Start server: npm run dev"
echo ""
echo "Documentation:"
echo "  - README.md (full documentation)"
echo "  - QUICKSTART.md (quick start guide)"
echo "  - PROJECT_SUMMARY.md (project overview)"
echo ""
