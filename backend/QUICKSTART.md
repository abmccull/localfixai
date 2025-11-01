# LocalFix.ai Backend - Quick Start Guide

Get the backend running in 5 minutes!

## Option 1: Docker Compose (Recommended)

The fastest way to get started with all services (PostgreSQL, Redis, and Backend).

### Prerequisites
- Docker Desktop installed
- Git

### Steps

1. **Navigate to backend directory**:
```bash
cd /Users/abmccull/Desktop/localfix.ai/backend
```

2. **Start all services**:
```bash
docker-compose up -d
```

3. **Check service health**:
```bash
docker-compose ps
```

4. **View logs**:
```bash
docker-compose logs -f backend
```

5. **Test the API**:
```bash
curl http://localhost:3000/api/v1/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-10-22T...",
  "version": "v1"
}
```

### Stop Services

```bash
docker-compose down
```

### Clean Up (Remove Data)

```bash
docker-compose down -v
```

## Option 2: Local Development

Run the backend directly on your machine.

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 6+

### Steps

1. **Install dependencies**:
```bash
npm install
```

2. **Set up environment variables**:
```bash
cp .env.example .env
```

Edit `.env` and update:
- Database credentials
- JWT secrets (use strong random strings)
- AWS credentials (if using S3)

3. **Start PostgreSQL and Redis** (if not already running):
```bash
# macOS with Homebrew
brew services start postgresql
brew services start redis

# Or using Docker
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=password postgres:14-alpine
docker run -d -p 6379:6379 redis:7-alpine
```

4. **Create database**:
```bash
createdb localfix_db
```

5. **Run migrations**:
```bash
export DATABASE_URL=postgresql://user:password@localhost:5432/localfix_db
npm run migrate
```

6. **Start development server**:
```bash
npm run dev
```

7. **Test the API**:
```bash
curl http://localhost:3000/api/v1/health
```

## Quick API Tests

### Register a User

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!@#",
    "role": "Owner"
  }'
```

### Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!@#"
  }'
```

Save the `token` from the response for authenticated requests.

### Get Current User

```bash
curl http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Running Tests

```bash
# All tests with coverage
npm test

# Unit tests only
npm run test:unit

# Watch mode
npm run test:watch
```

## Common Issues

### Port Already in Use

If port 3000 is taken:
1. Change `PORT` in `.env`
2. Or stop the service using port 3000

### Database Connection Error

1. Check PostgreSQL is running:
```bash
pg_isready
```

2. Verify credentials in `.env`

3. Test connection:
```bash
psql -U localfix_user -d localfix_db
```

### Redis Connection Error

1. Check Redis is running:
```bash
redis-cli ping
```

Should return `PONG`.

### Module Not Found

```bash
rm -rf node_modules package-lock.json
npm install
```

## Next Steps

- Read the full [README.md](README.md)
- Explore the [API Documentation](README.md#api-documentation)
- Review the [Database Schema](migrations/001_initial_schema.sql)
- Check out [Security Best Practices](README.md#security)

## Development Workflow

1. **Make changes** to TypeScript files in `src/`
2. **Server auto-restarts** (using nodemon)
3. **Write tests** in `tests/`
4. **Run tests**: `npm test`
5. **Lint code**: `npm run lint:fix`
6. **Format code**: `npm run format`

## Environment Variables Cheat Sheet

Minimum required variables:

```bash
# Server
PORT=3000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USER=localfix_user
DB_PASSWORD=your_password
DB_NAME=localfix_db

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT (generate strong random strings)
JWT_SECRET=your_strong_secret_min_32_chars
JWT_REFRESH_SECRET=your_strong_refresh_secret_min_32_chars
```

## Useful Commands

```bash
# Development
npm run dev              # Start with hot reload
npm run build            # Build TypeScript
npm start                # Start production build

# Testing
npm test                 # Run all tests
npm run test:watch       # Watch mode
npm run test:unit        # Unit tests only

# Code Quality
npm run lint             # Check linting
npm run lint:fix         # Fix linting issues
npm run format           # Format code
npm run format:check     # Check formatting

# Database
npm run migrate          # Run all migrations
npm run migrate:init     # Initial schema only
npm run migrate:seed     # Seed data only

# Docker
docker-compose up        # Start all services
docker-compose down      # Stop all services
docker-compose logs -f   # Follow logs
```

## Support

- **Documentation**: [README.md](README.md)
- **Issues**: Create a GitHub issue
- **Email**: support@localfix.ai

Happy coding!
