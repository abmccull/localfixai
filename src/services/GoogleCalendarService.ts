import { google } from 'googleapis';
import { config } from '../config';
import { logger } from '../utils/logger';
import { TimeSlot } from '../types';
import { addMinutes, parseISO, format } from 'date-fns';

export class GoogleCalendarService {
  private oauth2Client: any;

  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      config.google.calendar.clientId,
      config.google.calendar.clientSecret,
      config.google.calendar.redirectUri
    );
  }

  /**
   * Set credentials for OAuth2 client
   */
  setCredentials(tokens: any) {
    this.oauth2Client.setCredentials(tokens);
  }

  /**
   * Get FreeBusy information for a provider's calendar
   */
  async getFreeBusy(
    calendarId: string,
    timeMin: string,
    timeMax: string,
    tokens: any
  ): Promise<Array<{ start: string; end: string }>> {
    this.setCredentials(tokens);

    const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

    try {
      const response = await calendar.freebusy.query({
        requestBody: {
          timeMin,
          timeMax,
          items: [{ id: calendarId }],
        },
      });

      const busySlots = (response.data.calendars?.[calendarId]?.busy || [])
        .filter((slot): slot is { start: string; end: string } => Boolean(slot.start && slot.end))
        .map((slot) => ({ start: slot.start, end: slot.end }));

      logger.debug('Retrieved FreeBusy data', {
        calendarId,
        busySlotCount: busySlots.length,
      });

      return busySlots;
    } catch (error) {
      logger.error('Error fetching FreeBusy data', {
        calendarId,
        error,
      });
      throw error;
    }
  }

  /**
   * Generate available time slots based on FreeBusy data
   */
  generateAvailableSlots(
    startDate: Date,
    endDate: Date,
    busySlots: Array<{ start: string; end: string }>,
    slotDurations: number[], // e.g., [30, 60]
    workingHours: { start: number; end: number } = { start: 8, end: 18 },
    bufferMinutes: number = 15
  ): TimeSlot[] {
    const availableSlots: TimeSlot[] = [];

    // Generate all possible slots
    const currentDate = new Date(startDate);
    let slotIdCounter = 1;

    while (currentDate < endDate) {
      const dayOfWeek = currentDate.getDay();

      // Skip weekends (0 = Sunday, 6 = Saturday)
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        currentDate.setDate(currentDate.getDate() + 1);
        currentDate.setHours(workingHours.start, 0, 0, 0);
        continue;
      }

      // Set to start of working hours
      if (currentDate.getHours() < workingHours.start) {
        currentDate.setHours(workingHours.start, 0, 0, 0);
      }

      // Generate slots for each duration
      for (const duration of slotDurations) {
        const slotStart = new Date(currentDate);
        const slotEnd = addMinutes(slotStart, duration);

        // Check if slot is within working hours
        if (slotEnd.getHours() >= workingHours.end) {
          break;
        }

        // Check if slot is in the future
        if (slotStart <= new Date()) {
          continue;
        }

        // Check if slot conflicts with busy periods (including buffer)
        const hasConflict = busySlots.some((busy) => {
          const busyStart = addMinutes(parseISO(busy.start), -bufferMinutes);
          const busyEnd = addMinutes(parseISO(busy.end), bufferMinutes);

          return (
            (slotStart >= busyStart && slotStart < busyEnd) ||
            (slotEnd > busyStart && slotEnd <= busyEnd) ||
            (slotStart <= busyStart && slotEnd >= busyEnd)
          );
        });

        if (!hasConflict) {
          availableSlots.push({
            slotId: `slot_${format(slotStart, 'yyyyMMdd')}_${slotIdCounter++}`,
            startTime: slotStart.toISOString(),
            endTime: slotEnd.toISOString(),
            durationMins: duration,
            available: true,
          });
        }
      }

      // Move to next slot increment (30 minutes)
      currentDate.setMinutes(currentDate.getMinutes() + 30);

      // Move to next day if past working hours
      if (currentDate.getHours() >= workingHours.end) {
        currentDate.setDate(currentDate.getDate() + 1);
        currentDate.setHours(workingHours.start, 0, 0, 0);
      }
    }

    return availableSlots;
  }

  /**
   * Create a calendar event (for confirmed appointments)
   */
  async createEvent(
    calendarId: string,
    event: {
      summary: string;
      description: string;
      start: string;
      end: string;
      attendees?: string[];
      location?: string;
    },
    tokens: any
  ): Promise<string> {
    this.setCredentials(tokens);

    const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

    try {
      const response = await calendar.events.insert({
        calendarId,
        requestBody: {
          summary: event.summary,
          description: event.description,
          start: {
            dateTime: event.start,
            timeZone: 'America/Denver', // Salt Lake City
          },
          end: {
            dateTime: event.end,
            timeZone: 'America/Denver',
          },
          attendees: event.attendees?.map((email) => ({ email })),
          location: event.location,
          reminders: {
            useDefault: false,
            overrides: [
              { method: 'email', minutes: 1440 }, // 24 hours
              { method: 'popup', minutes: 60 }, // 1 hour
            ],
          },
        },
      });

      logger.info('Created calendar event', {
        eventId: response.data.id,
        calendarId,
      });

      return response.data.id || '';
    } catch (error) {
      logger.error('Error creating calendar event', {
        calendarId,
        event,
        error,
      });
      throw error;
    }
  }

  /**
   * Generate ICS link for calendar event
   */
  generateIcsLink(appointment: {
    startTime: Date;
    endTime: Date;
    title: string;
    description: string;
    location?: string;
  }): string {
    const start = format(appointment.startTime, "yyyyMMdd'T'HHmmss");
    const end = format(appointment.endTime, "yyyyMMdd'T'HHmmss");

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//LocalFix.ai//Appointment//EN',
      'BEGIN:VEVENT',
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${appointment.title}`,
      `DESCRIPTION:${appointment.description}`,
      appointment.location ? `LOCATION:${appointment.location}` : '',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ]
      .filter(Boolean)
      .join('\r\n');

    // In production, upload to S3 and return URL
    // For now, return a data URL
    const base64 = Buffer.from(icsContent).toString('base64');
    return `data:text/calendar;base64,${base64}`;
  }
}
