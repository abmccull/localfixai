import { GoogleCalendarService } from '../services/GoogleCalendarService';

describe('GoogleCalendarService.generateAvailableSlots', () => {
  const service = new GoogleCalendarService();

  it('skips weekends and busy periods', () => {
    // Monday 2027-01-04 through Tuesday 2027-01-05 (must be in the future)
    const start = new Date('2027-01-04T08:00:00');
    const end = new Date('2027-01-05T18:00:00');
    const busy = [
      {
        start: new Date('2027-01-04T10:00:00').toISOString(),
        end: new Date('2027-01-04T11:00:00').toISOString(),
      },
    ];

    const slots = service.generateAvailableSlots(start, end, busy, [60], { start: 8, end: 12 }, 0);

    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((slot) => slot.available)).toBe(true);
    const mondayBusyHour = slots.filter((slot) => {
      const startTime = new Date(slot.startTime as string);
      return startTime.getFullYear() === 2027 && startTime.getMonth() === 0 && startTime.getDate() === 4 && startTime.getHours() === 10;
    });
    expect(mondayBusyHour).toHaveLength(0);
  });

  it('returns no slots when the range is only a weekend', () => {
    const start = new Date('2027-01-02T08:00:00'); // Saturday
    const end = new Date('2027-01-03T18:00:00'); // Sunday
    const slots = service.generateAvailableSlots(start, end, [], [30], { start: 8, end: 18 }, 0);
    expect(slots).toEqual([]);
  });

  it('builds a data-URL ICS payload', () => {
    const ics = service.generateIcsLink({
      startTime: new Date('2026-12-30T16:00:00Z'),
      endTime: new Date('2026-12-30T17:00:00Z'),
      title: 'Plumbing visit',
      description: 'Kitchen leak',
      location: 'Salt Lake City',
    });

    expect(ics.startsWith('data:text/calendar;base64,')).toBe(true);
    const decoded = Buffer.from(ics.split(',')[1], 'base64').toString('utf8');
    expect(decoded).toContain('BEGIN:VCALENDAR');
    expect(decoded).toContain('SUMMARY:Plumbing visit');
    expect(decoded).toContain('LOCATION:Salt Lake City');
  });
});
