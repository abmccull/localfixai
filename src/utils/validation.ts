import Joi from 'joi';
import { ValidationError } from '../types';

/**
 * Comprehensive validation schemas for MCP tool inputs
 */

// Common schemas
const zipCodeSchema = Joi.string()
  .pattern(/^\d{5}$/)
  .required()
  .messages({
    'string.pattern.base': 'ZIP code must be exactly 5 digits',
    'any.required': 'ZIP code is required',
  });

const categorySchema = Joi.string()
  .valid('plumbing', 'roofing', 'electrical', 'hvac', 'flooring')
  .lowercase()
  .required()
  .messages({
    'any.only': 'Category must be one of: plumbing, roofing, electrical, hvac, flooring',
    'any.required': 'Category is required',
  });

const uuidSchema = Joi.string()
  .uuid({ version: 'uuidv4' })
  .required()
  .messages({
    'string.guid': 'Must be a valid UUID',
    'any.required': 'ID is required',
  });

const emailSchema = Joi.string()
  .email()
  .lowercase()
  .required()
  .messages({
    'string.email': 'Must be a valid email address',
    'any.required': 'Email is required',
  });

const phoneSchema = Joi.string()
  .pattern(/^\+?[1-9]\d{1,14}$/)
  .required()
  .messages({
    'string.pattern.base': 'Phone number must be in E.164 format (e.g., +1234567890)',
    'any.required': 'Phone number is required',
  });

// MCP Tool Schemas

export const findProsSchema = Joi.object({
  category: categorySchema,
  zip: zipCodeSchema,
});

export const fetchTimeslotsSchema = Joi.object({
  providerId: uuidSchema,
  startDate: Joi.string()
    .isoDate()
    .required()
    .messages({
      'string.isoDate': 'Start date must be in ISO format (YYYY-MM-DD)',
      'any.required': 'Start date is required',
    }),
  days: Joi.number()
    .integer()
    .min(7)
    .max(14)
    .required()
    .messages({
      'number.min': 'Days must be at least 7',
      'number.max': 'Days must be at most 14',
      'any.required': 'Days is required',
    }),
  visitType: Joi.string()
    .valid('OnSite', 'Virtual')
    .required()
    .messages({
      'any.only': 'Visit type must be either "OnSite" or "Virtual"',
      'any.required': 'Visit type is required',
    }),
  zip: zipCodeSchema,
});

export const captureLeadSchema = Joi.object({
  userName: Joi.string()
    .min(2)
    .max(100)
    .trim()
    .required()
    .messages({
      'string.min': 'Name must be at least 2 characters',
      'string.max': 'Name must be at most 100 characters',
      'any.required': 'Name is required',
    }),
  userEmail: emailSchema,
  userPhone: phoneSchema,
  category: categorySchema,
  zip: zipCodeSchema,
  projectSummary: Joi.string()
    .max(1000)
    .trim()
    .allow('')
    .messages({
      'string.max': 'Project summary must be at most 1000 characters',
    }),
  consent: Joi.boolean()
    .valid(true)
    .required()
    .messages({
      'any.only': 'User consent is required',
      'any.required': 'Consent is required',
    }),
  selectedProviderId: uuidSchema,
});

export const createAppointmentSchema = Joi.object({
  leadId: uuidSchema,
  slotId: Joi.string()
    .required()
    .messages({
      'any.required': 'Slot ID is required',
    }),
  visitType: Joi.string()
    .valid('OnSite', 'Virtual')
    .required()
    .messages({
      'any.only': 'Visit type must be either "OnSite" or "Virtual"',
      'any.required': 'Visit type is required',
    }),
  address: Joi.string()
    .max(500)
    .when('visitType', {
      is: 'OnSite',
      then: Joi.required(),
      otherwise: Joi.optional(),
    })
    .messages({
      'any.required': 'Address is required for on-site visits',
      'string.max': 'Address must be at most 500 characters',
    }),
  sourceSelection: Joi.string()
    .valid('primary', 'backup')
    .required()
    .messages({
      'any.only': 'Source selection must be either "primary" or "backup"',
      'any.required': 'Source selection is required',
    }),
});

/**
 * Validate input against a Joi schema
 */
export function validate<T>(
  schema: Joi.ObjectSchema,
  data: any
): T {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message,
    }));

    throw new ValidationError('Validation failed', details);
  }

  return value as T;
}

/**
 * Sanitize string input to prevent XSS and injection
 */
export function sanitizeString(str: string): string {
  return str
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .replace(/[\u0000-\u001F\u007F]/g, '') // Remove control characters
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+\s*=/gi, ''); // Remove event handlers
}

/**
 * Sanitize phone number to E.164 format
 */
export function sanitizePhone(phone: string): string {
  // Remove all non-digit characters except leading +
  const cleaned = phone.replace(/[^\d+]/g, '');

  // Add + prefix if not present and starts with 1 (US)
  if (!cleaned.startsWith('+') && cleaned.startsWith('1')) {
    return `+${cleaned}`;
  }

  return cleaned;
}

/**
 * Validate and sanitize email
 */
export function sanitizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/**
 * Check if a date is in the future
 */
export function isFutureDate(dateString: string): boolean {
  const date = new Date(dateString);
  return date > new Date();
}

/**
 * Rate limiting key generator
 */
export function getRateLimitKey(identifier: string, endpoint: string): string {
  return `ratelimit:${endpoint}:${identifier}`;
}

/**
 * Extract IP address from request
 */
export function getClientIp(req: any): string {
  return (
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.headers['x-real-ip'] ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}
