import Joi from 'joi';

/**
 * JSON Schema for Appointment Booked Event
 * Validates incoming appointment_booked events for the event ingestion API
 */
export const appointmentBookedSchema = Joi.object({
  event_id: Joi.string()
    .uuid()
    .required()
    .description('Unique identifier for the event (UUID v4) for idempotency'),

  event_type: Joi.string()
    .valid('appointment_booked')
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

    appointment_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the appointment'),

    provider_id: Joi.string()
      .uuid()
      .required()
      .description('Unique identifier for the service provider'),

    start_time: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp for appointment start time'),

    end_time: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp for appointment end time'),

    visit_type: Joi.string()
      .valid('OnSite', 'Virtual')
      .required()
      .description('Type of visit (OnSite or Virtual)'),

    booked_timestamp: Joi.string()
      .isoDate()
      .required()
      .description('ISO 8601 timestamp when appointment was booked'),

    estimated_value: Joi.number()
      .min(0)
      .max(1000000)
      .precision(2)
      .optional()
      .description('Estimated value of the job in dollars'),
  })
    .required()
    .description('Event payload data')
    .custom((value, helpers) => {
      // Validate that end_time is after start_time
      const startTime = new Date(value.start_time);
      const endTime = new Date(value.end_time);

      if (endTime <= startTime) {
        return helpers.error('any.invalid', {
          message: 'end_time must be after start_time',
        });
      }

      return value;
    }),
}).options({
  stripUnknown: true,
  abortEarly: false,
});
