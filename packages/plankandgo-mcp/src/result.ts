import { PlankAndGoError } from "./errors.js";

export interface ToolTextResult {
  [key: string]: unknown;
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export function jsonResult(data: Record<string, unknown>): ToolTextResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

export function errorResult(error: unknown): ToolTextResult {
  if (error instanceof PlankAndGoError) {
    const payload = {
      error: error.code,
      message: error.message,
      details: error.details ?? null,
    };
    return {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
      isError: true,
    };
  }

  const message = error instanceof Error ? error.message : "Unexpected error";
  const payload = { error: "INTERNAL_ERROR", message, details: null };
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: true,
  };
}

export function redactLeadForLog(input: {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
}): Record<string, string> {
  return {
    name: input.name ? "[redacted]" : "",
    phone: input.phone ? "[redacted]" : "",
    email: input.email ? "[redacted]" : "",
    address: input.address ? "[redacted]" : "",
  };
}
