# ADR-003: MCP (Model Context Protocol) Server Implementation Approach

**Status:** Accepted

**Date:** 2025-10-22

**Decision Makers:** System Architecture Team

---

## Context and Problem Statement

LocalFix.ai requires an MCP (Model Context Protocol) server to integrate with ChatGPT and enable consumers to discover, schedule, and book service providers directly within the chat interface. The MCP server must:

- Expose four primary tools: `find_pros`, `fetch_timeslots`, `capture_lead`, `create_appointment`
- Support both read (discovery, scheduling) and write (booking, lead capture) operations
- Integrate with OpenAI's function calling API
- Serve HTML widgets for in-chat recommendations and scheduler UI
- Enforce rate limiting and authentication
- Track tool call telemetry (latency, errors, usage patterns)
- Support backup provider workflow when primary provider fails SLA
- Maintain session context across multi-turn conversations
- Handle concurrent requests from multiple consumers

The implementation approach must balance ease of development, protocol compliance, performance, and extensibility.

## Decision Drivers

1. **Protocol Compliance**: Adhere to MCP specification for tool definitions, parameter schemas, and response formats
2. **Performance**: Tool call latency < 200ms for read operations, < 500ms for write operations
3. **Developer Experience**: Clear tool definitions, type-safe implementations, easy debugging
4. **Widget Delivery**: Efficient serving of HTML widgets with CSP compliance
5. **State Management**: Handle multi-turn conversations with soft-holds and backup workflows
6. **Observability**: Comprehensive logging, tracing, and metrics for tool calls
7. **Security**: Authentication, rate limiting, input validation, XSS prevention
8. **Extensibility**: Easy to add new tools (e.g., `reschedule_appointment`, `cancel_appointment`)

## Considered Options

### Option 1: Custom Express-Based MCP Server with OpenAI SDK (CHOSEN)

Build a custom MCP server using Express.js that implements the OpenAI function calling API with strongly-typed tool definitions.

**Architecture:**

```typescript
// Tool definition structure
interface MCPTool {
  name: string;
  description: string;
  parameters: JSONSchema;
  useThisWhen: string;  // OpenAI prompt guidance
  handler: (params: unknown, context: RequestContext) => Promise<MCPResponse>;
}

// MCP Response types
type MCPResponse =
  | { type: 'text'; text: string }
  | { type: 'widget'; html: string; metadata: WidgetMetadata }
  | { type: 'error'; error: string; code: string };

// Tool registry
class MCPToolRegistry {
  private tools: Map<string, MCPTool> = new Map();

  register(tool: MCPTool): void {
    this.tools.set(tool.name, tool);
  }

  async execute(
    toolName: string,
    params: unknown,
    context: RequestContext
  ): Promise<MCPResponse> {
    const tool = this.tools.get(toolName);
    if (!tool) {
      return { type: 'error', error: 'Tool not found', code: 'TOOL_NOT_FOUND' };
    }

    // Validate parameters against JSON schema
    const validation = validateSchema(params, tool.parameters);
    if (!validation.valid) {
      return {
        type: 'error',
        error: `Invalid parameters: ${validation.errors.join(', ')}`,
        code: 'INVALID_PARAMETERS'
      };
    }

    // Execute tool handler with context
    try {
      return await tool.handler(params, context);
    } catch (error) {
      logger.error('Tool execution failed', { toolName, error, context });
      return {
        type: 'error',
        error: 'Tool execution failed',
        code: 'EXECUTION_ERROR'
      };
    }
  }

  getToolDefinitions(): OpenAIFunctionDefinition[] {
    return Array.from(this.tools.values()).map(tool => ({
      name: tool.name,
      description: `${tool.description}\n\nUse this when: ${tool.useThisWhen}`,
      parameters: tool.parameters
    }));
  }
}
```

**Tool Implementations:**

