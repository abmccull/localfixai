# LocalFix.ai

LocalFix.ai is a local-services marketplace prototype. This repository contains **four separate Node applications**. Install and run each one on its own; there is no root npm workspace.

| Path | What it is | Default port |
| --- | --- | --- |
| `/` | Express REST API for the ChatGPT-style tools (`find_pros`, `fetch_timeslots`, `capture_lead`, `create_appointment`) | 3000 |
| `backend/` | Provider platform API (auth, leads, appointments, billing, analytics, event ingest) | 3000 |
| `provider-dashboard/` | Next.js provider UI | 3001 |
| `packages/plankandgo-mcp/` | Stdio MCP server for mock Plank & Go flooring quotes | n/a (stdio) |

The root app is a REST server, not an MCP SDK process. The Plank & Go package is the MCP server.

A December 2026 health report lives in [`docs/AUDIT-2026-12.md`](docs/AUDIT-2026-12.md).

## Prerequisites

- Node.js 20.3 or later (Plank & Go requires `>=20.3`; CI uses Node 20)
- npm 9 or later
- PostgreSQL 14+ and Redis 7+ if you want the APIs to talk to real data stores
- Optional: Docker, if you prefer Compose for Postgres and Redis

## 1. Root REST tool server

```bash
cp .env.example .env
# Edit .env. JWT_SECRET, DATABASE_URL, and REDIS_URL are the minimum for a local boot.

npm ci
npm run typecheck
npm test
npm run dev
```

Health check: `GET http://localhost:3000/api/v1/health`

Tool examples:

```bash
curl "http://localhost:3000/api/v1/tools/find_pros?category=plumbing&zip=84101"
```

Apply the root schema when Postgres is running:

```bash
npm run migrate
```

Useful scripts: `npm run lint`, `npm run build`, `npm start`.

## 2. Backend API

The dashboard talks to this service, not the root tool server.

```bash
cd backend
cp .env.example .env
# Set JWT_SECRET and JWT_REFRESH_SECRET to unique values of at least 32 characters.
# Set EVENT_INGEST_API_KEY before posting analytics events.

npm ci
npm run typecheck
npm test
npm run dev
```

Health check: `GET http://localhost:3000/api/v1/health`

Event ingest requires a header:

```bash
curl -X POST http://localhost:3000/api/v1/ingest/events \
  -H "Content-Type: application/json" \
  -H "x-api-key: $EVENT_INGEST_API_KEY" \
  -d '{"event_type":"provider_impression","provider_id":"..."}'
```

Apply backend migrations (local database only):

```bash
npm run migrate
```

OAuth routes return 501 unless `OAUTH_ENABLED=true`. Public registration cannot create Admin users.

If you also run the root server, give one of them a different `PORT`. Both default to 3000.

## 3. Provider dashboard

```bash
cd provider-dashboard
cp .env.example .env.local
# NEXT_PUBLIC_API_URL should be http://localhost:3000/api/v1
# Point this at the backend API, and start the dashboard on 3001.

npm ci
npm run typecheck
npm test
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). Log in with a backend user. The main dashboard KPI cards are still placeholders; `/dashboard/analytics` is the metrics view.

## 4. Plank & Go MCP server

This package is mock-backed. It does not call production Plank & Go APIs.

```bash
cd packages/plankandgo-mcp
npm ci
npm test
npm run build
npm start
```

See [`packages/plankandgo-mcp/README.md`](packages/plankandgo-mcp/README.md) for Claude/Cursor client configuration.

## Local databases with Docker

Root Compose file (Postgres 15 + Redis, plus the root app image):

```bash
docker compose up postgres redis
```

Backend Compose file:

```bash
docker compose -f backend/docker-compose.yml up postgres redis
```

Both Compose files use the development password `localfix_password`. Change it before any shared environment.

## Tests, lint, and CI

From each package directory:

```bash
npm run lint        # root, backend, dashboard
npm run typecheck
npm test
```

GitHub Actions workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs install, lint, typecheck, tests, and build for all four packages.

## Environment files

| File | Used by |
| --- | --- |
| `.env.example` | Root REST server |
| `backend/.env.example` | Backend API |
| `provider-dashboard/.env.example` | Dashboard (`NEXT_PUBLIC_*`) |
| `packages/plankandgo-mcp/.env.example` | Optional MCP rate-limit overrides |

Never commit real `.env` files.

## Repository layout

```
src/                         Root REST tool server
backend/                     Provider API, migrations, ETL scripts
provider-dashboard/          Next.js UI
packages/plankandgo-mcp/     Mock MCP server
docs/AUDIT-2026-12.md        Health audit
.github/workflows/ci.yml     CI
```

## License

MIT. See `LICENSE` if present; the root `package.json` declares MIT.
