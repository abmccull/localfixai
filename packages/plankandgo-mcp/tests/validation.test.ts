import { describe, expect, it } from "vitest";
import { ValidationError } from "../src/errors.js";
import {
  assertDateRange,
  createLeadInputSchema,
  extractZipFromAddress,
  normalizeUsPhone,
  parseOrThrow,
} from "../src/validation.js";

describe("validation", () => {
  it("normalizes US phone numbers to E.164", () => {
    expect(normalizeUsPhone("(801) 555-0100")).toBe("+18015550100");
    expect(normalizeUsPhone("801-555-0100")).toBe("+18015550100");
    expect(normalizeUsPhone("+1 801 555 0100")).toBe("+18015550100");
  });

  it("rejects short phone numbers", () => {
    expect(() => normalizeUsPhone("555-0100")).toThrow(ValidationError);
  });

  it("extracts the last ZIP from an address", () => {
    expect(extractZipFromAddress("123 Main St, Salt Lake City, UT 84101")).toBe(
      "84101"
    );
  });

  it("requires a ZIP in the address", () => {
    expect(() => extractZipFromAddress("123 Main St, Salt Lake City")).toThrow(
      ValidationError
    );
  });

  it("requires consent_to_contact to be true", () => {
    expect(() =>
      parseOrThrow(createLeadInputSchema, {
        name: "Jane Homeowner",
        phone: "8015550100",
        email: "jane@example.com",
        address: "123 Main St, Salt Lake City, UT 84101",
        project_details: "Replace kitchen and hallway floors",
        sq_ft_range: "500_to_1000",
        consent_to_contact: false,
      })
    ).toThrow(ValidationError);
  });

  it("rejects inverted or oversized date ranges", () => {
    const now = new Date("2026-12-29T12:00:00Z");
    expect(() =>
      assertDateRange({ startDate: "2026-12-31", endDate: "2026-12-30" }, now)
    ).toThrow(ValidationError);
    expect(() =>
      assertDateRange({ startDate: "2026-12-30", endDate: "2027-01-25" }, now)
    ).toThrow(ValidationError);
  });
});