```typescript
// tools/findPros.ts
import { z } from 'zod';

const FindProsParamsSchema = z.object({
  category: z.enum(['Plumbing', 'Electrical', 'HVAC', 'Roofing', 'Flooring']),
  zip: z.string().regex(/^\d{5}$/, 'Must be 5-digit ZIP code'),
  urgency: z.enum(['emergency', 'standard']).optional().default('standard')
});

export const findProsTool: MCPTool = {
  name: 'find_pros',
  description: 'Find top 2 vetted, licensed service providers by category and ZIP code',
  useThisWhen: 'User mentions a home service need (plumbing, electrical, etc.) and provides or implies a location',
  parameters: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        enum: ['Plumbing', 'Electrical', 'HVAC', 'Roofing', 'Flooring'],
        description: 'Service category requested by consumer'
      },
      zip: {
        type: 'string',
        pattern: '^\\d{5}$',
        description: '5-digit ZIP code for service location'
      },
      urgency: {
        type: 'string',
        enum: ['emergency', 'standard'],
        description: 'Urgency level (affects SLA and pricing)',
        default: 'standard'
      }
    },
    required: ['category', 'zip']
  },
  handler: async (params, context) => {
    const validated = FindProsParamsSchema.parse(params);
    const startTime = Date.now();

    try {
      // Find territory
      const territory = await territoryService.findByZipAndCategory(
        validated.zip,
        validated.category
      );

      if (!territory || territory.active_provider_ids.length === 0) {
        return {
          type: 'text',
          text: `No ${validated.category} providers available in ${validated.zip}. Try a nearby ZIP code or contact support.`
        };
      }

      // Fetch providers with fairness rotation
      const providers = await providerService.getTopProviders(
        territory.active_provider_ids,
        { limit: 2, fairRotation: true }
      );

      // Track impressions for fairness
      await analyticsService.trackImpressions(
        providers.map(p => p.id),
        context.sessionId
      );

      // Render widget HTML
      const widgetHtml = renderProvidersWidget(providers, validated);

      // Log telemetry
      logger.info('find_pros executed', {
        category: validated.category,
        zip: validated.zip,
        providersFound: providers.length,
        latencyMs: Date.now() - startTime,
        sessionId: context.sessionId
      });

      return {
        type: 'widget',
        html: widgetHtml,
        metadata: {
          widgetType: 'provider_recommendations',
          providerIds: providers.map(p => p.id),
          territory: territory.id
        }
      };
    } catch (error) {
      logger.error('find_pros failed', { error, params, context });
      return {
        type: 'error',
        error: 'Unable to find providers. Please try again.',
        code: 'PROVIDER_LOOKUP_FAILED'
      };
    }
  }
};

// tools/fetchTimeslots.ts
export const fetchTimeslotsTool: MCPTool = {
  name: 'fetch_timeslots',
  description: 'Fetch available appointment time slots for a provider',
  useThisWhen: 'User selects a provider and wants to see available booking times',
  parameters: {
    type: 'object',
    properties: {
      providerId: {
        type: 'string',
        format: 'uuid',
        description: 'Provider UUID from find_pros result'
      },
      startDate: {
        type: 'string',
        format: 'date',
        description: 'Start date for availability window (ISO 8601)'
      },
      days: {
        type: 'integer',
        minimum: 7,
        maximum: 14,
        default: 7,
        description: 'Number of days to fetch slots for'
      },
      visitType: {
        type: 'string',
        enum: ['OnSite', 'Virtual'],
        description: 'Type of appointment'
      },
      zip: {
        type: 'string',
        pattern: '^\\d{5}$',
        description: 'Consumer ZIP for travel time calculation (OnSite only)'
      }
    },
    required: ['providerId', 'startDate', 'visitType']
  },
  handler: async (params, context) => {
    const startTime = Date.now();

    // Parallel fetching: provider capacity + Google FreeBusy + existing appointments
    const [provider, freeBusy, appointments, cachedSlots] = await Promise.all([
      providerService.getById(params.providerId),
      googleCalendarService.getFreeBusy(params.providerId, params.startDate, params.days),
      appointmentService.getProviderAppointments(params.providerId, params.startDate, params.days),
      redisCache.get(`slots:${params.providerId}:${params.startDate}`)
    ]);

    // Use cached slots if fresh (< 5 minutes old)
    if (cachedSlots && cachedSlots.timestamp > Date.now() - 300000) {
      return {
        type: 'widget',
        html: renderSchedulerWidget(cachedSlots.slots, provider, params),
        metadata: { cached: true }
      };
    }

    // Generate available slots
    const availableSlots = slotGenerationService.generateSlots({
      provider,
      freeBusy,
      existingAppointments: appointments,
      startDate: params.startDate,
      days: params.days,
      visitType: params.visitType,
      consumerZip: params.zip
    });

    // Cache for 5 minutes
    await redisCache.setex(
      `slots:${params.providerId}:${params.startDate}`,
      300,
      { slots: availableSlots, timestamp: Date.now() }
    );

    const latency = Date.now() - startTime;
    logger.info('fetch_timeslots executed', {
      providerId: params.providerId,
      slotsFound: availableSlots.length,
      latencyMs: latency,
      cached: false
    });

    // Alert if latency exceeds SLA
    if (latency > 500) {
      logger.warn('Slot fetch exceeded SLA', { latency, params });
    }

    return {
      type: 'widget',
      html: renderSchedulerWidget(availableSlots, provider, params),
      metadata: {
        widgetType: 'scheduler',
        providerId: params.providerId,
        slotCount: availableSlots.length
      }
    };
  }
};

// tools/captureLead.ts
export const captureLeadTool: MCPTool = {
  name: 'capture_lead',
  description: 'Capture consumer contact information and project details',
  useThisWhen: 'User provides name, email, phone, and project summary before booking',
  parameters: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: { type: 'string', format: 'email' },
      phone: { type: 'string', pattern: '^\\+?1?\\d{10,14}$' },
      projectSummary: { type: 'string', minLength: 10, maxLength: 1000 },
      consentGiven: { type: 'boolean', const: true },
      category: { type: 'string' },
      zip: { type: 'string', pattern: '^\\d{5}$' },
      selectedProviderId: { type: 'string', format: 'uuid' }
    },
    required: ['name', 'email', 'phone', 'projectSummary', 'consentGiven', 'category', 'zip', 'selectedProviderId']
  },
  handler: async (params, context) => {
    // Consent validation
    if (!params.consentGiven) {
      return {
        type: 'error',
        error: 'Consent required to proceed',
        code: 'CONSENT_REQUIRED'
      };
    }

    // Create lead with status 'New'
    const lead = await leadService.create({
      userName: params.name,
      userEmail: params.email,
      userPhone: params.phone,
      projectSummary: params.projectSummary,
      category: params.category,
      zip: params.zip,
      selectedProvider: params.selectedProviderId,
      consentAt: new Date(),
      status: 'New'
    });

    // Log PII access for audit
    await auditLog.create({
      action: 'lead.create',
      resourceType: 'lead',
      resourceId: lead.id,
      userId: null,  // Consumer (no user account)
      actorType: 'api',
      ipAddress: context.ipAddress,
      requestId: context.requestId
    });

    return {
      type: 'text',
      text: JSON.stringify({
        leadId: lead.id,
        status: 'captured',
        message: 'Your information has been captured. Proceeding to book appointment...'
      })
    };
  }
};

// tools/createAppointment.ts
export const createAppointmentTool: MCPTool = {
  name: 'create_appointment',
  description: 'Book an appointment with a provider',
  useThisWhen: 'User selects a time slot and lead has been captured',
  parameters: {
    type: 'object',
    properties: {
      leadId: { type: 'string', format: 'uuid' },
      providerId: { type: 'string', format: 'uuid' },
      startTime: { type: 'string', format: 'date-time' },
      endTime: { type: 'string', format: 'date-time' },
      visitType: { type: 'string', enum: ['OnSite', 'Virtual'] },
      address: { type: 'string' },
      sourceSelection: { type: 'string', enum: ['primary', 'backup'], default: 'primary' }
    },
    required: ['leadId', 'providerId', 'startTime', 'endTime', 'visitType']
  },
  handler: async (params, context) => {
    // Transaction: create appointment + update lead status
    const result = await prisma.$transaction(async (tx) => {
      // Check for slot conflicts (exclusion constraint will catch at commit)
      const conflict = await tx.appointment.findFirst({
        where: {
          providerId: params.providerId,
          status: { notIn: ['Cancelled', 'NoShow'] },
          OR: [
            {
              AND: [
                { startTime: { lte: new Date(params.startTime) } },
                { endTime: { gt: new Date(params.startTime) } }
              ]
            },
            {
              AND: [
                { startTime: { lt: new Date(params.endTime) } },
                { endTime: { gte: new Date(params.endTime) } }
              ]
            }
          ]
        }
      });

      if (conflict) {
        throw new Error('SLOT_CONFLICT');
      }

      // Create appointment
      const appointment = await tx.appointment.create({
        data: {
          leadId: params.leadId,
          providerId: params.providerId,
          startTime: new Date(params.startTime),
          endTime: new Date(params.endTime),
          visitType: params.visitType,
          address: params.address,
          sourceSelection: params.sourceSelection,
          status: 'Pending'
        }
      });

      // Update lead status
      const newStatus = params.sourceSelection === 'primary' ? 'HeldA' : 'HeldB';
      await tx.lead.update({
        where: { id: params.leadId },
        data: {
          status: newStatus,
          heldAt: new Date()
        }
      });

      // Generate ICS link
      const icsUrl = await calendarService.generateICS(appointment);
      await tx.appointment.update({
        where: { id: appointment.id },
        data: { icsUrl }
      });

      return { appointment, icsUrl };
    });

    // Async: Send notifications
    notificationService.sendAppointmentConfirmation({
      leadId: params.leadId,
      appointmentId: result.appointment.id,
      icsUrl: result.icsUrl
    }).catch(err => logger.error('Notification failed', err));

    // Start SLA timer (15 min for emergency, 2 hours for standard)
    const lead = await leadService.getById(params.leadId);
    const slaMinutes = lead.urgency === 'emergency' ? 15 : 120;
    await slaService.startTimer(params.leadId, slaMinutes);

    return {
      type: 'text',
      text: JSON.stringify({
        appointmentId: result.appointment.id,
        status: 'booked',
        icsUrl: result.icsUrl,
        message: 'Appointment booked! Check your email for confirmation and calendar invite.'
      })
    };
  }
};
```

