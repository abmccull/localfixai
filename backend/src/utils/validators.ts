import Joi from 'joi';

export const providerOrgSchema = Joi.object({
  name: Joi.string().min(2).max(200).required(),
  categories: Joi.array().items(Joi.string()).min(1).required(),
  service_areas: Joi.array().items(Joi.string()).min(1).required(),
  licenses: Joi.array().items(
    Joi.object({
      type: Joi.string().required(),
      number: Joi.string().required(),
      expiry: Joi.date().required(),
      state: Joi.string().optional(),
    })
  ),
  insurance: Joi.array().items(
    Joi.object({
      provider: Joi.string().required(),
      policyNumber: Joi.string().required(),
      expiry: Joi.date().required(),
      coverageAmount: Joi.number().optional(),
    })
  ),
});

export const leadCaptureSchema = Joi.object({
  user_name: Joi.string().min(2).max(100).optional(),
  user_email: Joi.string().email().optional(),
  user_phone: Joi.string()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .optional(),
  category: Joi.string().required(),
  zip: Joi.string()
    .pattern(/^\d{5}$/)
    .required(),
  project_summary: Joi.string().max(1000).optional(),
  selected_provider: Joi.string().uuid().optional(),
  consent_at: Joi.date().optional(),
});

export const appointmentSchema = Joi.object({
  lead_id: Joi.string().uuid().required(),
  provider_id: Joi.string().uuid().required(),
  start_time: Joi.date().required(),
  end_time: Joi.date().required(),
  visit_type: Joi.string().valid('OnSite', 'Virtual').required(),
  address: Joi.string().when('visit_type', {
    is: 'OnSite',
    then: Joi.required(),
    otherwise: Joi.optional(),
  }),
});

export const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
});

export const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .required()
    .messages({
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    }),
  provider_org_id: Joi.string().uuid().optional(),
  role: Joi.string().valid('Owner', 'Admin', 'Dispatcher', 'Tech').required(),
});

export const findProsSchema = Joi.object({
  category: Joi.string().required(),
  zip: Joi.string()
    .pattern(/^\d{5}$/)
    .required(),
  urgency: Joi.string().valid('emergency', 'standard').optional(),
});

export const fetchTimeslotsSchema = Joi.object({
  providerId: Joi.string().uuid().required(),
  startDate: Joi.date().required(),
  days: Joi.number().integer().min(1).max(14).default(7),
  visitType: Joi.string().valid('OnSite', 'Virtual').required(),
  zip: Joi.string()
    .pattern(/^\d{5}$/)
    .optional(),
});

// Provider schemas
export const updateProviderSchema = Joi.object({
  name: Joi.string().min(2).max(200).optional(),
  categories: Joi.array().items(Joi.string()).optional(),
  service_areas: Joi.array().items(Joi.string()).optional(),
  licenses: Joi.array().items(
    Joi.object({
      type: Joi.string().required(),
      number: Joi.string().required(),
      expiry: Joi.date().required(),
      state: Joi.string().optional(),
    })
  ).optional(),
  insurance: Joi.array().items(
    Joi.object({
      provider: Joi.string().required(),
      policyNumber: Joi.string().required(),
      expiry: Joi.date().required(),
      coverageAmount: Joi.number().optional(),
    })
  ).optional(),
});

export const updateTerritoriesSchema = Joi.object({
  territories: Joi.array().items(Joi.string().uuid()).required(),
});

// Lead schemas
export const updateLeadStatusSchema = Joi.object({
  status: Joi.string().valid('New', 'Contacted', 'Quoted', 'Scheduled', 'InProgress', 'Completed', 'Lost').required(),
});

export const updateLeadSchema = Joi.object({
  user_name: Joi.string().min(2).max(100).optional(),
  user_email: Joi.string().email().optional(),
  user_phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
  project_summary: Joi.string().max(1000).optional(),
});

export const addLeadNoteSchema = Joi.object({
  note: Joi.string().max(1000).required(),
});

// Appointment schemas
export const updateAppointmentSchema = Joi.object({
  start_time: Joi.date().optional(),
  end_time: Joi.date().optional(),
  visit_type: Joi.string().valid('OnSite', 'Virtual').optional(),
  address: Joi.string().optional(),
  notes: Joi.string().max(1000).optional(),
});

export const assignTechnicianSchema = Joi.object({
  techId: Joi.string().uuid().required(),
});

export const sendNotificationSchema = Joi.object({
  type: Joi.string().valid('on_my_way', 'running_late', 'rescheduled').required(),
  message: Joi.string().max(500).optional(),
});

// User schemas
export const updateProfileSchema = Joi.object({
  email: Joi.string().email().optional(),
  name: Joi.string().min(2).max(100).optional(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
});

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string()
    .min(8)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .required()
    .messages({
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    }),
});

export const updatePreferencesSchema = Joi.object({
  email: Joi.boolean().optional(),
  sms: Joi.boolean().optional(),
  webhookUrl: Joi.string().uri().allow('').optional(),
});

export function validateSchema<T>(schema: Joi.ObjectSchema, data: unknown): T {
  const { error, value } = schema.validate(data, { abortEarly: false });

  if (error) {
    const messages = error.details.map((detail) => detail.message).join(', ');
    throw new Error(`Validation error: ${messages}`);
  }

  return value as T;
}
