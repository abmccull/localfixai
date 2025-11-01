# ADR-001: Backend Framework Selection - Node.js/Express with TypeScript

**Status:** Accepted

**Date:** 2025-10-22

**Decision Makers:** System Architecture Team

---

## Context and Problem Statement

LocalFix.ai requires a backend framework to power the MCP (Model Context Protocol) server, which will handle:
- Real-time chat interactions with OpenAI GPT-4
- Provider discovery and matching algorithms
- Time slot availability queries with sub-500ms latency requirements
- Integration with multiple third-party APIs (Google Places, Google Calendar, Stripe)
- High-volume I/O operations for widget rendering and API calls
- WebSocket/SSE connections for real-time updates to provider dashboards

The choice must support rapid development, strong typing, excellent async I/O performance, and a rich ecosystem for integrations.

## Decision Drivers

1. **Performance Requirements**: Slot render latency < 500ms (95th percentile), API response times < 200ms
2. **I/O-Heavy Workload**: Multiple concurrent external API calls (OpenAI, Google, Stripe)
3. **Developer Productivity**: Type safety, rapid iteration, existing team expertise
4. **Ecosystem Maturity**: Rich library support for integrations and tooling
5. **Scalability**: Horizontal scaling capability for AWS ECS/Fargate deployment
6. **Async/Await Support**: Native promise handling for complex orchestration flows
7. **MCP Protocol Support**: Official SDK availability and community support
8. **Real-time Capabilities**: WebSocket support for dashboard updates
9. **Maintainability**: Strong typing, clear error handling, debugging tools

## Considered Options

### Option 1: Node.js with Express and TypeScript (CHOSEN)

**Pros:**
- **Event-driven, non-blocking I/O**: Excellent for concurrent API calls (OpenAI, Google, Stripe)
- **TypeScript support**: Compile-time type checking, interfaces for schemas, reduced runtime errors
- **Rich ecosystem**:
  - Express.js for RESTful APIs with mature middleware ecosystem
  - Official OpenAI SDK with TypeScript support
  - Google API client libraries (Places, Calendar) with native Node.js support
  - Stripe SDK with comprehensive TypeScript definitions
- **Async/await native support**: Clean orchestration of complex tool chains
- **Fast startup time**: Suitable for containerized microservices (AWS ECS/Fargate)
- **JSON-native**: No serialization overhead for API requests/responses
- **Developer familiarity**: Aligns with frontend React/TypeScript stack
- **WebSocket support**: Socket.io for real-time dashboard updates
- **Lightweight**: Lower memory footprint for microservices architecture
- **NPM ecosystem**: 2M+ packages including MCP-related tooling

**Cons:**
- **Single-threaded**: CPU-intensive tasks require worker threads or offloading
- **Callback complexity**: Can lead to "callback hell" (mitigated by async/await)
- **Dependency management**: Large node_modules can bloat container images
- **Type safety**: TypeScript is compile-time only (runtime validation needed)

**Implementation Details:**
```typescript
// Project structure
/src
  /controllers    - HTTP request handlers
  /services       - Business logic (matching, booking, SLA)
  /repositories   - Data access layer (PostgreSQL, Redis)
  /integrations   - Third-party API wrappers
  /middleware     - Auth, validation, rate limiting
  /types          - TypeScript interfaces and types
  /utils          - Helpers, constants
/tests            - Jest unit and integration tests
```

**Key Dependencies:**
- `express` ^4.18.0 - Web framework
- `typescript` ^5.0.0 - Type system
- `@types/node`, `@types/express` - Type definitions
- `prisma` - ORM with TypeScript support
- `ioredis` - Redis client with TypeScript
- `openai` - Official OpenAI SDK
- `googleapis` - Google API client
- `stripe` - Stripe SDK
- `helmet` - Security headers
- `express-rate-limit` - Rate limiting
- `joi` or `zod` - Runtime validation

---

### Option 2: Python with FastAPI

**Pros:**
- **Type hints**: Python 3.10+ type annotations with Pydantic validation
- **FastAPI**: Auto-generated OpenAPI docs, async/await support
- **Data science ecosystem**: NumPy, pandas for analytics and scoring algorithms
- **Readability**: Clean syntax, explicit is better than implicit
- **Strong ML/AI libraries**: Easier integration with custom ML models if needed
- **ASGI support**: Modern async framework (Starlette)

**Cons:**
- **Slower I/O performance**: GIL (Global Interpreter Lock) limits true parallelism
- **Ecosystem fragmentation**: Multiple async libraries (asyncio, trio, curio)
- **Package management**: Poetry/pip complexity, virtual environments
- **Heavier containers**: Python base images larger than Node.js Alpine
- **Learning curve**: Team primarily JavaScript/TypeScript focused
- **SDK maturity**: Some third-party libraries less mature than Node.js counterparts
- **Startup time**: Slower than Node.js for serverless/container scaling

---

### Option 3: Go with Gin/Echo

**Pros:**
- **Compiled performance**: Fastest runtime performance, low memory usage
- **Concurrency**: Goroutines for true parallelism
- **Static typing**: Compile-time type checking
- **Single binary deployment**: Simplifies containerization

