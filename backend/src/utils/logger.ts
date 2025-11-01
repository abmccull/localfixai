import winston from 'winston';
import path from 'path';

const logLevel = process.env.LOG_LEVEL || 'info';
const logFormat = process.env.LOG_FORMAT || 'json';

const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.metadata(),
  logFormat === 'json'
    ? winston.format.json()
    : winston.format.printf(({ level, message, timestamp, metadata }) => {
        const meta = Object.keys(metadata as object).length ? JSON.stringify(metadata) : '';
        return `${timestamp} [${level.toUpperCase()}]: ${message} ${meta}`;
      })
);

const logger = winston.createLogger({
  level: logLevel,
  format: customFormat,
  defaultMeta: { service: 'localfix-backend' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, metadata }) => {
          const meta = Object.keys(metadata as object).length ? JSON.stringify(metadata, null, 2) : '';
          return `${timestamp} [${level}]: ${message} ${meta}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'exceptions.log'),
    }),
  ],
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(process.cwd(), 'logs', 'rejections.log'),
    }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.debug('Logger initialized in development mode');
}

export default logger;
