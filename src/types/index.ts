// Core domain types for LocalFix.ai
// Application-layer types use camelCase to match repositories, services, and tests.

export {
  AppError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  RateLimitError,
  ExternalServiceError,
  DatabaseError,
} from '../utils/errors';

export class LocalFixError extends Error {
  public statusCode: number;
  public code: string;
  public details?: unknown;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = 'INTERNAL_ERROR',
    details?: unknown
  ) {
    super(message);
    this.name = 'LocalFixError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export interface ProviderOrg {
  id: string;
  name: string;
  categories: string[];
  serviceAreas: string[];
  licenses: License[];
  insurance: Insurance[];
  googleData: GoogleData;
  availability: AvailabilityConfig;
  capacity: CapacityConfig;
  billing: BillingConfig;
  notifySettings: NotificationSettings;
  status?: ProviderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export enum ProviderStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  PROBATION = 'probation',
  SUSPENDED = 'suspended',
  WAITLISTED = 'waitlisted',
}

export interface License {
  type: string;
  number: string;
  expiry: Date;
  state: string;
  verified: boolean;
}

export interface Insurance {
  provider: string;
  policyNumber?: string;
  policy_number?: string;
  type: string;
  expiry: Date;
  coverageAmount?: number;
  coverage_amount?: number;
  verified: boolean;
}

export interface GoogleData {
  placeId?: string;
  place_id?: string;
  rating: number;
  reviewCount?: number;
  review_count?: number;
  lastSync?: Date;
  last_sync?: Date;
  snippets?: string[];
  address?: string;
  phone?: string;
}

export interface AvailabilityConfig {
  integration: 'google_calendar' | 'manual';
  resourceId?: string;
  resource_id?: string;
  timeZone: string;
  time_zone?: string;
  refreshToken?: string;
  refresh_token?: string;
  accessToken?: string;
  access_token?: string;
  tokenExpiry?: Date;
  token_expiry?: Date;
}

export interface CapacityConfig {
  slotLengthMins: number | number[];
  slot_length_mins?: number;
  maxDailyEstimates: number;
  max_daily_estimates?: number;
  travelBufferMins?: number;
  travel_buffer_mins?: number;
  setupBufferMins?: number;
  setup_buffer_mins?: number;
  buffers?: {
    beforeMins?: number;
    afterMins?: number;
  };
  workingHours?: WorkingHours;
  working_hours?: WorkingHours;
}

export interface WorkingHours {
  monday?: DaySchedule;
  tuesday?: DaySchedule;
  wednesday?: DaySchedule;
  thursday?: DaySchedule;
  friday?: DaySchedule;
  saturday?: DaySchedule;
  sunday?: DaySchedule;
}

export interface DaySchedule {
  start: string;
  end: string;
  breaks?: TimeRange[];
}

export interface TimeRange {
  start: string;
  end: string;
}

export interface BillingConfig {
  stripeCustomerId?: string;
  stripe_customer_id?: string;
  stripeSubscriptionId?: string;
  stripe_subscription_id?: string;
  plan: string;
  leadFee?: number;
  lead_fee?: number;
  emergencyUplift?: number;
  emergency_uplift?: number;
  paymentMethodId?: string;
  payment_method_id?: string;
  billingStatus?: 'active' | 'past_due' | 'suspended';
  billing_status?: 'active' | 'past_due' | 'suspended';
}

export interface NotificationSettings {
  email: string;
  sms?: string;
  webhookUrl?: string;
  webhook_url?: string;
  emailEnabled?: boolean;
  email_enabled?: boolean;
  smsEnabled?: boolean;
  sms_enabled?: boolean;
  webhookEnabled?: boolean;
  webhook_enabled?: boolean;
}

export interface Territory {
  id: string;
  name: string;
  zips: string[];
  category: string;
  maxProviders?: number;
  max_providers?: number;
  activeProviderIds?: string[];
  active_provider_ids?: string[];
  waitlistProviderIds?: string[];
  waitlist_provider_ids?: string[];
  createdAt?: Date;
  created_at?: Date;
  updatedAt?: Date;
  updated_at?: Date;
}

