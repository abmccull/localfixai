import type { McpServer } from "@modelcontextprotocol/server";
import type { PlankAndGoAdapter } from "../adapters/plank-and-go-adapter.js";
import type { RateLimiter } from "../rate-limit.js";
import { errorResult, jsonResult, redactLeadForLog } from "../result.js";
import {
  assertDateRange,
  bookEstimateInputSchema,
  checkServiceAreaInputSchema,
  createLeadInputSchema,
  extractZipFromAddress,
  getAvailableSlotsInputSchema,
  getFlooringOptionsInputSchema,
  normalizeUsPhone,
  parseOrThrow,
  sanitizeText,
} from "../validation.js";

export interface ToolRuntime {
  adapter: PlankAndGoAdapter;
  rateLimiter: RateLimiter;
  clientKey?: string;
}

export function registerTools(server: McpServer, runtime: ToolRuntime): void {
  const clientKey = runtime.clientKey ?? "stdio";

  server.registerTool(
    "check_service_area",
    {
      title: "Check service area",
      description:
        "Check whether a Utah ZIP is in a Plank & Go service area: Davis/Weber, Salt Lake County, Utah County, Summit County, or St. George. Call this before quoting or booking. Example: {\"zip\":\"84101\"}.",
      inputSchema: checkServiceAreaInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        runtime.rateLimiter.consume("read", clientKey);
        const input = parseOrThrow(checkServiceAreaInputSchema, args);
        const result = await runtime.adapter.checkServiceArea(input.zip);
        return jsonResult({ ...result });
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    "get_flooring_options",
    {
      title: "Get flooring options",
      description:
        "List Plank & Go residential flooring options. Click-lock LVP and waterproof laminate are about 95% of residential installs; hardwood and carpet are secondary. Use this when a homeowner asks what floors they can get.",
      inputSchema: getFlooringOptionsInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        runtime.rateLimiter.consume("read", clientKey);
        parseOrThrow(getFlooringOptionsInputSchema, args ?? {});
        const catalog = await runtime.adapter.getFlooringOptions();
        return jsonResult({
          primaryShareNote: catalog.primaryShareNote,
          options: catalog.options,
        });
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    "get_available_slots",
    {
      title: "Get available slots",
      description:
        "List open in-home measure / consultation windows for a ZIP and date range. Consultations are typically 60–90 minutes, Monday–Saturday, America/Denver. Example: {\"zip\":\"84101\",\"start_date\":\"2026-12-30\",\"end_date\":\"2027-01-05\"}.",
      inputSchema: getAvailableSlotsInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        runtime.rateLimiter.consume("read", clientKey);
        const input = parseOrThrow(getAvailableSlotsInputSchema, args);
        const dateRange = assertDateRange({
          startDate: input.start_date,
          endDate: input.end_date,
        });
        const result = await runtime.adapter.getAvailableSlots(input.zip, dateRange);
        return jsonResult({
          zip: result.zip,
          serviceAreaId: result.serviceAreaId,
          timeZone: result.timeZone,
          dateRange: result.dateRange,
          slots: result.slots,
        });
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    "create_lead",
    {
      title: "Create lead",
      description:
        "Create a flooring estimate lead after the homeowner gives contact consent. Requires name, phone, email, full address with ZIP, project details, sq ft range, and consent_to_contact=true. Does not book a visit; call book_estimate next with the returned leadId.",
      inputSchema: createLeadInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        runtime.rateLimiter.consume("write", clientKey);
        const input = parseOrThrow(createLeadInputSchema, args);
        const address = sanitizeText(input.address);
        extractZipFromAddress(address);
        const lead = await runtime.adapter.createLead({
          name: sanitizeText(input.name),
          phone: normalizeUsPhone(input.phone),
          email: input.email.trim().toLowerCase(),
          address,
          projectDetails: sanitizeText(input.project_details),
          sqFtRange: input.sq_ft_range,
          consentToContact: true,
          preferredFlooring: input.preferred_flooring,
        });
        console.error("create_lead succeeded", {
          leadId: lead.leadId,
          zip: lead.zip,
          ...redactLeadForLog(lead),
        });
        return jsonResult({
          leadId: lead.leadId,
          status: lead.status,
          zip: lead.zip,
          serviceAreaId: lead.serviceAreaId,
          consentCapturedAt: lead.consentCapturedAt,
          message:
            "Lead created with contact consent. Offer available slots, then call book_estimate to reserve an in-home measure.",
        });
      } catch (error) {
        console.error("create_lead failed", {
          error: error instanceof Error ? error.message : "unknown",
        });
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    "book_estimate",
    {
      title: "Book estimate",
      description:
        "Book a free in-home measure for an existing lead. Requires lead_id from create_lead and a slot id from get_available_slots. The mock adapter confirms locally and never contacts production systems.",
      inputSchema: bookEstimateInputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        runtime.rateLimiter.consume("write", clientKey);
        const input = parseOrThrow(bookEstimateInputSchema, args);
        const booking = await runtime.adapter.bookEstimate(input.lead_id, input.slot);
        console.error("book_estimate succeeded", {
          bookingId: booking.bookingId,
          leadId: booking.leadId,
          slotId: booking.slotId,
        });
        return jsonResult({
          bookingId: booking.bookingId,
          leadId: booking.leadId,
          slotId: booking.slotId,
          startTime: booking.startTime,
          endTime: booking.endTime,
          timeZone: booking.timeZone,
          visitType: booking.visitType,
          address: booking.address,
          status: booking.status,
          message:
            "In-home measure booked in the local mock. A homeowner should plan to be present for the consultation.",
        });
      } catch (error) {
        console.error("book_estimate failed", {
          error: error instanceof Error ? error.message : "unknown",
        });
        return errorResult(error);
      }
    }
  );
}
