export type ServiceAreaId =
  | "davis_weber"
  | "salt_lake_county"
  | "utah_county"
  | "summit_county"
  | "st_george";

export type FlooringTier = "primary" | "secondary";

export type FlooringCategory =
  | "click_lock_lvp"
  | "waterproof_laminate"
  | "hardwood"
  | "carpet";

export type SqFtRange =
  | "under_500"
  | "500_to_1000"
  | "1000_to_2000"
  | "2000_to_3500"
  | "over_3500";

export type LeadStatus = "open" | "booked";

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface ServiceAreaMatch {
  zip: string;
  inServiceArea: boolean;
  serviceAreaId: ServiceAreaId | null;
  serviceAreaName: string | null;
  counties: string[];
  consultantRegion: "wasatch_front" | "st_george" | null;
  message: string;
}

export interface FlooringOption {
  id: FlooringCategory;
  name: string;
  tier: FlooringTier;
  shareOfResidentialInstalls: string;
  summary: string;
  bestFor: string[];
  notes: string;
}

export interface FlooringCatalog {
  primaryShareNote: string;
  options: FlooringOption[];
}

export interface TimeSlot {
  slotId: string;
  zip: string;
  serviceAreaId: ServiceAreaId;
  startTime: string;
  endTime: string;
  durationMins: number;
  timeZone: "America/Denver";
  visitType: "in_home_measure";
  available: boolean;
}

export interface SlotList {
  zip: string;
  serviceAreaId: ServiceAreaId;
  timeZone: "America/Denver";
  dateRange: DateRange;
  slots: TimeSlot[];
}

export interface CreateLeadInput {
  name: string;
  phone: string;
  email: string;
  address: string;
  projectDetails: string;
  sqFtRange: SqFtRange;
  consentToContact: true;
  preferredFlooring?: FlooringCategory;
}

export interface LeadRecord {
  leadId: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  zip: string;
  serviceAreaId: ServiceAreaId;
  projectDetails: string;
  sqFtRange: SqFtRange;
  preferredFlooring?: FlooringCategory;
  consentToContact: true;
  consentCapturedAt: string;
  consentSource: "mcp";
  status: LeadStatus;
  createdAt: string;
}

export interface BookingRecord {
  bookingId: string;
  leadId: string;
  slotId: string;
  zip: string;
  serviceAreaId: ServiceAreaId;
  startTime: string;
  endTime: string;
  timeZone: "America/Denver";
  visitType: "in_home_measure";
  address: string;
  status: "confirmed";
  createdAt: string;
}
