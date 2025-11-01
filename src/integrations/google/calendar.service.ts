import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import config from '../../config';
import logger from '../../utils/logger';
import { withRetry, CircuitBreaker } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';
import { DateTime } from 'luxon';

interface FreeBusyQuery {
  timeMin: Date;
  timeMax: Date;
  timeZone: string;
  items: Array<{ id: string }>;
}

interface FreeBusyPeriod {
  start: string;
  end: string;
}

interface FreeBusyResult {
  calendarId: string;
  busy: FreeBusyPeriod[];
  errors?: Array<{
    domain: string;
    reason: string;
  }>;
}

interface TimeSlot {
  start: Date;
  end: Date;
}

interface OAuth2Tokens {
  access_token: string;
  refresh_token?: string;
  expiry_date?: number;
  token_type?: string;
  scope?: string;
}

export class GoogleCalendarService {
  private oauth2Client: OAuth2Client;
  private circuitBreaker: CircuitBreaker;

  constructor() {
    if (!config.google.calendar.clientId || !config.google.calendar.clientSecret) {
      throw new Error('Google Calendar credentials are not configured');
    }

    this.oauth2Client = new google.auth.OAuth2(
      config.google.calendar.clientId,
      config.google.calendar.clientSecret,
      config.google.calendar.redirectUri
    );

    this.circuitBreaker = new CircuitBreaker(5, 60000, 30000);

    logger.info('Google Calendar Service initialized');
  }

