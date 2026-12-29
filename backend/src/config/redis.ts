import Redis, { RedisOptions } from 'ioredis';
import dotenv from 'dotenv';
import logger from '../utils/logger';

dotenv.config();

const redisOptions: RedisOptions = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0', 10),
  retryStrategy: (times: number) => {
    if (process.env.NODE_ENV === 'test') {
      return null;
    }
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: process.env.NODE_ENV === 'test',
};

if (process.env.REDIS_TLS_ENABLED === 'true') {
  redisOptions.tls = {};
}

class RedisClient {
  private client: Redis;

  constructor() {
    this.client = new Redis(redisOptions);
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      logger.info('Redis connection established');
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });

    this.client.on('error', (err) => {
      logger.error('Redis error', { error: err.message });
    });

    this.client.on('close', () => {
      logger.warn('Redis connection closed');
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis reconnecting...');
    });
  }

  public async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (error) {
      logger.error('Redis GET error', { key, error });
      throw error;
    }
  }

  public async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    try {
      if (ttlSeconds) {
        await this.client.setex(key, ttlSeconds, value);
      } else {
        await this.client.set(key, value);
      }
    } catch (error) {
      logger.error('Redis SET error', { key, error });
      throw error;
    }
  }

  public async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error('Redis DEL error', { key, error });
      throw error;
    }
  }

  public async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Redis EXISTS error', { key, error });
      throw error;
    }
  }

  public async setWithExpiry(key: string, value: string, expiryMs: number): Promise<void> {
    try {
      await this.client.set(key, value, 'PX', expiryMs);
    } catch (error) {
      logger.error('Redis SET with expiry error', { key, error });
      throw error;
    }
  }

  public async getJson<T>(key: string): Promise<T | null> {
    try {
      const data = await this.client.get(key);
      return data ? (JSON.parse(data) as T) : null;
    } catch (error) {
      logger.error('Redis GET JSON error', { key, error });
      throw error;
    }
  }

  public async setJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.set(key, serialized, ttlSeconds);
    } catch (error) {
      logger.error('Redis SET JSON error', { key, error });
      throw error;
    }
  }

  public async acquireLock(key: string, ttlSeconds: number = 30): Promise<boolean> {
    try {
      const result = await this.client.set(key, '1', 'EX', ttlSeconds, 'NX');
      return result === 'OK';
    } catch (error) {
      logger.error('Redis acquire lock error', { key, error });
      throw error;
    }
  }

  public async releaseLock(key: string): Promise<void> {
    await this.del(key);
  }

  public getClient(): Redis {
    return this.client;
  }

  public async testConnection(): Promise<boolean> {
    try {
      await this.client.ping();
      logger.info('Redis connection successful');
      return true;
    } catch (error) {
      logger.error('Redis connection failed', { error });
      return false;
    }
  }

  public async close(): Promise<void> {
    try {
      await this.client.quit();
      logger.info('Redis connection closed');
    } catch (error) {
      logger.error('Error closing Redis connection', { error });
      throw error;
    }
  }
}

export default new RedisClient();
