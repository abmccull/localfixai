import type {
  BookingRecord,
  CreateLeadInput,
  DateRange,
  FlooringCatalog,
  LeadRecord,
  ServiceAreaMatch,
  SlotList,
} from "../types.js";

/**
 * Persistence and scheduling boundary for Plank & Go quote/booking tools.
 *
 * Production implementations should talk to Operator OS (app.plankandgo.com)
 * and its Supabase backend. This package ships only the in-memory mock.
 * See docs/operator-os-adapter.md.
 */
export interface PlankAndGoAdapter {
  readonly kind: "mock" | "operator-os";

  checkServiceArea(zip: string): Promise<ServiceAreaMatch>;

  getFlooringOptions(): Promise<FlooringCatalog>;

  getAvailableSlots(zip: string, dateRange: DateRange): Promise<SlotList>;

  createLead(input: CreateLeadInput): Promise<LeadRecord>;

  bookEstimate(leadId: string, slotId: string): Promise<BookingRecord>;
}