**Server Setup:**

```typescript
// server.ts
import express from 'express';
import { MCPToolRegistry } from './mcp/registry';
import { findProsTool, fetchTimeslotsTool, captureLeadTool, createAppointmentTool } from './tools';

const app = express();
const toolRegistry = new MCPToolRegistry();

// Register tools
toolRegistry.register(findProsTool);
toolRegistry.register(fetchTimeslotsTool);
toolRegistry.register(captureLeadTool);
toolRegistry.register(createAppointmentTool);

// MCP endpoint for tool discovery
app.get('/mcp/tools', (req, res) => {
  res.json({
    tools: toolRegistry.getToolDefinitions(),
    version: '1.0.0',
    serverInfo: {
      name: 'LocalFix.ai MCP Server',
      domain: 'LocalFix.ai'
    }
  });
});

// MCP endpoint for tool execution
app.post('/mcp/execute', async (req, res) => {
  const { tool, parameters, sessionId } = req.body;

  const context: RequestContext = {
    sessionId,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    requestId: req.headers['x-request-id'] as string
  };

  const result = await toolRegistry.execute(tool, parameters, context);
  res.json(result);
});

// Widget serving with CSP headers
app.get('/widgets/:widgetType', (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Content-Security-Policy', widgetCSP);
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  // Serve pre-rendered or template-based widget HTML
});

app.listen(3000, () => console.log('MCP Server running on port 3000'));
```

