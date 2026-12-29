export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public isOperational: boolean = true,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, true, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found', details?: unknown) {
    super(message, 404, true, 'NOT_FOUND', details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized', details?: unknown) {
    super(message, 401, true, 'UNAUTHORIZED', details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden', details?: unknown) {
    super(message, 403, true, 'FORBIDDEN', details);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource conflict', details?: unknown) {
    super(message, 409, true, 'CONFLICT', details);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', details?: unknown) {
    super(message, 429, true, 'RATE_LIMIT_EXCEEDED', details);
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    public service: string,
    message: string,
    public originalError?: unknown
  ) {
    super(
      `External service error (${service}): ${message}`,
      502,
      true,
      'EXTERNAL_SERVICE_ERROR'
    );
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, originalError?: { stack?: string }) {
    super(`Database error: ${message}`, 500, false, 'DATABASE_ERROR');
    this.stack = originalError?.stack || this.stack;
  }
}
