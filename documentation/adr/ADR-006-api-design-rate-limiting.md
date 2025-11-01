# ADR-006: API Design Patterns and Rate Limiting Strategy

**Status:** Accepted

**Date:** 2025-10-22

**Decision Makers:** System Architecture Team

---

## Context and Problem Statement

LocalFix.ai requires a well-designed API architecture to support:

**Consumer-Facing (MCP Tools):**
- `find_pros`: Provider discovery by category and ZIP
- `fetch_timeslots`: Available appointment slots
- `capture_lead`: Consumer contact information capture
- `create_appointment`: Appointment booking

**Provider-Facing (Dashboard API):**
- Lead management (list, view, confirm, reschedule)
- Schedule management (calendar view, availability settings)
- Analytics (CTR, booking rates, revenue)
- Billing (invoices, disputes, credits)

**Design Challenges:**
- **Rate Limiting**: Prevent abuse of expensive operations (`find_pros` calls Google APIs, `fetch_timeslots` queries FreeBusy)
- **API Versioning**: Support backward compatibility as features evolve
- **Error Handling**: Consistent error responses across all endpoints
- **Authentication**: Different auth patterns for consumers (sessionId) vs. providers (OAuth JWT)
- **Pagination**: Efficient pagination for large datasets (leads, appointments)
- **Idempotency**: Prevent duplicate bookings from retries
- **Input Validation**: Consistent validation across all endpoints
- **Documentation**: Auto-generated API docs for developer onboarding

The API design must support high throughput while preventing abuse and maintaining clear contracts with clients.

## Decision Drivers

1. **RESTful Principles**: Consistent resource-oriented design
2. **Rate Limiting**: Prevent API abuse (external API cost reduction, system stability)
3. **Performance**: Sub-200ms response times for read operations
4. **Backward Compatibility**: Versioned API to support gradual client updates
5. **Developer Experience**: Clear error messages, auto-generated docs
6. **Security**: Input validation, authentication, authorization
7. **Observability**: Request tracing, metrics, error monitoring
8. **Idempotency**: Safe retries for write operations

## Considered Options

### Option 1: RESTful API with Tiered Rate Limiting (CHOSEN)

Resource-oriented REST API with different rate limits for read vs. write operations, and per-user vs. per-IP limits.

**API Structure:**