**Pros:**
- **Full Control**: Custom implementation allows fine-tuning for LocalFix.ai's specific needs
- **Type Safety**: End-to-end TypeScript from tool definitions to handlers
- **Performance**: Direct integration with services, no abstraction overhead
- **Flexibility**: Easy to add custom middleware (rate limiting, auth, logging)
- **Observability**: Comprehensive telemetry at every layer
- **Widget Control**: Complete control over HTML rendering and CSP policies
- **Session Management**: Custom context passing for multi-turn conversations

**Cons:**
- **Maintenance**: Requires keeping up with MCP spec changes
- **Initial Development**: More boilerplate than using pre-built framework
- **Testing**: Need comprehensive test suite for protocol compliance

---

### Option 2: Use Official MCP SDK (if available)

Leverage an official MCP SDK or framework.

**Pros:**
- Protocol compliance guaranteed
- Less boilerplate code
- Auto-updated with spec changes

**Cons:**
- **Limited Availability**: As of Oct 2025, MCP SDK ecosystem is nascent
- **Less Flexibility**: Constrained by SDK design decisions
- **Abstraction Overhead**: May not optimize for LocalFix.ai's specific patterns
- **Widget Rendering**: May not support custom HTML widget delivery

---

### Option 3: API Gateway + Lambda Functions

Use AWS API Gateway with Lambda functions for each tool.

**Pros:**
- Serverless scaling
- Pay-per-execution pricing
- Isolated tool execution

**Cons:**
- **Cold Start Latency**: 200-500ms cold starts violate SLA
- **Complexity**: Managing 4+ Lambda functions, deployment pipelines
- **State Management**: Harder to maintain session context across tools
- **Debugging**: Distributed tracing complexity
- **Cost**: Higher cost for high-frequency operations

---

## Decision Outcome

**Chosen Option: Custom Express-Based MCP Server with OpenAI SDK (Option 1)**

### Rationale

1. **Performance Control**: Direct service integration enables sub-200ms tool execution by eliminating abstraction layers

2. **Type Safety**: TypeScript provides compile-time validation for:
   - Tool parameter schemas (Zod runtime validation)
   - Service method signatures
   - Database queries (Prisma)

3. **Observability**: Custom implementation allows:
   - Per-tool telemetry (latency, errors, usage)
   - Distributed tracing with correlation IDs
   - SLA monitoring and alerting

