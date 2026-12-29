import pool from '../src/config/database';
import redisClient from '../src/config/redis';

afterAll(async () => {
  await Promise.allSettled([pool.close(), redisClient.close()]);
});
