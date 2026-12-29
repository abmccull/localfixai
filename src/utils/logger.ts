import pino from 'pino';
import config from '../config';

const logger = pino({
  level: config.logging.level,
  transport: config.server.nodeEnv === 'development' ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname',
    },
  } : undefined,
  base: {
    env: config.server.nodeEnv,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => {
      return { level: label };
    },
  },
  redact: {
    paths: [
      'password',
      'token',
      'apiKey',
      'secret',
      '*.password',
      '*.token',
      '*.apiKey',
      '*.secret',
      'user_email',
      'user_phone',
      'stripe_customer_id',
    ],
    remove: true,
  },
});

export default logger;
export { logger };

export function createChildLogger(context: Record<string, unknown>) {
  return logger.child(context);
}
