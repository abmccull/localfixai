import { describe, expect, it } from "vitest";
import { RateLimitError } from "../src/errors.js";
import { RateLimiter } from "../src/rate-limit.js";

describe("RateLimiter", () => {
  it("allows requests under the limit and then blocks", () => {
    let now = 1_000;
    const limiter = new RateLimiter({
      windowMs: 1_000,
      readLimit: 2,
      writeLimit: 1,
      now: () => now,
    });

    limiter.consume("read");
    limiter.consume("read");
    expect(() => limiter.consume("read")).toThrow(RateLimitError);

    limiter.consume("write");
    expect(() => limiter.consume("write")).toThrow(RateLimitError);
  });

  it("resets after the window elapses", () => {
    let now = 1_000;
    const limiter = new RateLimiter({
      windowMs: 1_000,
      readLimit: 1,
      writeLimit: 1,
      now: () => now,
    });

    limiter.consume("read");
    now = 2_001;
    expect(() => limiter.consume("read")).not.toThrow();
  });
});