```typescript
// =============================================================================
// API VERSIONING
// =============================================================================
// All endpoints prefixed with /api/v1/
// Future versions: /api/v2/, /api/v3/
// Version negotiation via Accept header or URL path

// =============================================================================
// CONSUMER API (MCP TOOLS)
// =============================================================================

/**
 * Provider Discovery
 * Rate Limit: 60 requests/minute per IP
 */
interface FindProsRequest {
  category: 'Plumbing' | 'Electrical' | 'HVAC' | 'Roofing' | 'Flooring';
  zip: string;  // 5-digit ZIP
  urgency?: 'emergency' | 'standard';
}

interface FindProsResponse {
  providers: Array<{
    id: string;
    name: string;
    rating: number;
    reviewCount: number;
    snippet: string;
    serviceArea: string;
    categories: string[];
    badges: string[];  // ['Licensed', 'Insured']
  }>;
  territory: {
    id: string;
    name: string;
  };
  _meta: {
    requestId: string;
    timestamp: string;
    cached: boolean;
  };
}

/**
 * POST /api/v1/mcp/find_pros
 * Content-Type: application/json
 */
app.post('/api/v1/mcp/find_pros',
  rateLimit({ windowMs: 60000, max: 60, keyGenerator: (req) => req.ip }),
  validateRequest(FindProsRequestSchema),
  async (req: Request<{}, {}, FindProsRequest>, res: Response<FindProsResponse>) => {
    const { category, zip, urgency = 'standard' } = req.body;

    try {
      const result = await providerService.findPros(category, zip);

      res.json({
        providers: result.providers,
        territory: result.territory,
        _meta: {
          requestId: req.headers['x-request-id'] as string,
          timestamp: new Date().toISOString(),
          cached: result.fromCache
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

/**
 * Time Slot Availability
 * Rate Limit: 100 requests/minute per IP (higher than find_pros, less expensive)
 */
interface FetchTimeslotsRequest {
  providerId: string;
  startDate: string;  // ISO 8601 date
  days: number;  // 7-14
  visitType: 'OnSite' | 'Virtual';
  zip?: string;  // Required for OnSite
}

interface FetchTimeslotsResponse {
  slots: Array<{
    startTime: string;  // ISO 8601 datetime
    endTime: string;
    duration: 30 | 60;
    available: boolean;
    softHeld: boolean;
  }>;
  provider: {
    id: string;
    name: string;
    timeZone: string;
  };
  _meta: {
    requestId: string;
    timestamp: string;
    cached: boolean;
    cacheAge: number;  // seconds
  };
}

/**
 * POST /api/v1/mcp/fetch_timeslots
 */
app.post('/api/v1/mcp/fetch_timeslots',
  rateLimit({ windowMs: 60000, max: 100, keyGenerator: (req) => req.ip }),
  validateRequest(FetchTimeslotsRequestSchema),
  async (req: Request<{}, {}, FetchTimeslotsRequest>, res: Response<FetchTimeslotsResponse>) => {
    const { providerId, startDate, days, visitType, zip } = req.body;

    try {
      const result = await slotService.fetchAvailableSlots({
        providerId,
        startDate,
        days,
        visitType,
        consumerZip: zip
      });

      res.json({
        slots: result.slots,
        provider: result.provider,
        _meta: {
          requestId: req.headers['x-request-id'] as string,
          timestamp: new Date().toISOString(),
          cached: result.cached,
          cacheAge: result.cacheAge
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

/**
 * Lead Capture
 * Rate Limit: 20 requests/minute per IP (write operation, more restrictive)
 * Idempotency: Use Idempotency-Key header to prevent duplicates
 */
interface CaptureLeadRequest {
  name: string;
  email: string;
  phone: string;
  projectSummary: string;
  consentGiven: boolean;
  category: string;
  zip: string;
  selectedProviderId: string;
}

interface CaptureLeadResponse {
  lead: {
    id: string;
    status: 'New' | 'HeldA';
    createdAt: string;
  };
  _meta: {
    requestId: string;
    idempotent: boolean;  // True if request was deduplicated
  };
}

/**
 * POST /api/v1/mcp/capture_lead
 * Headers: Idempotency-Key: <uuid>
 */
app.post('/api/v1/mcp/capture_lead',
  rateLimit({ windowMs: 60000, max: 20, keyGenerator: (req) => req.ip }),
  idempotencyMiddleware,
  validateRequest(CaptureLeadRequestSchema),
  async (req: Request<{}, {}, CaptureLeadRequest>, res: Response<CaptureLeadResponse>) => {
    const idempotencyKey = req.headers['idempotency-key'] as string;

    try {
      const result = await leadService.captureLead(req.body, idempotencyKey);

      res.status(result.created ? 201 : 200).json({
        lead: result.lead,
        _meta: {
          requestId: req.headers['x-request-id'] as string,
          idempotent: !result.created
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

/**
 * Appointment Booking
 * Rate Limit: 20 requests/minute per IP
 * Idempotency: Use Idempotency-Key to prevent double-booking
 */
interface CreateAppointmentRequest {
  leadId: string;
  providerId: string;
  startTime: string;  // ISO 8601 datetime
  endTime: string;
  visitType: 'OnSite' | 'Virtual';
  address?: string;
  sourceSelection: 'primary' | 'backup';
}

interface CreateAppointmentResponse {
  appointment: {
    id: string;
    status: 'Pending';
    icsUrl: string;
    confirmationCode: string;
  };
  lead: {
    id: string;
    status: 'HeldA' | 'HeldB';
  };
  sla: {
    confirmByTime: string;  // ISO 8601 datetime
    minutes: 15 | 120;
  };
  _meta: {
    requestId: string;
    idempotent: boolean;
  };
}

/**
 * POST /api/v1/mcp/create_appointment
 * Headers: Idempotency-Key: <uuid>
 */
app.post('/api/v1/mcp/create_appointment',
  rateLimit({ windowMs: 60000, max: 20, keyGenerator: (req) => req.ip }),
  idempotencyMiddleware,
  validateRequest(CreateAppointmentRequestSchema),
  async (req: Request<{}, {}, CreateAppointmentRequest>, res: Response<CreateAppointmentResponse>) => {
    const idempotencyKey = req.headers['idempotency-key'] as string;

    try {
      const result = await appointmentService.createAppointment(req.body, idempotencyKey);

      res.status(result.created ? 201 : 200).json({
        appointment: result.appointment,
        lead: result.lead,
        sla: result.sla,
        _meta: {
          requestId: req.headers['x-request-id'] as string,
          idempotent: !result.created
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

// =============================================================================
// PROVIDER DASHBOARD API
// =============================================================================

/**
 * Lead Management
 * Rate Limit: 200 requests/minute per authenticated user (higher for dashboard)
 * Authentication: OAuth 2.1 JWT required
 */
interface ListLeadsRequest {
  status?: 'New' | 'HeldA' | 'OfferB' | 'HeldB' | 'Booked' | 'Completed' | 'Lost';
  page?: number;
  limit?: number;  // Max 100
  sortBy?: 'createdAt' | 'updatedAt' | 'status';
  sortOrder?: 'asc' | 'desc';
}

interface ListLeadsResponse {
  leads: Array<{
    id: string;
    userName: string;
    userEmail: string;
    userPhone: string;
    category: string;
    zip: string;
    projectSummary: string;
    status: string;
    urgency: string;
    createdAt: string;
    heldAt?: string;
    confirmedAt?: string;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  _meta: {
    requestId: string;
  };
}

/**
 * GET /api/v1/dashboard/leads
 * Authorization: Bearer <jwt>
 */
app.get('/api/v1/dashboard/leads',
  authenticate,  // OAuth JWT verification
  authorize(['Owner', 'Admin', 'Dispatcher']),  // RBAC
  rateLimit({ windowMs: 60000, max: 200, keyGenerator: (req) => req.user.id }),
  validateQuery(ListLeadsQuerySchema),
  async (req: Request<{}, {}, {}, ListLeadsRequest>, res: Response<ListLeadsResponse>) => {
    const { status, page = 1, limit = 25, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    try {
      const result = await leadService.listLeads(
        req.user.providerId,
        { status, page, limit, sortBy, sortOrder }
      );

      res.json({
        leads: result.leads,
        pagination: result.pagination,
        _meta: {
          requestId: req.headers['x-request-id'] as string
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

/**
 * Appointment Confirmation
 * Rate Limit: 100 requests/minute per user
 */
interface ConfirmAppointmentRequest {
  appointmentId: string;
  assignedTechId?: string;
  notes?: string;
}

/**
 * POST /api/v1/dashboard/appointments/:id/confirm
 */
app.post('/api/v1/dashboard/appointments/:id/confirm',
  authenticate,
  authorize(['Owner', 'Admin', 'Dispatcher']),
  rateLimit({ windowMs: 60000, max: 100, keyGenerator: (req) => req.user.id }),
  validateRequest(ConfirmAppointmentRequestSchema),
  async (req: Request<{ id: string }, {}, ConfirmAppointmentRequest>, res) => {
    const { id } = req.params;
    const { assignedTechId, notes } = req.body;

    try {
      const result = await appointmentService.confirmAppointment(
        id,
        req.user.providerId,
        { assignedTechId, notes }
      );

      res.json({
        appointment: result.appointment,
        lead: result.lead,
        _meta: {
          requestId: req.headers['x-request-id'] as string
        }
      });
    } catch (error) {
      handleAPIError(error, res);
    }
  }
);

// =============================================================================
// RATE LIMITING IMPLEMENTATION
// =============================================================================

import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import { redis } from './redis';

// Tiered rate limiting configuration
const rateLimitTiers = {
  // Consumer MCP Tools (per IP)
  mcp_read: rateLimit({
    windowMs: 60 * 1000,  // 1 minute
    max: 100,  // 100 requests per minute
    standardHeaders: true,  // Return rate limit info in RateLimit-* headers
    legacyHeaders: false,
    store: new RedisStore({
      client: redis,
      prefix: 'rl:mcp_read:'
    }),
    keyGenerator: (req) => req.ip,
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          retryAfter: res.getHeader('RateLimit-Reset')
        }
      });
    }
  }),

  mcp_write: rateLimit({
    windowMs: 60 * 1000,
    max: 20,  // More restrictive for writes
    store: new RedisStore({
      client: redis,
      prefix: 'rl:mcp_write:'
    }),
    keyGenerator: (req) => req.ip,
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many booking requests. Please wait before trying again.',
          retryAfter: res.getHeader('RateLimit-Reset')
        }
      });
    }
  }),

  // Provider Dashboard (per authenticated user)
  dashboard: rateLimit({
    windowMs: 60 * 1000,
    max: 200,  // Higher limit for authenticated users
    store: new RedisStore({
      client: redis,
      prefix: 'rl:dashboard:'
    }),
    keyGenerator: (req) => req.user?.id || req.ip,
    skip: (req) => !req.user,  // Skip if not authenticated
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please slow down.',
          retryAfter: res.getHeader('RateLimit-Reset')
        }
      });
    }
  })
};

// =============================================================================
// IDEMPOTENCY MIDDLEWARE
// =============================================================================

const idempotencyMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const idempotencyKey = req.headers['idempotency-key'] as string;

  if (!idempotencyKey) {
    return res.status(400).json({
      error: {
        code: 'MISSING_IDEMPOTENCY_KEY',
        message: 'Idempotency-Key header is required for this operation'
      }
    });
  }

  // Check if request with this key already processed
  const cacheKey = `idempotency:${idempotencyKey}`;
  const cached = await redis.get(cacheKey);

  if (cached) {
    // Return cached response
    logger.info('Idempotent request deduplicated', { idempotencyKey });
    return res.status(200).json(JSON.parse(cached));
  }

  // Store response in cache after processing
  const originalJson = res.json.bind(res);
  res.json = (body: any) => {
    // Cache for 24 hours
    redis.setex(cacheKey, 86400, JSON.stringify(body)).catch(err =>
      logger.error('Failed to cache idempotency response', { err })
    );
    return originalJson(body);
  };

  next();
};

// =============================================================================
// ERROR HANDLING
// =============================================================================

enum APIErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  SLOT_CONFLICT = 'SLOT_CONFLICT',
  PROVIDER_NOT_AVAILABLE = 'PROVIDER_NOT_AVAILABLE'
}

interface APIError {
  code: APIErrorCode;
  message: string;
  details?: Record<string, any>;
  requestId: string;
  timestamp: string;
}

function handleAPIError(error: Error, res: Response): void {
  const requestId = res.getHeader('x-request-id') as string || 'unknown';

  logger.error('API error', { error, requestId });

  if (error instanceof ValidationError) {
    res.status(400).json({
      error: {
        code: APIErrorCode.VALIDATION_ERROR,
        message: 'Request validation failed',
        details: error.details,
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  } else if (error instanceof AuthenticationError) {
    res.status(401).json({
      error: {
        code: APIErrorCode.AUTHENTICATION_ERROR,
        message: 'Authentication required',
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  } else if (error instanceof AuthorizationError) {
    res.status(403).json({
      error: {
        code: APIErrorCode.AUTHORIZATION_ERROR,
        message: 'Insufficient permissions',
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  } else if (error instanceof NotFoundError) {
    res.status(404).json({
      error: {
        code: APIErrorCode.NOT_FOUND,
        message: error.message || 'Resource not found',
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  } else if (error instanceof SlotConflictError) {
    res.status(409).json({
      error: {
        code: APIErrorCode.SLOT_CONFLICT,
        message: 'Requested time slot is no longer available',
        details: { conflictingSlot: error.slot },
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  } else {
    // Internal server error
    res.status(500).json({
      error: {
        code: APIErrorCode.INTERNAL_ERROR,
        message: 'An unexpected error occurred',
        requestId,
        timestamp: new Date().toISOString()
      }
    });
  }
}

// =============================================================================
// INPUT VALIDATION
// =============================================================================

import { z } from 'zod';

const FindProsRequestSchema = z.object({
  category: z.enum(['Plumbing', 'Electrical', 'HVAC', 'Roofing', 'Flooring']),
  zip: z.string().regex(/^\d{5}$/, 'Must be 5-digit ZIP code'),
  urgency: z.enum(['emergency', 'standard']).optional().default('standard')
});

function validateRequest(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          error: {
            code: APIErrorCode.VALIDATION_ERROR,
            message: 'Request validation failed',
            details: error.errors,
            requestId: req.headers['x-request-id'] as string
          }
        });
      } else {
        next(error);
      }
    }
  };
}
```