export interface Lead {
  id: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  category: string;
  zip: string;
  projectSummary?: string;
  selectedProvider: string;
  consentAt?: Date;
  status: LeadStatus | string;
  territoryId: string;
  disputeStatus?: DisputeStatus;
  disputeReason?: string;
  invoiceLineId?: string;
  softHoldExpiry?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export enum LeadStatus {
  HELD_A = 'HeldA',
  OFFER_B = 'OfferB',
  HELD_B = 'HeldB',
  BOOKED = 'Booked',
  COMPLETED = 'Completed',
  LOST = 'Lost',
}

export enum DisputeStatus {
  NONE = 'none',
  DISPUTED = 'disputed',
  RESOLVED = 'resolved',
  CREDITED = 'credited',
}

export interface Appointment {
  id: string;
  leadId: string;
  providerId: string;
  startTime: Date;
  endTime: Date;
  visitType: 'OnSite' | 'Virtual';
  address?: string;
  icsUrl?: string;
  status: AppointmentStatus | string;
  sourceSelection: 'primary' | 'backup';
  googleCalendarEventId?: string;
  slaDeadline?: Date;
  confirmedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export enum AppointmentStatus {
  PENDING = 'Pending',
  CONFIRMED = 'Confirmed',
  CANCELLED = 'Cancelled',
  COMPLETED = 'Completed',
}

export interface TimeSlot {
  slotId?: string;
  start?: Date;
  end?: Date;
  startTime?: string;
  endTime?: string;
  durationMins?: number;
  available: boolean;
  providerId?: string;
  provider_id?: string;
}

export interface ProviderCard {
  providerId: string;
  name: string;
  rating: number;
  reviewCount: number;
  snippet?: string;
  serviceAreas: string[];
  licenses: Array<{ type: string; state: string }>;
  insuranceBadges: string[];
  categories: string[];
}

export interface CachedSlot {
  slotId: string;
  providerId: string;
  startTime: string;
  endTime: string;
  holdExpiry?: string;
  holdLeadId?: string;
}

export interface ProviderEligibilityCache {
  providerId: string;
  eligible: boolean;
  reason?: string;
  cachedAt: number;
  ttl: number;
}

export interface FindProsInput {
  category: string;
  zip: string;
}

export interface FindProsOutput {
  providers: ProviderCard[];
  matchedCategory: string;
  territory?: string;
}

export interface FetchTimeslotsInput {
  providerId: string;
  startDate: string;
  days: number;
  visitType: 'OnSite' | 'Virtual';
  zip: string;
}

export interface FetchTimeslotsOutput {
  providerId: string;
  providerName: string;
  slots: TimeSlot[];
  timeZone: string;
}

export interface CaptureLeadInput {
  userName: string;
  userEmail: string;
  userPhone: string;
  category: string;
  zip: string;
  projectSummary?: string;
  consent: boolean;
  selectedProviderId: string;
}

export interface CaptureLeadOutput {
  leadId: string;
  status: string;
  softHoldExpiry: string;
  providerName: string;
  message: string;
}

export interface CreateAppointmentInput {
  leadId: string;
  slotId: string;
  visitType: 'OnSite' | 'Virtual';
  address?: string;
  sourceSelection: 'primary' | 'backup';
}

export interface CreateAppointmentOutput {
  appointmentId: string;
  confirmationDetails: {
    providerName: string;
    startTime: string;
    endTime: string;
    visitType: 'OnSite' | 'Virtual';
    address?: string;
    slaDeadline: string;
  };
  icsUrl: string;
  message: string;
  backupOffered: boolean;
}

export interface ProviderSearchParams {
  category: string;
  zip: string;
  visitType?: 'OnSite' | 'Virtual';
  urgency?: 'emergency' | 'standard';
}

export interface ProviderSearchResult {
  provider: ProviderOrg;
  score: number;
  distanceMiles?: number;
}

export interface FreeBusyRequest {
  providerIds?: string[];
  startDate?: Date;
  endDate?: Date;
  timeZone?: string;
  timeMin?: string;
  timeMax?: string;
  items?: Array<{ id: string }>;
}

export interface FreeBusyResponse {
  providerId?: string;
  busyPeriods?: TimeRange[];
  error?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  variables: string[];
}

export interface SMSTemplate {
  id: string;
  name: string;
  body: string;
  variables: string[];
}

export interface NotificationJob {
  id: string;
  type: 'email' | 'sms';
  recipient: string;
  templateId: string;
  data: Record<string, unknown>;
  scheduledFor: Date;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  lastError?: string;
  createdAt: Date;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: unknown;
  created: number;
}

export interface BillingMetrics {
  periodStart: Date;
  periodEnd: Date;
  totalLeads: number;
  billableLeads: number;
  creditedLeads: number;
  totalAmount: number;
  status: 'draft' | 'open' | 'paid' | 'void';
}

export interface ComplianceCheck {
  providerId: string;
  checkType: 'license' | 'insurance' | 'rating' | 'reviews';
  passed: boolean;
  details: string;
  checkedAt: Date;
}

export interface S3UploadParams {
  file: Buffer;
  filename: string;
  contentType: string;
  providerId: string;
  documentType: 'license' | 'insurance' | 'logo';
}

export interface S3UploadResult {
  url: string;
  key: string;
  bucket: string;
}
