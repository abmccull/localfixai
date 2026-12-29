import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface Config {
  server: {
    nodeEnv: string;
    port: number;
    apiVersion: string;
  };
  database: {
    url: string;
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
    pool: {
      min: number;
      max: number;
    };
  };
  redis: {
    url: string;
    host: string;
    port: number;
    password: string;
    db: number;
  };
  openai: {
    apiKey: string;
    model: string;
    maxTokens: number;
  };
  google: {
    places: {
      apiKey: string;
    };
    calendar: {
      clientId: string;
      clientSecret: string;
      redirectUri: string;
    };
  };
  stripe: {
    secretKey: string;
    publishableKey: string;
    webhookSecret: string;
  };
  aws: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    s3: {
      bucket: string;
    };
  };
  jwt: {
    secret: string;
    expiresIn: string;
    refreshExpiresIn: string;
  };
  app: {
    softHoldDurationMinutes: number;
    emergencySlaMinutes: number;
    standardSlaMinutes: number;
    maxProvidersPerCategory: number;
    minGoogleRating: number;
    minReviewCount: number;
    slotRenderTimeoutMs: number;
  };
  communications: {
    sendgrid: {
      apiKey: string;
      fromEmail: string;
    };
    twilio: {
      accountSid: string;
      authToken: string;
      fromPhone: string;
    };
  };
  logging: {
    level: string;
    enableRequestLogging: boolean;
  };
  cors: {
    origin: string[];
    credentials: boolean;
  };
  rateLimit: {
    windowMs: number;
    maxRequests: number;
  };
}

const baseConfig: Config = {
  server: {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000', 10),
    apiVersion: process.env.API_VERSION || 'v1',
  },
  database: {
    url: process.env.DATABASE_URL || '',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'localfix_db',
    user: process.env.DB_USER || 'localfix_user',
    password: process.env.DB_PASSWORD || '',
    pool: {
      min: parseInt(process.env.DB_POOL_MIN || '2', 10),
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
    },
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '4096', 10),
  },
  google: {
    places: {
      apiKey: process.env.GOOGLE_PLACES_API_KEY || '',
    },
    calendar: {
      clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI || '',
    },
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    region: process.env.AWS_REGION || 'us-west-2',
    s3: {
      bucket: process.env.AWS_S3_BUCKET || 'localfix-documents',
    },
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  app: {
    softHoldDurationMinutes: parseInt(process.env.SOFT_HOLD_DURATION_MINUTES || '30', 10),
    emergencySlaMinutes: parseInt(process.env.EMERGENCY_SLA_MINUTES || '15', 10),
    standardSlaMinutes: parseInt(process.env.STANDARD_SLA_MINUTES || '120', 10),
    maxProvidersPerCategory: parseInt(process.env.MAX_PROVIDERS_PER_CATEGORY || '2', 10),
    minGoogleRating: parseFloat(process.env.MIN_GOOGLE_RATING || '4.0'),
    minReviewCount: parseInt(process.env.MIN_REVIEW_COUNT || '30', 10),
    slotRenderTimeoutMs: parseInt(process.env.SLOT_RENDER_TIMEOUT_MS || '500', 10),
  },
  communications: {
    sendgrid: {
      apiKey: process.env.SENDGRID_API_KEY || '',
      fromEmail: process.env.SENDGRID_FROM_EMAIL || 'noreply@localfix.ai',
    },
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || '',
      authToken: process.env.TWILIO_AUTH_TOKEN || '',
      fromPhone: process.env.TWILIO_FROM_PHONE || '',
    },
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    enableRequestLogging: process.env.ENABLE_REQUEST_LOGGING === 'true',
  },
  cors: {
    origin: (process.env.CORS_ORIGIN || 'http://localhost:3000').split(','),
    credentials: process.env.CORS_CREDENTIALS === 'true',
  },
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  },
};

const config = {
  ...baseConfig,
  port: baseConfig.server.port,
  env: baseConfig.server.nodeEnv,
  apiVersion: baseConfig.server.apiVersion,
  database: {
    ...baseConfig.database,
    poolMin: baseConfig.database.pool.min,
    poolMax: baseConfig.database.pool.max,
  },
};

// Validation
const validateConfig = (): void => {
  const warnings: string[] = [];

  if (!config.database.url) warnings.push('DATABASE_URL');
  if (!config.redis.url) warnings.push('REDIS_URL');
  if (!config.jwt.secret) warnings.push('JWT_SECRET');
  if (!config.google.places.apiKey) warnings.push('GOOGLE_PLACES_API_KEY');
  if (!config.stripe.secretKey) warnings.push('STRIPE_SECRET_KEY');
  if (!config.aws.accessKeyId) warnings.push('AWS_ACCESS_KEY_ID');
  if (!config.communications.sendgrid.apiKey) warnings.push('SENDGRID_API_KEY');
  if (!config.communications.twilio.accountSid) warnings.push('TWILIO_ACCOUNT_SID');

  if (warnings.length > 0) {
    console.warn('Warning: The following configuration values are not set:', warnings.join(', '));
    console.warn('Some features may not work correctly without these configurations.');
  }
};

validateConfig();

export default config;
export { config };