4. **Widget Flexibility**: Full control over HTML rendering enables:
   - CSP-compliant widget delivery
   - Server-side rendering with dynamic data
   - Widget versioning for A/B testing

5. **Session Context**: Custom `RequestContext` object enables:
   - Multi-turn conversation tracking
   - Soft-hold state management
   - Fairness rotation tracking across `find_pros` calls

6. **Extensibility**: Easy to add new tools following established pattern:
   ```typescript
   const rescheduleAppointmentTool: MCPTool = {
     name: 'reschedule_appointment',
     description: '...',
     parameters: { ... },
     handler: async (params, context) => { ... }
   };
   toolRegistry.register(rescheduleAppointmentTool);
   ```

---

## Consequences

### Positive

1. **Sub-200ms Read Operations**: Achieved via:
   - Redis caching for `find_pros` and `fetch_timeslots`
   - Parallel Promise.all() for external API calls
   - Optimized database queries with covering indexes

2. **Protocol Compliance**: Clear separation of:
   - Tool definitions (OpenAI function schema)
   - Parameter validation (Zod runtime checks)
   - Business logic (service layer)

3. **Developer Experience**:
   - IntelliSense for tool parameters
   - Type-safe refactoring
   - Clear error messages

4. **Testability**:
   ```typescript
   describe('findProsTool', () => {
     it('returns providers for valid ZIP and category', async () => {
       const result = await findProsTool.handler(
         { category: 'Plumbing', zip: '84101' },
         mockContext
       );
       expect(result.type).toBe('widget');
     });
   });
   ```

### Negative

1. **Maintenance Burden**: Must manually track MCP spec changes
2. **Initial Development**: ~2 weeks to build registry, tool templates, testing framework
3. **Documentation**: Need comprehensive docs for tool authors

### Mitigation Strategies

1. **Protocol Compliance**:
   - Subscribe to MCP spec updates
   - Implement integration tests against official MCP validator (if available)
   - Version tool definitions (`/mcp/v1/tools`, `/mcp/v2/tools`)

2. **Developer Onboarding**:
   - Tool template generator CLI
   - Comprehensive JSDoc for `MCPTool` interface
   - Example tool implementations

3. **Monitoring**:
   ```typescript
   // Automatic SLA violation alerts
   if (latency > tool.slaMs) {
     alerting.send({
       severity: 'warning',
       message: `Tool ${tool.name} exceeded SLA`,
       latency,
       sla: tool.slaMs
     });
   }
   ```

---

## Implementation Notes

### Tool Registry Initialization

```typescript
// Bootstrap in server.ts
const initializeToolRegistry = () => {
  const registry = new MCPToolRegistry();

  // Core discovery tools
  registry.register(findProsTool);
  registry.register(fetchTimeslotsTool);

  // Write operations
  registry.register(captureLeadTool);
  registry.register(createAppointmentTool);

  // Future: Cancellation, rescheduling
  // registry.register(rescheduleAppointmentTool);
  // registry.register(cancelAppointmentTool);

  return registry;
};
```

### Error Handling Strategy

```typescript
// Standardized error response
enum MCPErrorCode {
  TOOL_NOT_FOUND = 'TOOL_NOT_FOUND',
  INVALID_PARAMETERS = 'INVALID_PARAMETERS',
  EXECUTION_ERROR = 'EXECUTION_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  PROVIDER_NOT_FOUND = 'PROVIDER_NOT_FOUND',
  SLOT_CONFLICT = 'SLOT_CONFLICT',
  SLA_VIOLATION = 'SLA_VIOLATION'
}

class MCPError extends Error {
  constructor(
    public code: MCPErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
  }
}
```

### Widget CSP Configuration

```typescript
const widgetCSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.skybridge.io",  // Skybridge for interactivity
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.LocalFix.ai",
  "frame-ancestors https://chat.openai.com",
  "form-action 'self'"
].join('; ');
```

---

## Related Decisions

- ADR-001: Backend Framework Selection (Node.js/Express for MCP server runtime)
- ADR-004: Redis Caching Strategy (Cache tool results for performance)
- ADR-005: Widget Sandboxing and CSP Configuration
- ADR-006: API Design Patterns and Rate Limiting

---

## References

- [OpenAI Function Calling Guide](https://platform.openai.com/docs/guides/function-calling)
- [JSON Schema Specification](https://json-schema.org/)
- [Zod Runtime Validation](https://zod.dev/)
- [Express.js Best Practices](https://expressjs.com/en/advanced/best-practice-performance.html)
