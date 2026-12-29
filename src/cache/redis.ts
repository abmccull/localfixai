import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { CachedSlot, ProviderEligibilityCache } from '../types';

class RedisCache {
  private client: Redis;
  private static instance: RedisCache;

  private constructor() {
    this.client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      retryStrategy: (times) => {
        if (config.server.nodeEnv === 'test') {
          return null;
        }
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      lazyConnect: config.server.nodeEnv === 'test',
    });

    this.client.on('connect', () => {
      logger.info('Redis client connected');
    });

    this.client.on('error', (err) => {
      logger.error('Redis client error', err);
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });
  }

  public static getInstance(): RedisCache {
    if (!RedisCache.instance) {
      RedisCache.instance = new RedisCache();
    }
    return RedisCache.instance;
  }

  /**
   * Generic get method with JSON parsing
   */
  public async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error('Redis GET error', { key, error });
      return null;
    }
  }

  /**
   * Generic set method with JSON stringification
   */
  public async set(
    key: string,
    value: any,
    ttlSeconds?: number
  ): Promise<boolean> {
    try {
      const stringValue = JSON.stringify(value);
      if (ttlSeconds) {
        await this.client.setex(key, ttlSeconds, stringValue);
      } else {
        await this.client.set(key, stringValue);
      }
      return true;
    } catch (error) {
      logger.error('Redis SET error', { key, error });
      return false;
    }
  }

  /**
   * Delete a key
   */
  public async delete(key: string): Promise<boolean> {
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      logger.error('Redis DELETE error', { key, error });
      return false;
    }
  }

  /**
   * Check if key exists
   */
  public async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Redis EXISTS error', { key, error });
      return false;
    }
  }

  /**
   * Set expiration on a key
   */
  public async expire(key: string, ttlSeconds: number): Promise<boolean> {
    try {
      await this.client.expire(key, ttlSeconds);
      return true;
    } catch (error) {
      logger.error('Redis EXPIRE error', { key, error });
      return false;
    }
  }

  /**
   * Get TTL of a key
   */
  public async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      logger.error('Redis TTL error', { key, error });
      return -1;
    }
  }

  /**
   * Cache provider eligibility with TTL (1 hour)
   */
  public async cacheProviderEligibility(
    providerId: string,
    eligible: boolean,
    reason?: string
  ): Promise<void> {
    const key = `provider:eligibility:${providerId}`;
    const data: ProviderEligibilityCache = {
      providerId,
      eligible,
      reason,
      cachedAt: Date.now(),
      ttl: 3600, // 1 hour
    };
    await this.set(key, data, 3600);
  }

  /**
   * Get cached provider eligibility
   */
  public async getProviderEligibility(
    providerId: string
  ): Promise<ProviderEligibilityCache | null> {
    const key = `provider:eligibility:${providerId}`;
    return await this.get<ProviderEligibilityCache>(key);
  }

  /**
   * Cache timeslots for a provider with TTL (5 minutes)
   */
  public async cacheTimeslots(
    providerId: string,
    startDate: string,
    slots: CachedSlot[]
  ): Promise<void> {
    const key = `provider:slots:${providerId}:${startDate}`;
    await this.set(key, slots, 300); // 5 minutes
  }

  /**
   * Get cached timeslots
   */
  public async getTimeslots(
    providerId: string,
    startDate: string
  ): Promise<CachedSlot[] | null> {
    const key = `provider:slots:${providerId}:${startDate}`;
    return await this.get<CachedSlot[]>(key);
  }

  /**
   * Create a soft hold on a time slot
   */
  public async createSoftHold(
    slotId: string,
    providerId: string,
    leadId: string,
    startTime: string,
    endTime: string,
    durationMinutes: number = 30
  ): Promise<boolean> {
    const key = `slot:hold:${slotId}`;
    const data: CachedSlot = {
      slotId,
      providerId,
      startTime,
      endTime,
      holdExpiry: new Date(Date.now() + durationMinutes * 60000).toISOString(),
      holdLeadId: leadId,
    };

    // Use NX to ensure atomicity - only set if key doesn't exist
    const result = await this.client.set(
      key,
      JSON.stringify(data),
      'EX',
      durationMinutes * 60,
      'NX'
    );

    return result === 'OK';
  }

  /**
   * Check if a slot is held
   */
  public async isSlotHeld(slotId: string): Promise<boolean> {
    const key = `slot:hold:${slotId}`;
    return await this.exists(key);
  }

  /**
   * Get slot hold information
   */
  public async getSlotHold(slotId: string): Promise<CachedSlot | null> {
    const key = `slot:hold:${slotId}`;
    return await this.get<CachedSlot>(key);
  }

  /**
   * Release a soft hold (for cancellation or timeout)
   */
  public async releaseSoftHold(slotId: string): Promise<boolean> {
    const key = `slot:hold:${slotId}`;
    return await this.delete(key);
  }

  /**
   * Get all held slots for a provider
   */
  public async getProviderHeldSlots(providerId: string): Promise<CachedSlot[]> {
    try {
      const pattern = `slot:hold:*`;
      const keys = await this.client.keys(pattern);
      const slots: CachedSlot[] = [];

      for (const key of keys) {
        const slot = await this.get<CachedSlot>(key);
        if (slot && slot.providerId === providerId) {
          slots.push(slot);
        }
      }

      return slots;
    } catch (error) {
      logger.error('Error getting provider held slots', { providerId, error });
      return [];
    }
  }

  /**
   * Cache find_pros results
   */
  public async cacheFindProsResults(
    category: string,
    zip: string,
    providers: any[],
    ttlSeconds: number = 300
  ): Promise<void> {
    const key = `find_pros:${category}:${zip}`;
    await this.set(key, providers, ttlSeconds);
  }

  /**
   * Get cached find_pros results
   */
  public async getFindProsResults(
    category: string,
    zip: string
  ): Promise<any[] | null> {
    const key = `find_pros:${category}:${zip}`;
    return await this.get<any[]>(key);
  }

  /**
   * Increment rate limit counter
   */
  public async incrementRateLimit(
    identifier: string,
    windowSeconds: number = 60
  ): Promise<number> {
    const key = `ratelimit:${identifier}`;
    const multi = this.client.multi();
    multi.incr(key);
    multi.expire(key, windowSeconds);
    const results = await multi.exec();
    return results?.[0]?.[1] as number || 0;
  }

  /**
   * Health check
   */
  public async healthCheck(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis health check failed', error);
      return false;
    }
  }

  /**
   * Flush all data (use with caution!)
   */
  public async flushAll(): Promise<void> {
    if (config.env !== 'production') {
      await this.client.flushall();
      logger.warn('Redis cache flushed');
    }
  }

  /**
   * Close connection
   */
  public async close(): Promise<void> {
    await this.client.quit();
    logger.info('Redis connection closed');
  }
}

export const cache = RedisCache.getInstance();
