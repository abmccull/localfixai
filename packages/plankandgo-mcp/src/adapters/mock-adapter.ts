import { randomUUID } from "node:crypto";
import { FLOORING_CATALOG } from "../data/flooring-options.js";
import { lookupServiceArea } from "../data/service-areas.js";
import { ConflictError, NotFoundError, ValidationError } from "../errors.js";
import type {
  BookingRecord,
  CreateLeadInput,
  DateRange,
  FlooringCatalog,
  LeadRecord,
  ServiceAreaMatch,
  SlotList,
  TimeSlot,
} from "../types.js";
import { assertDateRange, parseUtcDate, toIsoDate } from "../validation.js";
import type { PlankAndGoAdapter } from "./plank-and-go-adapter.js";

const TIME_ZONE = "America/Denver" as const;
const SLOT_HOURS = [9, 11, 13, 15] as const;
const SLOT_DURATION_MINS = 90;

export interface MockAdapterOptions {
  now?: () => Date;
}

export class MockPlankAndGoAdapter implements PlankAndGoAdapter {
  readonly kind = "mock" as const;

  private readonly now: () => Date;
  private readonly leads = new Map<string, LeadRecord>();
  private readonly bookings = new Map<string, BookingRecord>();
  private readonly bookedSlotIds = new Set<string>();

  constructor(options: MockAdapterOptions = {}) {
    this.now = options.now ?? (() => new Date());
  }

  async checkServiceArea(zip: string): Promise<ServiceAreaMatch> {
    const area = lookupServiceArea(zip);
    if (!area) {
      return {
        zip,
        inServiceArea: false,
        serviceAreaId: null,
        serviceAreaName: null,
        counties: [],
        consultantRegion: null,
        message: `ZIP ${zip} is outside the mock Plank & Go service areas (Davis/Weber, Salt Lake County, Utah County, Summit County, and St. George).`,
      };
    }

    return {
      zip,
      inServiceArea: true,
      serviceAreaId: area.id,
      serviceAreaName: area.name,
      counties: [...area.counties],
      consultantRegion: area.consultantRegion,
      message: `ZIP ${zip} is in the ${area.name} service area.`,
    };
  }

  async getFlooringOptions(): Promise<FlooringCatalog> {
    return {
      primaryShareNote: FLOORING_CATALOG.primaryShareNote,
      options: FLOORING_CATALOG.options.map((option) => ({
        ...option,
        bestFor: [...option.bestFor],
      })),
    };
  }

  async getAvailableSlots(zip: string, dateRange: DateRange): Promise<SlotList> {
    const area = lookupServiceArea(zip);
    if (!area) {
      throw new ValidationError(
        `ZIP ${zip} is outside Plank & Go service areas. Call check_service_area first.`
      );
    }

    const range = assertDateRange(dateRange, this.now());
    const slots = this.buildSlots(zip, area.id, range).filter(
      (slot) => slot.available
    );

    return {
      zip,
      serviceAreaId: area.id,
      timeZone: TIME_ZONE,
      dateRange: range,
      slots,
    };
  }

  async createLead(input: CreateLeadInput): Promise<LeadRecord> {
    if (input.consentToContact !== true) {
      throw new ValidationError(
        "consent_to_contact must be true before a lead can be created"
      );
    }

    const zip = extractRequiredZip(input.address);
    const area = lookupServiceArea(zip);
    if (!area) {
      throw new ValidationError(
        `Cannot create a lead for ZIP ${zip}; it is outside the service area.`
      );
    }

    const createdAt = this.now().toISOString();
    const lead: LeadRecord = {
      leadId: `lead_${randomUUID()}`,
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      zip,
      serviceAreaId: area.id,
      projectDetails: input.projectDetails,
      sqFtRange: input.sqFtRange,
      preferredFlooring: input.preferredFlooring,
      consentToContact: true,
      consentCapturedAt: createdAt,
      consentSource: "mcp",
      status: "open",
      createdAt,
    };

    this.leads.set(lead.leadId, lead);
    return { ...lead };
  }

  async bookEstimate(leadId: string, slotId: string): Promise<BookingRecord> {
    const lead = this.leads.get(leadId);
    if (!lead) {
      throw new NotFoundError(`Lead ${leadId} was not found`);
    }
    if (lead.consentToContact !== true) {
      throw new ValidationError(
        "This lead is missing contact consent and cannot be booked"
      );
    }
    if (lead.status === "booked") {
      throw new ConflictError(`Lead ${leadId} already has a booked estimate`);
    }

    const slot = this.findSlot(slotId);
    if (!slot) {
      throw new NotFoundError(`Slot ${slotId} was not found`);
    }
    if (slot.zip !== lead.zip) {
      throw new ValidationError(
        `Slot ${slotId} is for ZIP ${slot.zip}, which does not match lead ZIP ${lead.zip}`
      );
    }
    if (!slot.available || this.bookedSlotIds.has(slotId)) {
      throw new ConflictError(`Slot ${slotId} is no longer available`);
    }

    const booking: BookingRecord = {
      bookingId: `book_${randomUUID()}`,
      leadId: lead.leadId,
      slotId: slot.slotId,
      zip: lead.zip,
      serviceAreaId: lead.serviceAreaId,
      startTime: slot.startTime,
      endTime: slot.endTime,
      timeZone: TIME_ZONE,
      visitType: "in_home_measure",
      address: lead.address,
      status: "confirmed",
      createdAt: this.now().toISOString(),
    };

    this.bookedSlotIds.add(slotId);
    this.bookings.set(booking.bookingId, booking);
    this.leads.set(lead.leadId, { ...lead, status: "booked" });
    return { ...booking };
  }

