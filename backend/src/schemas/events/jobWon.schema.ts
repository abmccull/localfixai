import Joi from 'joi';

/**
 * JSON Schema for Job Won Event
 * Validates incoming job_won events for the event ingestion API
 */
export const jobWonSchema = Joi.object({
  event_id: Joi.string()
    .uuid()
    .required()
    .description('Unique identifier for the event (UUID v4) for idempotency'),

  event_type: Joi.string()
    .valid('job_won')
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

    job_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the job'),

    appointment_id: Joi.string()
      .uuid()
      .optional()
      .description('Unique identifier for the related appointment'),

    provider_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the service provider'),

    job_type: Joi.string()
      .valid('emergency', 'standard', 'consultation')
      .required()
      .description('Type of job'),

    won_timestamp: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp when job was won'),

    estimated_value: Joi.number()
      .min(0)
      .max(1000000)
      .precision(2)
      .optional()
      .description('Estimated value of the job in dollars'),

    actual_value: Joi.number()
      .min(0)
      .max(1000000)
      .precision(2)
      .optional()
      .description('Actual value of the job in dollars'),

    deposit_amount: Joi.number()
      .min(0)
      .max(1000000)
      .precision(2)
      .optional()
      .description('Deposit amount collected in dollars'),

    customer_rating: Joi.number()
      .integer()
      .min(1)
      .max(5)
      .optional()
      .description('Customer rating (1-5 stars)'),

    customer_feedback: Joi.string()
      .max(2000)
      .optional()
      .description('Customer feedback or review'),
  })
    .required()
    .description('Event payload data'),
}).options({
  stripUnknown: true,
  abortEarly: false,
});
