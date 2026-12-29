export class PlankAndGoError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(message: string, code: string, details?: unknown) {
    super(message);
    this.name = "PlankAndGoError";
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends PlankAndGoError {
  constructor(message: string, details?: unknown) {
    super(message, "VALIDATION_ERROR", details);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends PlankAndGoError {
  constructor(message: string, details?: unknown) {
    super(message, "NOT_FOUND", details);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends PlankAndGoError {
  constructor(message: string, details?: unknown) {
    super(message, "CONFLICT", details);
    this.name = "ConflictError";
  }
}

export class RateLimitError extends PlankAndGoError {
  readonly retryAfterMs: number;

  constructor(message: string, retryAfterMs: number) {
    super(message, "RATE_LIMITED", { retryAfterMs });
    this.name = "RateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class AdapterConfigError extends PlankAndGoError {
  constructor(message: string) {
    super(message, "ADAPTER_CONFIG");
    this.name = "AdapterConfigError";
  }
}