  getLead(leadId: string): LeadRecord | undefined {
    const lead = this.leads.get(leadId);
    return lead ? { ...lead } : undefined;
  }

  private findSlot(slotId: string): TimeSlot | undefined {
    const parsed = parseSlotId(slotId);
    if (!parsed) {
      return undefined;
    }

    const area = lookupServiceArea(parsed.zip);
    if (!area) {
      return undefined;
    }

    const range = { startDate: parsed.date, endDate: parsed.date };
    return this.buildSlots(parsed.zip, area.id, range).find(
      (slot) => slot.slotId === slotId
    );
  }

  private buildSlots(
    zip: string,
    serviceAreaId: TimeSlot["serviceAreaId"],
    range: DateRange
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const start = parseUtcDate(range.startDate);
    const end = parseUtcDate(range.endDate);
    const now = this.now();

    for (
      let cursor = new Date(start);
      cursor.getTime() <= end.getTime();
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    ) {
      const isoDate = toIsoDate(cursor);
      const weekday = denverWeekday(isoDate);
      if (weekday === 0) {
        continue;
      }

      for (const hour of SLOT_HOURS) {
        const startTime = denverLocalToUtcIso(isoDate, hour, 0);
        const endTime = denverLocalToUtcIso(isoDate, hour, SLOT_DURATION_MINS);
        if (new Date(startTime) <= now) {
          continue;
        }

        const slotId = formatSlotId(zip, isoDate, hour);
        slots.push({
          slotId,
          zip,
          serviceAreaId,
          startTime,
          endTime,
          durationMins: SLOT_DURATION_MINS,
          timeZone: TIME_ZONE,
          visitType: "in_home_measure",
          available: !this.bookedSlotIds.has(slotId),
        });
      }
    }

    return slots;
  }
}

function extractRequiredZip(address: string): string {
  const matches = address.match(/\b\d{5}\b/g);
  const zip = matches?.[matches.length - 1];
  if (!zip) {
    throw new ValidationError("Address must include a 5-digit ZIP code");
  }
  return zip;
}

function formatSlotId(zip: string, isoDate: string, hour: number): string {
  const compactDate = isoDate.replaceAll("-", "");
  const hh = String(hour).padStart(2, "0");
  return `slot_${zip}_${compactDate}_${hh}00`;
}

function parseSlotId(
  slotId: string
): { zip: string; date: string } | null {
  const match = /^slot_(\d{5})_(\d{8})_(\d{4})$/.exec(slotId);
  if (!match) {
    return null;
  }
  const zip = match[1] ?? "";
  const compact = match[2] ?? "";
  const date = `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
  return { zip, date };
}

function denverWeekday(isoDate: string): number {
  const utcGuess = new Date(`${isoDate}T18:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
  }).format(utcGuess);
  switch (weekday) {
    case "Sun":
      return 0;
    case "Mon":
      return 1;
    case "Tue":
      return 2;
    case "Wed":
      return 3;
    case "Thu":
      return 4;
    case "Fri":
      return 5;
    case "Sat":
      return 6;
    default:
      return -1;
  }
}

function denverLocalToUtcIso(isoDate: string, hour: number, addMinutes: number): string {
  const totalMinutes = hour * 60 + addMinutes;
  const localHour = Math.floor(totalMinutes / 60);
  const localMinute = totalMinutes % 60;
  const hh = String(localHour).padStart(2, "0");
  const mm = String(localMinute).padStart(2, "0");
  const utc = zonedLocalToUtc(`${isoDate}T${hh}:${mm}:00`, TIME_ZONE);
  return utc.toISOString();
}

function zonedLocalToUtc(localIso: string, timeZone: string): Date {
  const asUtc = new Date(`${localIso}Z`);
  const offsetMs = getTimeZoneOffsetMs(asUtc, timeZone);
  const firstPass = new Date(asUtc.getTime() - offsetMs);
  const secondOffset = getTimeZoneOffsetMs(firstPass, timeZone);
  return new Date(asUtc.getTime() - secondOffset);
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const lookup = Object.fromEntries(
    parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value])
  );
  const asUtc = Date.UTC(
    Number(lookup.year),
    Number(lookup.month) - 1,
    Number(lookup.day),
    Number(lookup.hour),
    Number(lookup.minute),
    Number(lookup.second)
  );
  return asUtc - date.getTime();
}
