import Joi from 'joi';

/**
 * JSON Schema for Lead Submitted Event
 * Validates incoming lead_submitted events for the event ingestion API
 */
export const leadSubmittedSchema = Joi.object({
  event_id: Joi.string()
    .uuid()
    .required()
    .description('Unique identifier for the event (UUID v4) for idempotency'),

  event_type: Joi.string()
    .valid('lead_submitted')
    .required()
    .description('Event type discriminator'),

  event_timestamp: Joi.string()
    .isoDate()
    .required()
    .description('ISO 8601 timestamp when the event occurred'),

  source_system: Joi.string()
    .max(50)
    .optional()
    .description('Source system that generated the event (e.g., api, worker, migration)'),

  data: Joi.object({
    lead_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the lead'),

    user_name: Joi.string()
      .max(255)
      .optional()
      .description('Name of the user who submitted the lead'),

    user_email: Joi.string()
      .email()
      .max(255)
      .optional()
      .description('Email address of the user'),

    user_phone: Joi.string()
      .pattern(/^\+?[1-9]\d{1,14}$/)
      .max(20)
      .optional()
      .description('Phone number in E.164 format'),

    category: Joi.string()
      .max(100)
      .required()
      .description('Service category (e.g., plumbing, electrical, hvac)'),

    zip: Joi.string()
      .pattern(/^\d{5}(-\d{4})?$/)
      .required()
      .description('ZIP code where service is needed'),

    project_summary: Joi.string()
      .max(5000)
      .optional()
      .description('Brief description of the project'),

    // Attribution fields
    utm_source: Joi.string()
      .max(100)
      .optional()
      .description('UTM source parameter for tracking'),

    utm_medium: Joi.string()
      .max(100)
      .optional()
      .description('UTM medium parameter for tracking'),

    utm_campaign: Joi.string()
      .max(100)
      .optional()
      .description('UTM campaign parameter for tracking'),

    utm_term: Joi.string()
      .max(100)
      .optional()
      .description('UTM term parameter for tracking'),

    utm_content: Joi.string()
      .max(100)
      .optional()
      .description('UTM content parameter for tracking'),

    referrer: Joi.string()
      .uri()
      .max(500)
      .optional()
      .description('HTTP referrer URL'),

    landing_page: Joi.string()
      .uri()
      .max(500)
      .optional()
      .description('Landing page URL where user submitted the lead'),

    // Context fields
    device_type: Joi.string()
      .valid('desktop', 'mobile', 'tablet', 'unknown')
      .optional()
      .description('Type of device used'),

    browser: Joi.string()
      .max(100)
      .optional()
      .description('Browser name and version'),

    ip_address: Joi.string()
      .ip({ version: ['ipv4', 'ipv6'] })
      .optional()
      .description('IP address of the user'),
  })
    .required()
    .description('Event payload data'),
}).options({
  stripUnknown: true,
  abortEarly: false,
});
