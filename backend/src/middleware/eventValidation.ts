import { Request, Response, NextFunction } from 'express';
import { Schema, ValidationError } from 'joi';
import { eventSchemas, VALID_EVENT_TYPES } from '../schemas/events';
import logger from '../utils/logger';

/**
 * Event Validation Middleware
 * Validates incoming event payloads against their respective JSON schemas
 */

interface ValidationErrorDetail {
  field: string;
  message: string;
  type: string;
}

/**
 * Validates that the event_type is supported
 */
export const validateEventType = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { event_type } = req.body;

  if (!event_type) {
    logger.warn('Event validation failed: missing event_type', {
      body: req.body,
    });

    res.status(400).json({
      error: 'Validation failed',
      message: 'event_type is required',
      details: [{
        field: 'event_type',
        message: 'event_type is required',
        type: 'any.required',
      }],
    });
    return;
  }

  if (!VALID_EVENT_TYPES.includes(event_type)) {
    logger.warn('Event validation failed: invalid event_type', {
      event_type,
      valid_types: VALID_EVENT_TYPES,
    });

    res.status(400).json({
      error: 'Validation failed',
      message: `Invalid event_type: ${event_type}`,
      details: [{
        field: 'event_type',
        message: `event_type must be one of: ${VALID_EVENT_TYPES.join(', ')}`,
        type: 'any.only',
      }],
      valid_event_types: VALID_EVENT_TYPES,
    });
    return;
  }

  next();
};

/**
 * Validates the event payload against its schema
 */
export const validateEventPayload = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { event_type } = req.body;
  const schema: Schema = eventSchemas[event_type];

  if (!schema) {
    logger.error('No schema found for event_type', { event_type });

    res.status(500).json({
      error: 'Internal server error',
      message: 'Event schema not found',
    });
    return;
  }

  // Validate the payload
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    // Format validation errors
    const details: ValidationErrorDetail[] = error.details.map((detail) => ({
      field: detail.path.join('.'),
      message: detail.message,
      type: detail.type,
    }));

    logger.warn('Event payload validation failed', {
      event_type,
      event_id: req.body.event_id,
      errors: details,
    });

    res.status(400).json({
      error: 'Validation failed',
      message: 'Event payload validation failed',
      details,
    });
    return;
  }

  // Replace request body with validated and sanitized value
  req.body = value;

  logger.debug('Event payload validated successfully', {
    event_type,
    event_id: value.event_id,
  });

  next();
};

/**
 * Combined validation middleware
 * Validates both event type and payload in sequence
 */
export const validateEvent = [
  validateEventType,
  validateEventPayload,
];
