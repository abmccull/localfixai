import * as z from "zod/v4";
import { ValidationError } from "./errors.js";
import type { DateRange, SqFtRange } from "./types.js";

export const ZIP_PATTERN = /^\d{5}$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_DATE_RANGE_DAYS = 21;
export const MAX_LOOKAHEAD_DAYS = 60;

export const zipSchema = z
  .string()
  .trim()
  .regex(ZIP_PATTERN, "ZIP code must be exactly 5 digits")
  .describe("Five-digit Utah ZIP code for the project address");

export const isoDateSchema = z
  .string()
  .trim()
  .regex(ISO_DATE_PATTERN, "Date must be YYYY-MM-DD")
  .describe("Calendar date in YYYY-MM-DD");

export const sqFtRangeSchema = z
  .enum(["under_500", "500_to_1000", "1000_to_2000", "2000_to_3500", "over_3500"])
  .describe(
    "Approximate project size: under_500, 500_to_1000, 1000_to_2000, 2000_to_3500, or over_3500"
  );

export const flooringCategorySchema = z.enum([
  "click_lock_lvp",
  "waterproof_laminate",
  "hardwood",
  "carpet",
]);

export const checkServiceAreaInputSchema = z.strictObject({
  zip: zipSchema,
});

export const getFlooringOptionsInputSchema = z.strictObject({});

export const getAvailableSlotsInputSchema = z.strictObject({
  zip: zipSchema,
  start_date: isoDateSchema.describe("First date to search, YYYY-MM-DD"),
  end_date: isoDateSchema.describe("Last date to search, YYYY-MM-DD"),
});

export const createLeadInputSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters")
    .describe("Homeowner full name"),
  phone: z
    .string()
    .trim()
    .min(10, "Phone number is required")
    .max(20, "Phone number is too long")
    .describe("US phone number, e.g. 801-555-0100 or +18015550100"),
  email: z.email().describe("Homeowner email address"),
  address: z
    .string()
    .trim()
    .min(8, "Street address is required")
    .max(300, "Address must be at most 300 characters")
    .describe("Full project street address including city and 5-digit ZIP"),
  project_details: z
    .string()
    .trim()
    .min(10, "Project details must be at least 10 characters")
    .max(2000, "Project details must be at most 2000 characters")
    .describe("Rooms, current floors, timeline, pets, stairs, and other notes"),
  sq_ft_range: sqFtRangeSchema,
  consent_to_contact: z
    .literal(true)
    .describe(
      "Must be true. The homeowner agrees that Plank & Go may contact them by phone, email, or text about this estimate."
    ),
  preferred_flooring: flooringCategorySchema
    .optional()
    .describe("Optional flooring category the homeowner is considering"),
});

export const bookEstimateInputSchema = z.strictObject({
  lead_id: z
    .string()
    .trim()
    .min(1, "lead_id is required")
    .describe("Lead ID returned by create_lead"),
  slot: z
    .string()
    .trim()
    .min(1, "slot is required")
    .describe("slotId returned by get_available_slots"),
});

export function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    throw new ValidationError("Validation failed", details);
  }
  return result.data;
}

export function sanitizeText(value: string): string {
  return value
    .trim()
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "");
}

export function normalizeUsPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `+1${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+${digits}`;
  }
  throw new ValidationError(
    "Phone number must be a 10-digit US number, optionally with country code +1"
  );
}

export function extractZipFromAddress(address: string): string {
  const matches = address.match(/\b\d{5}\b/g);
  if (!matches || matches.length === 0) {
    throw new ValidationError(
      "Address must include a 5-digit ZIP code so service area can be confirmed"
    );
  }
  return matches[matches.length - 1] ?? "";
}

export function assertDateRange(range: DateRange, now: Date = new Date()): DateRange {
  if (!isValidIsoDate(range.startDate) || !isValidIsoDate(range.endDate)) {
    throw new ValidationError("start_date and end_date must be valid YYYY-MM-DD dates");
  }

  const start = parseUtcDate(range.startDate);
  const end = parseUtcDate(range.endDate);
  if (end < start) {
    throw new ValidationError("end_date must be on or after start_date");
  }

  const dayCount = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (dayCount > MAX_DATE_RANGE_DAYS) {
    throw new ValidationError(
      `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days`
    );
  }

  const today = parseUtcDate(toIsoDate(now));
  if (end < today) {
    throw new ValidationError("Date range must include today or a future date");
  }

  const lookaheadLimit = new Date(today);
  lookaheadLimit.setUTCDate(lookaheadLimit.getUTCDate() + MAX_LOOKAHEAD_DAYS);
  if (start > lookaheadLimit) {
    throw new ValidationError(
      `start_date cannot be more than ${MAX_LOOKAHEAD_DAYS} days from today`
    );
  }

  return range;
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = parseUtcDate(value);
  return toIsoDate(parsed) === value;
}

export function parseUtcDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function sqFtRangeLabel(range: SqFtRange): string {
  switch (range) {
    case "under_500":
      return "Under 500 sq ft";
    case "500_to_1000":
      return "500–1,000 sq ft";
    case "1000_to_2000":
      return "1,000–2,000 sq ft";
    case "2000_to_3500":
      return "2,000–3,500 sq ft";
    case "over_3500":
      return "Over 3,500 sq ft";
    default: {
      const exhaustive: never = range;
      return exhaustive;
    }
  }
}