  generateAuthUrl(state?: string): string {
    const scopes = [
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/calendar.events',
    ];

    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
      state: state,
    });

    logger.info({
      service: 'GoogleCalendar',
      method: 'generateAuthUrl',
      msg: 'Generated OAuth URL'
    });

    return authUrl;
  }

  async exchangeCodeForTokens(code: string): Promise<OAuth2Tokens> {
    if (!code) {
      throw new ValidationError('Authorization code is required');
    }

    const logContext = {
      service: 'GoogleCalendar',
      method: 'exchangeCodeForTokens'
    };

    logger.info({ ...logContext, msg: 'Exchanging code for tokens' });

    try {
      const { tokens } = await this.oauth2Client.getToken(code);

      logger.info({
        ...logContext,
        msg: 'Tokens obtained successfully',
        hasRefreshToken: !!tokens.refresh_token
      });

      return tokens as OAuth2Tokens;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError(
        'GoogleCalendar',
        'Failed to exchange authorization code',
        error
      );
    }
  }

  async refreshAccessToken(refreshToken: string): Promise<OAuth2Tokens> {
    if (!refreshToken) {
      throw new ValidationError('Refresh token is required');
    }

    const logContext = {
      service: 'GoogleCalendar',
      method: 'refreshAccessToken'
    };

    logger.info({ ...logContext, msg: 'Refreshing access token' });

    try {
      this.oauth2Client.setCredentials({
        refresh_token: refreshToken
      });

      const { credentials } = await this.oauth2Client.refreshAccessToken();

      logger.info({ ...logContext, msg: 'Access token refreshed' });

      return credentials as OAuth2Tokens;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError(
        'GoogleCalendar',
        'Failed to refresh access token',
        error
      );
    }
  }

  async queryFreeBusy(
    calendarIds: string[],
    timeMin: Date,
    timeMax: Date,
    timeZone: string,
    accessToken: string
  ): Promise<Map<string, FreeBusyPeriod[]>> {
    if (!calendarIds || calendarIds.length === 0) {
      throw new ValidationError('At least one calendar ID is required');
    }

    const logContext = {
      service: 'GoogleCalendar',
      method: 'queryFreeBusy',
      calendarCount: calendarIds.length,
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString()
    };

    logger.info({ ...logContext, msg: 'Querying FreeBusy' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          this.oauth2Client.setCredentials({
            access_token: accessToken
          });

          const calendar = google.calendar({
            version: 'v3',
            auth: this.oauth2Client
          });

          const response = await calendar.freebusy.query({
            requestBody: {
              timeMin: timeMin.toISOString(),
              timeMax: timeMax.toISOString(),
              timeZone: timeZone,
              items: calendarIds.map(id => ({ id })),
            },
          });

          const calendars = response.data.calendars || {};
          const result = new Map<string, FreeBusyPeriod[]>();

          for (const calendarId of calendarIds) {
            const calendarData = calendars[calendarId];

            if (calendarData?.errors) {
              logger.warn({
                ...logContext,
                calendarId,
                errors: calendarData.errors
              });
              result.set(calendarId, []);
            } else {
              result.set(calendarId, calendarData?.busy || []);
            }
          }

          logger.info({
            ...logContext,
            msg: 'FreeBusy query completed',
            results: calendarIds.length
          });

          return result;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async getAvailableSlots(
    calendarId: string,
    startDate: Date,
    endDate: Date,
    slotDurationMinutes: number,
    timeZone: string,
    accessToken: string,
    workingHours?: { start: string; end: string }
  ): Promise<TimeSlot[]> {
    const busyPeriodsMap = await this.queryFreeBusy(
      [calendarId],
      startDate,
      endDate,
      timeZone,
      accessToken
    );

    const busyPeriods = busyPeriodsMap.get(calendarId) || [];

    const availableSlots: TimeSlot[] = [];
    const slotDuration = slotDurationMinutes * 60 * 1000;

    const defaultWorkingHours = workingHours || { start: '08:00', end: '18:00' };

    let current = DateTime.fromJSDate(startDate, { zone: timeZone });
    const end = DateTime.fromJSDate(endDate, { zone: timeZone });

    while (current < end) {
      const dayStart = current.set({
        hour: parseInt(defaultWorkingHours.start.split(':')[0]),
        minute: parseInt(defaultWorkingHours.start.split(':')[1]),
        second: 0,
        millisecond: 0
      });

      const dayEnd = current.set({
        hour: parseInt(defaultWorkingHours.end.split(':')[0]),
        minute: parseInt(defaultWorkingHours.end.split(':')[1]),
        second: 0,
        millisecond: 0
      });

      let slotStart = dayStart;

      while (slotStart.plus({ milliseconds: slotDuration }) <= dayEnd) {
        const slotEnd = slotStart.plus({ milliseconds: slotDuration });

        const isSlotFree = !busyPeriods.some(busy => {
          const busyStart = DateTime.fromISO(busy.start, { zone: timeZone });
          const busyEnd = DateTime.fromISO(busy.end, { zone: timeZone });

          return (slotStart >= busyStart && slotStart < busyEnd) ||
                 (slotEnd > busyStart && slotEnd <= busyEnd) ||
                 (slotStart <= busyStart && slotEnd >= busyEnd);
        });

        if (isSlotFree) {
          availableSlots.push({
            start: slotStart.toJSDate(),
            end: slotEnd.toJSDate(),
          });
        }

        slotStart = slotStart.plus({ milliseconds: slotDuration });
      }

      current = current.plus({ days: 1 });
    }

    logger.info({
      service: 'GoogleCalendar',
      method: 'getAvailableSlots',
      calendarId,
      availableSlots: availableSlots.length
    });

    return availableSlots;
  }

  async createEvent(
    calendarId: string,
    summary: string,
    description: string,
    startTime: Date,
    endTime: Date,
    timeZone: string,
    accessToken: string,
    attendeeEmail?: string
  ): Promise<string> {
    const logContext = {
      service: 'GoogleCalendar',
      method: 'createEvent',
      calendarId,
      summary
    };

    logger.info({ ...logContext, msg: 'Creating calendar event' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          this.oauth2Client.setCredentials({
            access_token: accessToken
          });

          const calendar = google.calendar({
            version: 'v3',
            auth: this.oauth2Client
          });

          const event: any = {
            summary,
            description,
            start: {
              dateTime: startTime.toISOString(),
              timeZone,
            },
            end: {
              dateTime: endTime.toISOString(),
              timeZone,
            },
            reminders: {
              useDefault: false,
              overrides: [
                { method: 'email', minutes: 24 * 60 },
                { method: 'popup', minutes: 60 },
              ],
            },
          };

          if (attendeeEmail) {
            event.attendees = [{ email: attendeeEmail }];
          }

          const response = await calendar.events.insert({
            calendarId,
            requestBody: event,
            sendUpdates: 'all',
          });

          const eventId = response.data.id || '';

          logger.info({
            ...logContext,
            msg: 'Event created',
            eventId
          });

          return eventId;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async updateEvent(
    calendarId: string,
    eventId: string,
    updates: {
      startTime?: Date;
      endTime?: Date;
      summary?: string;
      description?: string;
    },
    timeZone: string,
    accessToken: string
  ): Promise<void> {
    const logContext = {
      service: 'GoogleCalendar',
      method: 'updateEvent',
      calendarId,
      eventId
    };

    logger.info({ ...logContext, msg: 'Updating calendar event' });

    try {
      await this.circuitBreaker.execute(async () => {
        await withRetry(async () => {
          this.oauth2Client.setCredentials({
            access_token: accessToken
          });

          const calendar = google.calendar({
            version: 'v3',
            auth: this.oauth2Client
          });

          const event: any = {};

          if (updates.summary) event.summary = updates.summary;
          if (updates.description) event.description = updates.description;
          if (updates.startTime) {
            event.start = {
              dateTime: updates.startTime.toISOString(),
              timeZone,
            };
          }
          if (updates.endTime) {
            event.end = {
              dateTime: updates.endTime.toISOString(),
              timeZone,
            };
          }

          await calendar.events.patch({
            calendarId,
            eventId,
            requestBody: event,
            sendUpdates: 'all',
          });

          logger.info({ ...logContext, msg: 'Event updated' });
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  async deleteEvent(
    calendarId: string,
    eventId: string,
    accessToken: string
  ): Promise<void> {
    const logContext = {
      service: 'GoogleCalendar',
      method: 'deleteEvent',
      calendarId,
      eventId
    };

    logger.info({ ...logContext, msg: 'Deleting calendar event' });

    try {
      await this.circuitBreaker.execute(async () => {
        await withRetry(async () => {
          this.oauth2Client.setCredentials({
            access_token: accessToken
          });

          const calendar = google.calendar({
            version: 'v3',
            auth: this.oauth2Client
          });

          await calendar.events.delete({
            calendarId,
            eventId,
            sendUpdates: 'all',
          });

          logger.info({ ...logContext, msg: 'Event deleted' });
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  getCircuitBreakerState(): string {
    return this.circuitBreaker.getState();
  }
}

export const googleCalendarService = new GoogleCalendarService();
