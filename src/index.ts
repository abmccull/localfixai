import { createApp } from './app';
import { config } from './config';
import { logger } from './utils/logger';
import { db } from './database/connection';
import { cache } from './cache/redis';
import { LeadRepository } from './repositories/LeadRepository';

const startServer = async () => {
  try {
    // Test database connection
    const dbHealthy = await db.healthCheck();
    if (!dbHealthy) {
      throw new Error('Database health check failed');
    }
    logger.info('Database connection established');

    // Test Redis connection
    const cacheHealthy = await cache.healthCheck();
    if (!cacheHealthy) {
      throw new Error('Redis health check failed');
    }
    logger.info('Redis connection established');

    // Create Express app
    const app = createApp();

    // Start server
    const server = app.listen(config.port, () => {
      logger.info(`Server started successfully`, {
        port: config.port,
        env: config.env,
        nodeVersion: process.version,
      });
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} received, starting graceful shutdown`);

      server.close(async () => {
        logger.info('HTTP server closed');

        try {
          await db.close();
          logger.info('Database connections closed');

          await cache.close();
          logger.info('Redis connections closed');

          logger.info('Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('Error during graceful shutdown', error);
          process.exit(1);
        }
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Setup periodic cleanup job for expired holds
    const leadRepo = new LeadRepository();
    setInterval(
      async () => {
        try {
          const cleaned = await leadRepo.cleanupExpiredHolds();
          if (cleaned > 0) {
            logger.info(`Cleaned up ${cleaned} expired soft holds`);
          }
        } catch (error) {
          logger.error('Error during cleanup job', error);
        }
      },
      5 * 60 * 1000
    ); // Run every 5 minutes

    logger.info('Cleanup job scheduled');
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
};

startServer();
