// Core domain types for LocalFix.ai

export interface ProviderOrg {
  id: string;
  name: string;
  categories: string[];
  service_areas: string[];
  licenses: License[];
  insurance: Insurance[];
  google_data: GoogleData;
  availability: AvailabilityConfig;
  capacity: CapacityConfig;
  billing: BillingConfig;
  notify_settings: NotificationSettings;
  status: ProviderStatus;
  created_at: Date;
  updated_at: Date;
}

export enum ProviderStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  PROBATION = 'probation',
  SUSPENDED = 'suspended',
  WAITLISTED = 'waitlisted'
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
  policy_number: string;
  type: string; // 'general_liability' | 'workers_comp'
  expiry: Date;
  coverage_amount: number;
  verified: boolean;
}

export interface GoogleData {
  place_id: string;
  rating: number;
  review_count: number;
  last_sync: Date;
  snippets: string[];
  address: string;
  phone: string;
}

export interface AvailabilityConfig {
  integration: 'google_calendar' | 'manual';
  resource_id?: string; // Google Calendar ID
  time_zone: string;
  refresh_token?: string;
  access_token?: string;
  token_expiry?: Date;
}

export interface CapacityConfig {
  slot_length_mins: number; // 30 or 60
  max_daily_estimates: number;
  travel_buffer_mins: number;
  setup_buffer_mins: number;
  working_hours: WorkingHours;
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
  start: string; // HH:mm format
  end: string;
  breaks?: TimeRange[];
}

export interface TimeRange {
  start: string;
  end: string;
}

export interface BillingConfig {
  stripe_customer_id: string;
  stripe_subscription_id?: string;
  plan: 'standard' | 'premium';
  lead_fee: number;
  emergency_uplift: number;
  payment_method_id?: string;
  billing_status: 'active' | 'past_due' | 'suspended';
}

export interface NotificationSettings {
  email: string;
  sms?: string;
  webhook_url?: string;
  email_enabled: boolean;
  sms_enabled: boolean;
  webhook_enabled: boolean;
}

export interface Territory {
  id: string;
  name: string;
  zips: string[];
  category: string;
  max_providers: number;
  active_provider_ids: string[];
  waitlist_provider_ids: string[];
  created_at: Date;
  updated_at: Date;
}

export interface Lead {
  id: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  category: string;
  zip: string;
  project_summary?: string;
  selected_provider: string;
  consent_at?: Date;
  status: LeadStatus;
  territory_id: string;
  dispute_status?: DisputeStatus;
  dispute_reason?: string;
  invoice_line_id?: string;
  created_at: Date;
  updated_at: Date;
}

export enum LeadStatus {
  HELD_A = 'HeldA',
  OFFER_B = 'OfferB',
  HELD_B = 'HeldB',
  BOOKED = 'Booked',
  COMPLETED = 'Completed',
  LOST = 'Lost'
}

export enum DisputeStatus {
  NONE = 'none',
  DISPUTED = 'disputed',
  RESOLVED = 'resolved',
  CREDITED = 'credited'
}

export interface Appointment {
  id: string;
  lead_id: string;
  provider_id: string;
  start_time: Date;
  end_time: Date;
  visit_type: 'OnSite' | 'Virtual';
  address?: string;
  ics_url?: string;
  status: AppointmentStatus;
  source_selection: 'primary' | 'backup';
  google_calendar_event_id?: string;
  created_at: Date;
  updated_at: Date;
}

export enum AppointmentStatus {
  PENDING = 'Pending',
  CONFIRMED = 'Confirmed',
  CANCELLED = 'Cancelled',
  COMPLETED = 'Completed'
}

export interface TimeSlot {
  start: Date;
  end: Date;
  available: boolean;
  provider_id: string;
}

export interface ProviderSearchParams {
  category: string;
  zip: string;
  visit_type?: 'OnSite' | 'Virtual';
  urgency?: 'emergency' | 'standard';
}

export interface ProviderSearchResult {
  provider: ProviderOrg;
  score: number;
  distance_miles?: number;
}

export interface FreeBusyRequest {
  provider_ids: string[];
  start_date: Date;
  end_date: Date;
  time_zone: string;
}

export interface FreeBusyResponse {
  provider_id: string;
  busy_periods: TimeRange[];
  error?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  html_body: string;
  text_body: string;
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
  template_id: string;
  data: Record<string, any>;
  scheduled_for: Date;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  last_error?: string;
  created_at: Date;
}

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: any;
  created: number;
}

export interface BillingMetrics {
  period_start: Date;
  period_end: Date;
  total_leads: number;
  billable_leads: number;
  credited_leads: number;
  total_amount: number;
  status: 'draft' | 'open' | 'paid' | 'void';
}

export interface ComplianceCheck {
  provider_id: string;
  check_type: 'license' | 'insurance' | 'rating' | 'reviews';
  passed: boolean;
  details: string;
  checked_at: Date;
}

export interface S3UploadParams {
  file: Buffer;
  filename: string;
  content_type: string;
  provider_id: string;
  document_type: 'license' | 'insurance' | 'logo';
}

export interface S3UploadResult {
  url: string;
  key: string;
  bucket: string;
}
