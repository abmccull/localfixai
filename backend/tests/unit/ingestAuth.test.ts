import { authenticateIngest } from '../../src/middleware/ingestAuth';
import { UnauthorizedError } from '../../src/utils/errors';

describe('authenticateIngest', () => {
  const next = jest.fn();

  beforeEach(() => {
    next.mockReset();
    process.env.EVENT_INGEST_API_KEY = 'test-event-ingest-key';
  });

  it('accepts a matching API key', () => {
    const req = { header: () => 'test-event-ingest-key' } as never;
    authenticateIngest(req, {} as never, next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects a missing or wrong API key', () => {
    const req = { header: () => 'wrong' } as never;
    expect(() => authenticateIngest(req, {} as never, next)).toThrow(UnauthorizedError);
  });
});
