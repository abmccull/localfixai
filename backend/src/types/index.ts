export interface ProviderOrg {
  id: string;
  name: string;
  categories: string[];
  service_areas: string[];
  licenses: License[];
  insurance: Insurance[];
  google_data: GoogleData;
  availability: Availability;
  capacity: Capacity;
  billing: Billing;
  notify_settings: NotifySettings;
  created_at: Date;
  updated_at: Date;
}

export interface License {
  type: string;
  number: string;
  expiry: Date;
  state?: string;
}

export interface Insurance {
  provider: string;
  policyNumber: string;
  expiry: Date;
  coverageAmount?: number;
}

export interface GoogleData {
  placeId: string;
  rating: number;
  reviewCount: number;
  lastSync: Date;
  snippets?: string[];
}

export interface Availability {
  integration: 'google_calendar' | 'manual';
  resourceId?: string;
  timeZone: string;
}

export interface Capacity {
  slotLengthMins: number;
  maxDailyEstimates: number;
  buffers?: {
    beforeMins?: number;
    afterMins?: number;
  };
}

export interface Billing {
  stripeCustomerId: string;
  plan: 'standard' | 'premium';
  leadFee: number;
  emergencyUplift?: number;
}

export interface NotifySettings {
  email: string;
  sms?: string;
  webhookUrl?: string;
}

export interface Territory {
  id: string;
  name: string;
  zips: string[];
  category: string;
  max_providers: number;
  active_provider_ids: string[];
  created_at: Date;
  updated_at: Date;
}

export enum LeadStatus {
  NEW = 'New',
  CONTACTED = 'Contacted',
  QUOTED = 'Quoted',
  SCHEDULED = 'Scheduled',
  IN_PROGRESS = 'InProgress',
  COMPLETED = 'Completed',
  LOST = 'Lost',
}

export interface Lead {
  id: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  category: string;
  zip: string;
  projectSummary?: string;
  selectedProvider?: string;
  consentAt?: Date;
  status: LeadStatus;
  territoryId?: string;
  disputeStatus?: string;
  invoiceLineId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export enum VisitType {
  ON_SITE = 'OnSite',
  VIRTUAL = 'Virtual',
}

export enum AppointmentStatus {
  PENDING = 'Pending',
  CONFIRMED = 'Confirmed',
  CANCELLED = 'Cancelled',
  COMPLETED = 'Completed',
}

export enum SourceSelection {
  PRIMARY = 'primary',
  BACKUP = 'backup',
}

export interface Appointment {
  id: string;
  lead_id: string;
  provider_id: string;
  start_time: Date;
  end_time: Date;
  visit_type: VisitType;
  address?: string;
  ics_url?: string;
  status: AppointmentStatus;
  source_selection: SourceSelection;
  created_at: Date;
  updated_at: Date;
}

export enum UserRole {
  OWNER = 'Owner',
  ADMIN = 'Admin',
  DISPATCHER = 'Dispatcher',
  TECH = 'Tech',
}

export interface AppUser {
  id: string;
  provider_org_id?: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  providerOrgId?: string;
  iat?: number;
  exp?: number;
}

export interface OAuthState {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  createdAt: Date;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
}

export interface ProviderMatch {
  providerId: string;
  name: string;
  rating: number;
  reviewCount: number;
  snippet: string;
  serviceArea: string;
  distance?: number;
  score: number;
}
