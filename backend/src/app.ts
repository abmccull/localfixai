import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'express-async-errors';
import dotenv from 'dotenv';

import routes from './routes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger, sanitizeBody } from './middleware/requestLogger';
import logger from './utils/logger';

dotenv.config();

class App {
  public app: Application;

  constructor() {
    this.app = express();
    this.configureMiddleware();
    this.configureRoutes();
    this.configureErrorHandling();
  }

  private configureMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
    }));

    // CORS configuration
    const corsOptions = {
      origin: (process.env.CORS_ORIGIN || 'http://localhost:3001').split(','),
      credentials: process.env.CORS_CREDENTIALS === 'true',
      optionsSuccessStatus: 200,
    };
    this.app.use(cors(corsOptions));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
      max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
      message: 'Too many requests from this IP, please try again later',
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use('/api/', limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use(requestLogger);
    this.app.use(sanitizeBody);

    // Trust proxy (for rate limiting and IP detection behind load balancers)
    this.app.set('trust proxy', 1);

    logger.info('Middleware configured');
  }

  private configureRoutes(): void {
    const apiVersion = process.env.API_VERSION || 'v1';
    this.app.use(`/api/${apiVersion}`, routes);

    // Root route
    this.app.get('/', (_req, res) => {
      res.status(200).json({
        name: 'LocalFix.ai API',
        status: 'running',
        version: apiVersion,
        documentation: `/api/${apiVersion}`,
      });
    });

    logger.info('Routes configured');
  }

  private configureErrorHandling(): void {
    // 404 handler (must be after all other routes)
    this.app.use(notFoundHandler);

    // Global error handler (must be last)
    this.app.use(errorHandler);

    logger.info('Error handling configured');
  }

  public getApp(): Application {
    return this.app;
  }
}

export default new App().getApp();
