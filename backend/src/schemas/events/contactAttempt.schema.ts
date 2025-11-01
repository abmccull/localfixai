import Joi from 'joi';

/**
 * JSON Schema for Contact Attempt Event
 * Validates incoming contact_attempt events for the event ingestion API
 */
export const contactAttemptSchema = Joi.object({
  event_id: Joi.string()
    .uuid()
    .required()
    .description('Unique identifier for the event (UUID v4) for idempotency'),

  event_type: Joi.string()
    .valid('contact_attempt')
    .required()
    .description('Event type discriminator'),

  event_timestamp: Joi.string()
    .isoDate()
    .required()
    .description('ISO 8601 timestamp when the event occurred'),

  source_system: Joi.string()
    .max(50)
    .optional()
    .description('Source system that generated the event'),

  data: Joi.object({
    lead_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the lead'),

    provider_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the service provider'),

    contact_method: Joi.string()
      .valid('phone', 'sms', 'email', 'automated_call')
      .required()
      .description('Method used to contact the lead'),

    contact_timestamp: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp when contact was attempted'),

    contact_status: Joi.string()
      .valid('attempted', 'connected', 'voicemail', 'no_answer', 'bounced', 'failed')
      .required()
      .description('Result status of the contact attempt'),

    contact_duration_seconds: Joi.number()
      .integer()
      .min(0)
      .max(7200)
      .optional()
      .description('Duration of the contact in seconds (for phone calls)'),

    is_first_contact: Joi.boolean()
      .optional()
      .description('Whether this was the first contact attempt for this lead'),

    time_since_lead_submitted_minutes: Joi.number()
      .integer()
      .min(0)
      .optional()
      .description('Time elapsed since lead submission in minutes'),

    lead_responded: Joi.boolean()
      .optional()
      .description('Whether the lead responded to the contact'),

    response_timestamp: Joi.string()
      .isoDate()
      .optional()
      .description('ISO 8601 timestamp when lead responded'),

    response_method: Joi.string()
      .max(50)
      .optional()
      .description('Method used by lead to respond'),

    notes: Joi.string()
      .max(2000)
      .optional()
      .description('Additional notes about the contact attempt'),
  })
    .required()
    .description('Event payload data'),
}).options({
  stripUnknown: true,
  abortEarly: false,
});
