import {
  AppError,
  ValidationError,
  NotFoundError,
  ConflictError,
  UnauthorizedError,
} from '../utils/errors';

describe('error classes', () => {
  it('sets operational metadata on AppError', () => {
    const error = new AppError('boom', 503, true, 'UNAVAILABLE', { retry: true });
    expect(error.statusCode).toBe(503);
    expect(error.code).toBe('UNAVAILABLE');
    expect(error.details).toEqual({ retry: true });
    expect(error.isOperational).toBe(true);
  });

  it('maps domain errors to HTTP status codes', () => {
    expect(new ValidationError('bad input', { field: 'zip' }).statusCode).toBe(400);
    expect(new NotFoundError('missing').statusCode).toBe(404);
    expect(new ConflictError('held').statusCode).toBe(409);
    expect(new UnauthorizedError().statusCode).toBe(401);
  });
});
