// User and Authentication Types
export type UserRole = 'Owner' | 'Admin' | 'Dispatcher' | 'Tech';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  providerOrgId?: string;
  provider_org_id?: string;
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Session {
  user: User;
  accessToken: string;
  expiresAt: number;
}

// Provider Organization Types
export interface License {
  type: string;
  number: string;
  expiry: string;
  state: string;
}

export interface Insurance {
  provider: string;
  policyNumber: string;
  expiry: string;
  coverageAmount: number;
}

export interface GoogleData {
  placeId: string;
  rating: number;
  reviewCount: number;
  snippet?: string;
  lastSync: string;
}

export interface Availability {
  integration: 'google_calendar' | 'manual';
  resourceId?: string;
  timeZone: string;
}

export interface Capacity {
  slotLengthMins: number;
  maxDailyEstimates: number;
  buffers: {
    travelMins: number;
    setupMins: number;
  };
}

export interface Billing {
  stripeCustomerId: string;
  plan: string;
  leadFee: number;
  emergencyUplift: number;
}

export interface NotifySettings {
  email: boolean;
  sms: boolean;
  webhookUrl?: string;
}

export interface ProviderOrg {
  id: string;
  name: string;
  categories: string[];
  serviceAreas: string[];
  licenses: License[];
  insurance: Insurance[];
  googleData: GoogleData;
  availability: Availability;
  capacity: Capacity;
  billing: Billing;
  notifySettings: NotifySettings;
  createdAt: string;
  updatedAt: string;
}

// Territory Types
export interface Territory {
  id: string;
  name: string;
  zips: string[];
  category: string;
  maxProviders: number;
  activeProviderIds: string[];
  createdAt: string;
  updatedAt: string;
}

// Lead Types
export type LeadStatus =
  'New' | 'Contacted' | 'Quoted' | 'Scheduled' | 'InProgress' | 'Completed' | 'Lost';

export type DisputeStatus = 'None' | 'Pending' | 'Resolved' | 'Rejected';

export interface Lead {
  id: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  category: string;
  zip: string;
  projectSummary?: string;
  selectedProvider: string;
  consentAt?: string;
  status: LeadStatus;
  territoryId: string;
  disputeStatus: DisputeStatus;
  invoiceLineId?: string;
  createdAt: string;
  updatedAt: string;
}

// Appointment Types
export type AppointmentStatus = 'Pending' | 'Confirmed' | 'InProgress' | 'Cancelled' | 'Completed';
export type VisitType = 'OnSite' | 'Virtual';
export type SourceSelection = 'primary' | 'backup';

export interface Appointment {
  id: string;
  leadId: string;
  providerId: string;
  startTime: string;
  endTime: string;
  visitType: VisitType;
  address?: string;
  icsUrl?: string;
  status: AppointmentStatus;
  sourceSelection: SourceSelection;
  assignedTechId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// Analytics Types
export interface KPIMetrics {
  impressions: number;
  clicks: number;
  bookings: number;
  revenue: number;
  ctr: number;
  bookingRate: number;
  revenuePerLead: number;
  disputeRate: number;
}

export interface TimeSeriesData {
  date: string;
  value: number;
}

export interface AnalyticsData {
  kpis: KPIMetrics;
  impressionsOverTime: TimeSeriesData[];
  bookingsOverTime: TimeSeriesData[];
  revenueOverTime: TimeSeriesData[];
  categoryBreakdown: { category: string; count: number }[];
}

// Billing Types
export interface Invoice {
  id: string;
  providerId: string;
  periodStart: string;
  periodEnd: string;
  leadCount: number;
  amount: number;
  status: 'draft' | 'open' | 'paid' | 'void';
  dueDate: string;
  paidAt?: string;
  createdAt: string;
}

export interface Credit {
  id: string;
  leadId: string;
  amount: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  message: string;
  code?: string;
  field?: string;
}

// Form Types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface ProfileFormData {
  email: string;
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export interface ServiceAreaFormData {
  territories: string[];
}

export interface NotificationPreferencesFormData {
  email: boolean;
  sms: boolean;
  webhookUrl?: string;
}

// UI State Types
export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
}

export interface ModalState {
  isOpen: boolean;
  title?: string;
  content?: React.ReactNode;
}

// Calendar Types
export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource?: Appointment;
}

export interface TimeSlot {
  start: string;
  end: string;
  available: boolean;
}