**Cons:**
- **Learning curve**: Significant ramp-up time for team
- **Ecosystem**: Smaller library ecosystem compared to Node.js/Python
- **Verbosity**: More boilerplate code than Node.js or Python
- **Third-party SDK quality**: Less mature SDKs for OpenAI, Google APIs
- **Development speed**: Slower iteration compared to interpreted languages
- **Type system complexity**: Interface and pointer semantics can be challenging

---

## Decision Outcome

**Chosen Option: Node.js with Express and TypeScript**

### Rationale

1. **I/O Performance Alignment**: Node.js's event-driven architecture is purpose-built for the high-concurrency, I/O-bound workload of LocalFix.ai (multiple API calls per request)

2. **Sub-500ms Latency Achievement**: Non-blocking I/O enables parallel fetching of:
   - Provider eligibility from PostgreSQL
   - Google FreeBusy availability
   - Cached slot data from Redis
   - Google Places ratings
   All within a single request cycle

3. **Type Safety**: TypeScript provides:
   - Compile-time interface validation for MCP tool schemas
   - Auto-completion and refactoring support
   - Reduced runtime errors (40-60% bug reduction per studies)

4. **Ecosystem Maturity**:
   - Official, well-maintained SDKs for all critical integrations
   - Express middleware ecosystem (auth, validation, rate limiting)
   - MCP protocol libraries and examples in TypeScript

5. **Team Velocity**:
   - Shared language with frontend (React/TypeScript)
   - Single package manager (npm/pnpm)
   - Unified build tooling (TypeScript compiler, esbuild)

6. **Container Efficiency**:
   - Node.js Alpine images ~50MB (vs Python ~150MB)
   - Fast cold start for AWS ECS Fargate auto-scaling

7. **Real-time Requirements**:
   - Native WebSocket support via Socket.io
   - Server-Sent Events for dashboard live updates

### Implementation Strategy

```typescript
// Example: Tool orchestration with type safety
interface FindProsParams {
  category: string;
  zip: string;
  urgency?: 'emergency' | 'standard';
}

interface Provider {
  id: string;
  name: string;
  rating: number;
  reviewCount: number;
  // ... full schema
}

async function findPros(params: FindProsParams): Promise<Provider[]> {
  // Parallel execution with Promise.all
  const [eligibleProviders, googleData, cacheHit] = await Promise.all([
    providerRepo.findByTerritoryAndCategory(params.zip, params.category),
    googlePlacesService.fetchRatings(params.zip, params.category),
    redis.get(`pros:${params.category}:${params.zip}`)
  ]);

  // Type-safe merging and scoring
  return matchingService.scoreAndRank(eligibleProviders, googleData);
}
```

---

## Consequences

### Positive

1. **Performance**: Proven ability to handle 10,000+ concurrent connections per instance
2. **Developer Experience**: IntelliSense, type checking, unified stack (frontend/backend)
3. **Rapid Integration**: Quick SDK integration with minimal wrapper code
4. **Debugging**: Chrome DevTools integration, source maps, comprehensive logging
5. **Testing**: Jest ecosystem (unit, integration, E2E) with excellent TypeScript support
6. **Deployment**: Lightweight containers, fast cold starts, horizontal scaling
7. **Community**: Largest JavaScript community, extensive Stack Overflow support

### Negative

1. **CPU-Intensive Tasks**: Complex scoring algorithms may require worker threads or offloading to separate Python services (acceptable tradeoff for MVP)
2. **Dependency Management**: Large `node_modules` (mitigated by layer caching in Docker)
3. **Runtime Type Validation**: Requires additional libraries like Zod or Joi (acceptable overhead)
4. **Memory Leaks**: Requires careful async resource management (standard practice)

### Mitigation Strategies

1. **CPU Bottlenecks**:
   - Use Node.js worker threads for complex matching algorithms
   - Offload heavy computation to Redis-backed queues with Python workers if needed

2. **Type Safety at Runtime**:
   - Use Zod for schema validation at API boundaries
   - Validate external API responses before processing

3. **Container Size**:
   - Use multi-stage Docker builds
   - Leverage pnpm for smaller node_modules
   - Share layers across microservices

4. **Memory Management**:
   - Set heap size limits (`--max-old-space-size`)
   - Use connection pooling for PostgreSQL and Redis
   - Implement circuit breakers for external APIs

---

## Implementation Notes

### Project Initialization
```bash
npm init -y
npm install express typescript @types/node @types/express
npm install -D ts-node nodemon jest @types/jest
npx tsc --init
```

### TypeScript Configuration (tsconfig.json)
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### Docker Multi-Stage Build
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY --from=builder /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

---

## Related Decisions

- ADR-002: Database Schema Design (PostgreSQL with Prisma ORM)
- ADR-003: MCP Server Implementation Approach
- ADR-004: Redis Caching Strategy
- ADR-006: API Design Patterns and Rate Limiting

---

## References

- [Node.js Performance Best Practices](https://nodejs.org/en/docs/guides/simple-profiling/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Express.js Production Best Practices](https://expressjs.com/en/advanced/best-practice-performance.html)
- [OpenAI Node.js SDK](https://github.com/openai/openai-node)
- [Google APIs Node.js Client](https://github.com/googleapis/google-api-nodejs-client)
