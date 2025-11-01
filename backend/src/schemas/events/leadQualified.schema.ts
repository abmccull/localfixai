import Joi from 'joi';

/**
 * JSON Schema for Lead Qualified Event
 * Validates incoming lead_qualified events for the event ingestion API
 */
export const leadQualifiedSchema = Joi.object({
  event_id: Joi.string()
    .uuid()
    .required()
    .description('Unique identifier for the event (UUID v4) for idempotency'),

  event_type: Joi.string()
    .valid('lead_qualified')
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

    is_qualified: Joi.boolean()
      .required()
      .description('Whether the lead passed qualification'),

    qualification_timestamp: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp when qualification was performed'),

    // Qualification checks
    is_spam: Joi.boolean()
      .required()
      .description('Whether the lead was flagged as spam'),

    spam_score: Joi.number()
      .min(0)
      .max(1)
      .precision(2)
      .optional()
      .description('Spam probability score (0.00 to 1.00)'),

    spam_reason: Joi.string()
      .max(500)
      .optional()
      .description('Explanation if flagged as spam'),

    geo_validated: Joi.boolean()
      .required()
      .description('Whether the geographic location was validated'),

    geo_validation_message: Joi.string()
      .max(500)
      .optional()
      .description('Details about geographic validation result'),

    service_validated: Joi.boolean()
      .required()
      .description('Whether the service category was validated'),

    service_validation_message: Joi.string()
      .max(500)
      .optional()
      .description('Details about service validation result'),

    // Scoring
    lead_score: Joi.number()
      .integer()
      .min(0)
      .max(100)
      .optional()
      .description('Lead quality score (0-100)'),

    lead_priority: Joi.string()
      .valid('low', 'medium', 'high', 'urgent')
      .optional()
      .description('Priority level assigned to the lead'),
  })
    .required()
    .description('Event payload data'),
}).options({
  stripUnknown: true,
  abortEarly: false,
});