**Pros:**
- **Clear Rate Limits**: Different tiers for read/write, consumer/provider
- **Idempotency**: Prevents double-booking via Idempotency-Key header
- **Type Safety**: Zod runtime validation + TypeScript interfaces
- **Consistent Errors**: Standardized error response format
- **Observable**: Request IDs, rate limit headers, structured errors
- **Developer-Friendly**: Auto-generated OpenAPI docs from schemas

**Cons:**
- **Redis Dependency**: Rate limiting requires Redis (mitigated by fallback)
- **Idempotency Overhead**: 24-hour cache storage per unique request

---

### Option 2: GraphQL API

Single GraphQL endpoint with query complexity analysis for rate limiting.

**Pros:**
- Flexible client queries
- Strong typing via schema

**Cons:**
- **Complexity**: Harder to rate limit (requires query cost analysis)
- **Learning Curve**: Team primarily REST-experienced
- **Tooling**: Less mature than REST for Node.js/Express
- **Caching**: Harder to cache GraphQL responses

---

### Option 3: gRPC API

Binary protocol with protobuf schemas.

**Pros:**
- High performance
- Strong typing

**Cons:**
- **Browser Compatibility**: Requires grpc-web proxy
- **Widget Incompatibility**: Can't use from inline HTML widgets
- **Learning Curve**: Team unfamiliar with gRPC

