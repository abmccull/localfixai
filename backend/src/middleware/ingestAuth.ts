import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../utils/errors';

export function authenticateIngest(req: Request, _res: Response, next: NextFunction): void {
  const expected = process.env.EVENT_INGEST_API_KEY;
  const provided = req.header('x-api-key');

  if (!expected) {
    throw new UnauthorizedError('Event ingestion is not configured');
  }

  if (!provided || provided !== expected) {
    throw new UnauthorizedError('Invalid event ingestion API key');
  }

  next();
}
