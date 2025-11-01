// Analytics Event Type Definitions
// Canonical events for the LocalFix.ai analytics system

export type EventType =
  | 'lead_submitted'
  | 'lead_qualified'
  | 'contact_attempt'
  | 'appointment_booked'
  | 'job_won'
  | 'job_lost';

export type ContactMethod = 'phone' | 'sms' | 'email' | 'automated_call';
export type ContactStatus = 'attempted' | 'connected' | 'voicemail' | 'no_answer' | 'bounced' | 'failed';
export type JobType = 'emergency' | 'standard' | 'consultation';
export type LostReasonCategory = 'price' | 'timing' | 'competitor' | 'no_response' | 'unqualified' | 'other';

// Base event interface
export interface BaseEvent {
  event_id: string; // Unique identifier for idempotency
  event_type: EventType;
  event_timestamp: string; // ISO 8601 timestamp
  source_system?: string; // api, worker, migration, etc.
}

// Lead Submitted Event
export interface LeadSubmittedEvent extends BaseEvent {
  event_type: 'lead_submitted';
  data: {
    lead_id: string;
    user_name?: string;
    user_email?: string;
    user_phone?: string;
    category: string;
    zip: string;
    project_summary?: string;

    // Attribution
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_term?: string;
    utm_content?: string;
    referrer?: string;
    landing_page?: string;

    // Context
    device_type?: string;
    browser?: string;
    ip_address?: string;
  };
}

// Lead Qualified Event
export interface LeadQualifiedEvent extends BaseEvent {
  event_type: 'lead_qualified';
  data: {
    lead_id: string;
    is_qualified: boolean;
    qualification_timestamp: string;

    // Qualification checks
    is_spam: boolean;
    spam_score?: number; // 0.00 to 1.00
    spam_reason?: string;

    geo_validated: boolean;
    geo_validation_message?: string;

    service_validated: boolean;
    service_validation_message?: string;

    // Scoring
    lead_score?: number; // 0-100
    lead_priority?: 'low' | 'medium' | 'high' | 'urgent';
  };
}

// Contact Attempt Event
export interface ContactAttemptEvent extends BaseEvent {
  event_type: 'contact_attempt';
  data: {
    lead_id: string;
    provider_id: string;

    contact_method: ContactMethod;
    contact_timestamp: string;
    contact_status: ContactStatus;
    contact_duration_seconds?: number;

    is_first_contact?: boolean;
    time_since_lead_submitted_minutes?: number;

    lead_responded?: boolean;
    response_timestamp?: string;
    response_method?: string;

    notes?: string;
  };
}

// Appointment Booked Event
export interface AppointmentBookedEvent extends BaseEvent {
  event_type: 'appointment_booked';
  data: {
    lead_id: string;
    appointment_id: string;
    provider_id: string;

    start_time: string;
    end_time: string;
    visit_type: 'OnSite' | 'Virtual';

    booked_timestamp: string;
    estimated_value?: number;
  };
}

// Job Won Event
export interface JobWonEvent extends BaseEvent {
  event_type: 'job_won';
  data: {
    lead_id: string;
    job_id: string;
    appointment_id?: string;
    provider_id: string;

    job_type: JobType;
    won_timestamp: string;

    estimated_value?: number;
    actual_value?: number;
    deposit_amount?: number;

    customer_rating?: number; // 1-5
    customer_feedback?: string;
  };
}

// Job Lost Event
export interface JobLostEvent extends BaseEvent {
  event_type: 'job_lost';
  data: {
    lead_id: string;
    job_id: string;
    appointment_id?: string;
    provider_id: string;

    job_type: JobType;
    lost_timestamp: string;

    lost_reason?: string;
    lost_reason_category?: LostReasonCategory;

    estimated_value?: number;
  };
}

// Union type for all events
export type AnalyticsEvent =
  | LeadSubmittedEvent
  | LeadQualifiedEvent
  | ContactAttemptEvent
  | AppointmentBookedEvent
  | JobWonEvent
  | JobLostEvent;

// Event validation schemas (for runtime validation)
export const eventSchemas = {
  lead_submitted: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'category', 'zip'],
  },
  lead_qualified: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'is_qualified', 'qualification_timestamp', 'is_spam', 'geo_validated', 'service_validated'],
  },
  contact_attempt: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'provider_id', 'contact_method', 'contact_timestamp', 'contact_status'],
  },
  appointment_booked: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'appointment_id', 'provider_id', 'start_time', 'end_time', 'visit_type', 'booked_timestamp'],
  },
  job_won: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'job_id', 'provider_id', 'job_type', 'won_timestamp'],
  },
  job_lost: {
    required: ['event_id', 'event_type', 'event_timestamp', 'data'],
    dataRequired: ['lead_id', 'job_id', 'provider_id', 'job_type', 'lost_timestamp'],
  },
};