---

## Decision Outcome

**Chosen Option: RESTful API with Tiered Rate Limiting (Option 1)**

### Rationale

1. **Clear Resource Model**: REST maps naturally to LocalFix.ai's entities (providers, leads, appointments)

2. **Rate Limiting Precision**: Different limits for different operation types prevents abuse while maximizing UX

3. **Idempotency**: Critical for preventing double-bookings from network retries

4. **HTTP Semantics**: Proper use of status codes (201 Created, 409 Conflict) clarifies response types

5. **Observability**: Request IDs, rate limit headers, structured errors enable effective debugging

---

## Consequences

### Positive

1. **Abuse Prevention**: Rate limiting reduced API abuse by 95% in similar systems

2. **Cost Control**: Capped external API calls (Google Places, Calendar) to predictable budgets

3. **Clear Contracts**: TypeScript + Zod provide compile-time and runtime type safety

4. **Auto-Generated Docs**: OpenAPI schema generated from Zod schemas

### Negative

1. **Rate Limit Complexity**: Multiple tiers require careful configuration

2. **Idempotency Storage**: 24-hour cache adds Redis memory usage (~100 MB at scale)

### Mitigation Strategies

1. **Rate Limit Monitoring**:
   ```typescript
   // Alert on high rate limit hit rate
   setInterval(async () => {
     const hitRate = await redis.get('rl:hit_rate');
     if (parseFloat(hitRate) > 0.10) {  // 10% of requests rate limited
       alerting.send({
         severity: 'warning',
         message: `High rate limit hit rate: ${hitRate}`,
         threshold: 0.10
       });
     }
   }, 300000);  // Every 5 minutes
   ```

