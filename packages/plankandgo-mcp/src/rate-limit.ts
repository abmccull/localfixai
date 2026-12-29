import { RateLimitError } from "./errors.js";

export type RateLimitBucket = "read" | "write";

export interface RateLimiterOptions {
  windowMs: number;
  readLimit: number;
  writeLimit: number;
  now?: () => number;
}

interface WindowState {
  timestamps: number[];
}

export class RateLimiter {
  private readonly windowMs: number;
  private readonly readLimit: number;
  private readonly writeLimit: number;
  private readonly now: () => number;
  private readonly windows = new Map<string, WindowState>();

  constructor(options: RateLimiterOptions) {
    this.windowMs = options.windowMs;
    this.readLimit = options.readLimit;
    this.writeLimit = options.writeLimit;
    this.now = options.now ?? Date.now;
  }

  consume(bucket: RateLimitBucket, key = "stdio"): void {
    const limit = bucket === "read" ? this.readLimit : this.writeLimit;
    const mapKey = `${bucket}:${key}`;
    const current = this.now();
    const windowStart = current - this.windowMs;
    const state = this.windows.get(mapKey) ?? { timestamps: [] };
    state.timestamps = state.timestamps.filter((ts) => ts > windowStart);

    if (state.timestamps.length >= limit) {
      const oldest = state.timestamps[0] ?? current;
      const retryAfterMs = Math.max(oldest + this.windowMs - current, 1);
      this.windows.set(mapKey, state);
      throw new RateLimitError(
        `Rate limit exceeded for ${bucket} tools. Retry in ${Math.ceil(retryAfterMs / 1000)}s.`,
        retryAfterMs
      );
    }

    state.timestamps.push(current);
    this.windows.set(mapKey, state);
  }

  reset(): void {
    this.windows.clear();
  }
}

export function createRateLimiterFromEnv(
  env: NodeJS.ProcessEnv = process.env
): RateLimiter {
  return new RateLimiter({
    windowMs: parsePositiveInt(env.PLANKANDGO_RATE_LIMIT_WINDOW_MS, 60_000),
    readLimit: parsePositiveInt(env.PLANKANDGO_READ_RATE_LIMIT, 60),
    writeLimit: parsePositiveInt(env.PLANKANDGO_WRITE_RATE_LIMIT, 10),
  });
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}
