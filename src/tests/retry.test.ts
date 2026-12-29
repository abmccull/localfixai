import { withRetry, CircuitBreaker } from '../utils/retry';

describe('withRetry', () => {
  it('returns the result of a successful call', async () => {
    await expect(withRetry(async () => 42, { maxAttempts: 2, initialDelayMs: 1 })).resolves.toBe(42);
  });

  it('retries retryable errors and eventually succeeds', async () => {
    let attempts = 0;
    const result = await withRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          const error = new Error('temporary') as Error & { code: string };
          error.code = 'ETIMEDOUT';
          throw error;
        }
        return 'ok';
      },
      { maxAttempts: 3, initialDelayMs: 1, maxDelayMs: 2 }
    );

    expect(result).toBe('ok');
    expect(attempts).toBe(3);
  });

  it('does not retry non-retryable errors', async () => {
    let attempts = 0;
    await expect(
      withRetry(
        async () => {
          attempts += 1;
          throw new Error('fatal');
        },
        { maxAttempts: 3, initialDelayMs: 1 }
      )
    ).rejects.toThrow('fatal');
    expect(attempts).toBe(1);
  });
});

describe('CircuitBreaker', () => {
  it('opens after the failure threshold and later half-opens', async () => {
    const breaker = new CircuitBreaker(2, 1000, 10);

    await expect(breaker.execute(async () => Promise.reject(new Error('fail')))).rejects.toThrow(
      'fail'
    );
    await expect(breaker.execute(async () => Promise.reject(new Error('fail')))).rejects.toThrow(
      'fail'
    );
    expect(breaker.getState()).toBe('OPEN');

    await expect(breaker.execute(async () => 'nope')).rejects.toThrow('Circuit breaker is OPEN');

    await new Promise((resolve) => setTimeout(resolve, 15));
    await expect(breaker.execute(async () => 'recovered')).resolves.toBe('recovered');
    expect(breaker.getState()).toBe('CLOSED');
  });
});
