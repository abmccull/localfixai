import { db } from '../database/connection';
import { cache } from '../cache/redis';

jest.setTimeout(10000);

afterAll(async () => {
  const closers: Array<Promise<unknown>> = [];
  if (typeof db.close === 'function') {
    closers.push(db.close());
  }
  if (typeof cache.close === 'function') {
    closers.push(cache.close());
  }
  await Promise.allSettled(closers);
});
