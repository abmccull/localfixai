# LocalFix.ai Backend API

Production-ready backend infrastructure for LocalFix.ai - an AI-powered platform that connects consumers with pre-vetted local service professionals.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [Security](#security)
- [Deployment](#deployment)
- [Contributing](#contributing)

## Features

- **OAuth 2.1 with PKCE**: Secure authentication flow with Proof Key for Code Exchange
- **JWT Authentication**: Token-based authentication with refresh token support
- **Role-Based Access Control**: Granular permissions (Owner, Admin, Dispatcher, Tech)
- **PostgreSQL Database**: Comprehensive schema with JSONB support for flexible data
- **Redis Caching**: High-performance caching for provider eligibility and time slots
- **AWS S3 Integration**: Secure document storage for licenses and insurance
- **Rate Limiting**: API protection against abuse
- **Request Logging**: Comprehensive logging with Winston
- **Error Handling**: Centralized error handling with custom error classes
- **Input Validation**: Schema-based validation with Joi
- **Security Middleware**: Helmet, CORS, and security best practices
- **TypeScript**: Full type safety and improved developer experience

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Language**: TypeScript
- **Database**: PostgreSQL 14+
- **Cache**: Redis 6+
- **Storage**: AWS S3
- **Authentication**: JWT + OAuth 2.1 (PKCE)
- **Testing**: Jest + Supertest
- **Logging**: Winston
- **Validation**: Joi
- **Code Quality**: ESLint + Prettier

## Project Structure

```
backend/
├── src/
│   ├── config/           # Configuration files (database, redis, s3)
│   │   ├── database.ts
│   │   ├── redis.ts
│   │   └── s3.ts
│   ├── controllers/      # Route controllers
│   │   └── authController.ts
│   ├── middleware/       # Express middleware
│   │   ├── auth.ts
│   │   ├── errorHandler.ts
│   │   ├── requestLogger.ts
│   │   └── validation.ts
│   ├── models/           # Database models (future)
│   ├── routes/           # API routes
│   │   ├── authRoutes.ts
│   │   └── index.ts
│   ├── services/         # Business logic
│   │   └── authService.ts
│   ├── types/            # TypeScript type definitions
│   │   ├── index.ts
│   │   └── express.d.ts
│   ├── utils/            # Utility functions
│   │   ├── crypto.ts
│   │   ├── errors.ts
│   │   ├── logger.ts
│   │   └── validators.ts
│   ├── app.ts            # Express application
│   └── server.ts         # Server entry point
├── tests/
│   ├── unit/             # Unit tests
│   └── integration/      # Integration tests
├── migrations/           # Database migrations
│   ├── 001_initial_schema.sql
│   └── 002_seed_data.sql
├── logs/                 # Application logs
├── .env.example          # Environment variables template
├── tsconfig.json         # TypeScript configuration
├── jest.config.js        # Jest configuration
└── package.json          # Dependencies and scripts
```

## Prerequisites

- Node.js 18.x or higher
- PostgreSQL 14.x or higher
- Redis 6.x or higher
- AWS Account (for S3 storage)
- npm or yarn

## Installation

1. **Clone the repository**:
```bash
cd /Users/abmccull/Desktop/localfix.ai/backend
```

2. **Install dependencies**:
```bash
npm install
```

3. **Copy environment variables**:
```bash
cp .env.example .env
```

4. **Edit `.env` file** with your configuration:
```bash
# Update database credentials
DATABASE_URL=postgresql://user:password@localhost:5432/localfix_db
DB_HOST=localhost
DB_PORT=5432
DB_USER=localfix_user
DB_PASSWORD=your_secure_password
DB_NAME=localfix_db

# Update JWT secrets (use strong random strings)
JWT_SECRET=your_jwt_secret_key_min_32_chars_long
JWT_REFRESH_SECRET=your_refresh_secret_key_min_32_chars_long

# Update AWS credentials
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET_NAME=localfix-documents

# Update OAuth credentials
OAUTH_CLIENT_ID=your_oauth_client_id
OAUTH_CLIENT_SECRET=your_oauth_client_secret
```

## Configuration

### Environment Variables

The application uses the following environment variable categories:

- **Server**: `NODE_ENV`, `PORT`, `API_VERSION`
- **Database**: `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- **Redis**: `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- **AWS S3**: `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`
- **Authentication**: `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`
- **OAuth**: `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `OAUTH_REDIRECT_URI`
- **Security**: `CORS_ORIGIN`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX_REQUESTS`

See `.env.example` for complete list and descriptions.

## Database Setup

### 1. Create PostgreSQL Database

```bash
# Create database
createdb localfix_db

# Or using psql
psql -U postgres
CREATE DATABASE localfix_db;
CREATE USER localfix_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE localfix_db TO localfix_user;
```

### 2. Run Migrations

```bash
# Set DATABASE_URL environment variable
export DATABASE_URL=postgresql://localfix_user:password@localhost:5432/localfix_db

# Run initial schema migration
npm run migrate:init

# Run seed data migration
npm run migrate:seed

# Or run both
npm run migrate
```

### Database Schema

The database includes the following tables:

- **provider_org**: Service provider organizations with licenses, insurance, and Google data
- **territory**: Geographic territories defined by ZIP clusters
- **lead**: Consumer leads with project details and provider selection
- **appointment**: Scheduled appointments between consumers and providers
- **app_user**: Dashboard users with role-based access control

## Running the Application

### Development Mode

```bash
npm run dev
```

This starts the server with hot-reloading using `nodemon`.

### Production Mode

```bash
# Build TypeScript
npm run build

# Start server
npm start
```

### Access the API

- **Base URL**: `http://localhost:3000`
- **API**: `http://localhost:3000/api/v1`
- **Health Check**: `http://localhost:3000/api/v1/health`

## API Documentation

### Authentication Endpoints

#### Register User
```http
POST /api/v1/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "Password123!",
  "role": "Owner"
}
```

#### Login
```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "Password123!"
}
```

#### Initiate OAuth Flow
```http
GET /api/v1/auth/oauth/initiate
```

#### OAuth Callback
```http
GET /api/v1/auth/oauth/callback?code=AUTH_CODE&state=STATE
```

#### Refresh Token
```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "your_refresh_token"
}
```

#### Get Current User
```http
GET /api/v1/auth/me
Authorization: Bearer YOUR_JWT_TOKEN
```

### Response Format

All API responses follow this format:

**Success Response**:
```json
{
  "status": "success",
  "data": {
    // Response data
  }
}
```

**Error Response**:
```json
{
  "status": "error",
  "message": "Error description"
}
```

## Testing

### Run All Tests

```bash
npm test
```

### Run Unit Tests

```bash
npm run test:unit
```

### Run Integration Tests

```bash
npm run test:integration
```

### Watch Mode

```bash
npm run test:watch
```

### Coverage Report

The test command automatically generates coverage reports in the `coverage/` directory.

## Security

### Authentication & Authorization

- **OAuth 2.1 with PKCE**: Industry-standard authentication flow with enhanced security
- **JWT Tokens**: Short-lived access tokens (15 minutes) with refresh tokens (7 days)
- **Password Hashing**: Bcrypt with 12 rounds
- **Role-Based Access Control**: Fine-grained permissions based on user roles

### Security Middleware

- **Helmet**: Sets secure HTTP headers
- **CORS**: Configurable cross-origin resource sharing
- **Rate Limiting**: 100 requests per 15 minutes per IP
- **Input Validation**: Server-side validation using Joi schemas
- **SQL Injection Protection**: Parameterized queries with pg library

### Data Protection

- **Encryption at Rest**: PostgreSQL and S3 encryption (AES-256)
- **Encryption in Transit**: TLS/HTTPS enforced
- **PII Masking**: Sensitive data redacted from logs
- **Secure Session Management**: HTTP-only cookies, secure flags

### Best Practices

- No secrets in code (use environment variables)
- Least privilege access principle
- Regular dependency updates
- Security audit logging
- Error messages don't leak sensitive information

## Deployment

### Docker Support (Coming Soon)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

### AWS Deployment Checklist

- [ ] Set up RDS PostgreSQL instance
- [ ] Configure ElastiCache Redis
- [ ] Create S3 bucket with encryption
- [ ] Set up ECS/Fargate or EC2 instances
- [ ] Configure Application Load Balancer
- [ ] Set up CloudWatch logging and monitoring
- [ ] Configure AWS Secrets Manager
- [ ] Enable auto-scaling
- [ ] Set up CI/CD pipeline (GitHub Actions)

### Environment-Specific Configuration

**Development**:
- Verbose logging
- Stack traces in errors
- CORS allows all origins

**Production**:
- Minimal logging (info/warn/error)
- Generic error messages
- Strict CORS policy
- Rate limiting enabled
- TLS/HTTPS required

## Code Quality

### Linting

```bash
# Check for linting errors
npm run lint

# Fix linting errors
npm run lint:fix
```

### Formatting

```bash
# Check formatting
npm run format:check

# Fix formatting
npm run format
```

## Logging

The application uses Winston for structured logging:

- **Console**: Colorized output in development
- **Files**:
  - `logs/combined.log`: All logs
  - `logs/error.log`: Error logs only
  - `logs/exceptions.log`: Uncaught exceptions
  - `logs/rejections.log`: Unhandled promise rejections

Log levels: `error`, `warn`, `info`, `debug`

## Database Migrations

Migrations are SQL files in the `migrations/` directory:

- **001_initial_schema.sql**: Creates all tables, indexes, and triggers
- **002_seed_data.sql**: Seeds initial data (territories, sample providers)

To create new migrations, add numbered SQL files and run:

```bash
psql $DATABASE_URL -f migrations/003_your_migration.sql
```

## Contributing

1. Create a feature branch
2. Write tests for new functionality
3. Ensure all tests pass
4. Run linting and formatting
5. Update documentation
6. Submit pull request

## Support

For issues or questions:
- GitHub Issues: [Link to repository issues]
- Documentation: [Link to full documentation]
- Email: support@localfix.ai

## License

MIT License - see LICENSE file for details

---

**LocalFix.ai** - Connecting consumers with trusted local professionals through AI-powered recommendations.
