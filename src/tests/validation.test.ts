import {
  validate,
  findProsSchema,
  captureLeadSchema,
  createAppointmentSchema,
  fetchTimeslotsSchema,
  sanitizeString,
  sanitizePhone,
  sanitizeEmail,
  isFutureDate,
} from '../utils/validation';
import { ValidationError } from '../utils/errors';

describe('MCP validation schemas', () => {
  describe('findProsSchema', () => {
    it('accepts a supported category and 5-digit ZIP', () => {
      const value = validate<{ category: string; zip: string }>(findProsSchema, {
        category: 'Plumbing',
        zip: '84101',
      });
      expect(value.category).toBe('plumbing');
      expect(value.zip).toBe('84101');
    });

    it('rejects an unknown category', () => {
      expect(() => validate(findProsSchema, { category: 'landscaping', zip: '84101' })).toThrow(
        ValidationError
      );
    });

    it('rejects a malformed ZIP', () => {
      expect(() => validate(findProsSchema, { category: 'hvac', zip: '8410' })).toThrow(
        ValidationError
      );
    });
  });

  describe('fetchTimeslotsSchema', () => {
    const valid = {
      providerId: '123e4567-e89b-42d3-a456-426614174000',
      startDate: '2026-12-30',
      days: 7,
      visitType: 'OnSite',
      zip: '84101',
    };

    it('accepts a complete timeslot query', () => {
      expect(validate(fetchTimeslotsSchema, valid)).toMatchObject({
        ...valid,
        startDate: '2026-12-30T00:00:00.000Z',
      });
    });

    it('rejects a day range outside 7-14', () => {
      expect(() => validate(fetchTimeslotsSchema, { ...valid, days: 3 })).toThrow(ValidationError);
    });
  });

  describe('captureLeadSchema', () => {
    const valid = {
      userName: 'Jane Doe',
      userEmail: 'Jane@Example.com',
      userPhone: '+18015550100',
      category: 'electrical',
      zip: '84101',
      projectSummary: 'Replace panel',
      consent: true,
      selectedProviderId: '123e4567-e89b-42d3-a456-426614174000',
    };

    it('normalizes email and requires consent', () => {
      const value = validate<{ userEmail: string }>(captureLeadSchema, valid);
      expect(value.userEmail).toBe('jane@example.com');
    });

    it('rejects missing consent', () => {
      expect(() => validate(captureLeadSchema, { ...valid, consent: false })).toThrow(
        ValidationError
      );
    });
  });

  describe('createAppointmentSchema', () => {
    const valid = {
      leadId: '123e4567-e89b-42d3-a456-426614174000',
      slotId: 'slot_20261230_1',
      visitType: 'OnSite',
      address: '123 Main St',
      sourceSelection: 'primary',
    };

    it('requires an address for on-site visits', () => {
      const { address: _address, ...withoutAddress } = valid;
      expect(() => validate(createAppointmentSchema, withoutAddress)).toThrow(ValidationError);
    });

    it('allows virtual visits without an address', () => {
      const value = validate(createAppointmentSchema, {
        ...valid,
        visitType: 'Virtual',
        address: undefined,
      });
      expect(value).toMatchObject({ visitType: 'Virtual' });
    });
  });
});

describe('sanitizers', () => {
  it('strips tags and control characters', () => {
    expect(sanitizeString('  <script>alert(1)</script>  ')).toBe('scriptalert(1)/script');
  });

  it('normalizes US phone numbers to E.164', () => {
    expect(sanitizePhone('(801) 555-0100')).toBe('8015550100');
    expect(sanitizePhone('18015550100')).toBe('+18015550100');
  });

  it('lowercases and trims email addresses', () => {
    expect(sanitizeEmail('  Jane@Example.COM ')).toBe('jane@example.com');
  });

  it('detects future dates', () => {
    expect(isFutureDate('2999-01-01')).toBe(true);
    expect(isFutureDate('2000-01-01')).toBe(false);
  });
});
