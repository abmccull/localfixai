/**
 * Event Schema Index
 * Exports all event validation schemas for the event ingestion API
 */

import { leadSubmittedSchema } from './leadSubmitted.schema';
import { leadQualifiedSchema } from './leadQualified.schema';
import { contactAttemptSchema } from './contactAttempt.schema';
import { appointmentBookedSchema } from './appointmentBooked.schema';
import { jobWonSchema } from './jobWon.schema';
import { Schema } from 'joi';

// Map event types to their validation schemas
export const eventSchemas: Record<string, Schema> = {
  lead_submitted: leadSubmittedSchema,
  lead_qualified: leadQualifiedSchema,
  contact_attempt: contactAttemptSchema,
  appointment_booked: appointmentBookedSchema,
  job_won: jobWonSchema,
};

// Export individual schemas
export {
  leadSubmittedSchema,
  leadQualifiedSchema,
  contactAttemptSchema,
  appointmentBookedSchema,
  jobWonSchema,
};

// Valid event types
export const VALID_EVENT_TYPES = [
  'lead_submitted',
  'lead_qualified',
  'contact_attempt',
  'appointment_booked',
  'job_won',
] as const;

export type ValidEventType = typeof VALID_EVENT_TYPES[number];