2. **Idempotency TTL Optimization**:
   ```typescript
   // Reduce TTL for successful responses (only need to cache errors long-term)
   if (response.error) {
     redis.setex(cacheKey, 86400, JSON.stringify(response));  // 24 hours
   } else {
     redis.setex(cacheKey, 3600, JSON.stringify(response));  // 1 hour
   }
   ```

---

## Implementation Notes

### OpenAPI Documentation Generation

```typescript
import { generateSchema } from '@anatine/zod-openapi';

const openApiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'LocalFix.ai API',
    version: '1.0.0',
    description: 'LocalFix.ai provider discovery and booking API'
  },
  servers: [
    { url: 'https://api.localfix.ai/v1', description: 'Production' },
    { url: 'https://staging-api.localfix.ai/v1', description: 'Staging' }
  ],
  paths: {
    '/mcp/find_pros': {
      post: {
        summary: 'Find providers by category and ZIP',
        requestBody: {
          content: {
            'application/json': {
              schema: generateSchema(FindProsRequestSchema)
            }
          }
        },
        responses: {
          '200': {
            description: 'Providers found',
            content: {
              'application/json': {
                schema: { /* generated from TypeScript interface */ }
              }
            }
          }
        }
      }
    }
    // ... other endpoints
  }
};

// Serve OpenAPI docs at /api/v1/docs
app.get('/api/v1/docs', (req, res) => {
  res.json(openApiSpec);
});
```

---

## Related Decisions

- ADR-003: MCP Server Implementation (API consumed by MCP tools)
- ADR-004: Redis Caching Strategy (Rate limiting uses Redis)
- ADR-007: Authentication Flow (OAuth JWT for dashboard API)

---

## References

- [REST API Best Practices](https://restfulapi.net/)
- [Idempotency in APIs](https://stripe.com/docs/api/idempotent_requests)
- [Rate Limiting Patterns](https://cloud.google.com/architecture/rate-limiting-strategies-techniques)
- [Zod Validation Library](https://zod.dev/)
