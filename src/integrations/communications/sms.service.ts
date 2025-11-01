import twilio from 'twilio';
import config from '../../config';
import logger from '../../utils/logger';
import { withRetry, CircuitBreaker } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';

interface SMSParams {
  to: string;
  message: string;
  scheduledTime?: Date;
}

export class SMSService {
  private client: twilio.Twilio;
  private circuitBreaker: CircuitBreaker;
  private fromPhone: string;

  constructor() {
    if (!config.communications.twilio.accountSid || !config.communications.twilio.authToken) {
      throw new Error('Twilio credentials are not configured');
    }

    if (!config.communications.twilio.fromPhone) {
      throw new Error('Twilio from phone number is not configured');
    }

    this.client = twilio(
      config.communications.twilio.accountSid,
      config.communications.twilio.authToken
    );

    this.fromPhone = config.communications.twilio.fromPhone;
    this.circuitBreaker = new CircuitBreaker(5, 60000, 30000);

    logger.info('SMS Service initialized');
  }

  async sendSMS(params: SMSParams): Promise<string> {
    if (!params.to) {
      throw new ValidationError('Recipient phone number is required');
    }

    if (!params.message) {
      throw new ValidationError('Message is required');
    }

    const normalizedPhone = this.normalizePhoneNumber(params.to);

    const logContext = {
      service: 'Twilio',
      method: 'sendSMS',
      to: normalizedPhone,
      messageLength: params.message.length
    };

    logger.info({ ...logContext, msg: 'Sending SMS' });

    try {
      return await this.circuitBreaker.execute(async () => {
        return await withRetry(async () => {
          const messageParams: any = {
            body: params.message,
            from: this.fromPhone,
            to: normalizedPhone,
          };

          if (params.scheduledTime) {
            messageParams.sendAt = params.scheduledTime;
            messageParams.scheduleType = 'fixed';
          }

          const message = await this.client.messages.create(messageParams);

          logger.info({
            ...logContext,
            msg: 'SMS sent successfully',
            messageSid: message.sid,
            status: message.status
          });

          return message.sid;
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
          onRetry: (error, attempt) => {
            logger.warn({
              ...logContext,
              msg: 'Retrying SMS send',
              attempt,
              error: error.message
            });
          }
        });
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Twilio', 'Failed to send SMS', error);
    }
  }

  async send24HourReminder(
    phone: string,
    data: {
      customerName: string;
      providerName: string;
      appointmentDate: string;
      appointmentTime: string;
    }
  ): Promise<string> {
    const message = `Hi ${data.customerName}, reminder: You have an appointment tomorrow with ${data.providerName} at ${data.appointmentTime}. Reply HELP for support.`;

    const messageSid = await this.sendSMS({
      to: phone,
      message,
    });

    logger.info({
      service: 'Twilio',
      method: 'send24HourReminder',
      to: phone,
      provider: data.providerName,
      messageSid
    });

    return messageSid;
  }

  async send1HourReminder(
    phone: string,
    data: {
      customerName: string;
      providerName: string;
      appointmentTime: string;
    }
  ): Promise<string> {
    const message = `Hi ${data.customerName}, your appointment with ${data.providerName} starts in 1 hour at ${data.appointmentTime}. The technician will arrive shortly.`;

    const messageSid = await this.sendSMS({
      to: phone,
      message,
    });

    logger.info({
      service: 'Twilio',
      method: 'send1HourReminder',
      to: phone,
      provider: data.providerName,
      messageSid
    });

    return messageSid;
  }

  async sendOnMyWayNotification(
    phone: string,
    data: {
      customerName: string;
      technicianName: string;
      estimatedArrival: string;
    }
  ): Promise<string> {
    const message = `Hi ${data.customerName}, ${data.technicianName} is on the way! Estimated arrival: ${data.estimatedArrival}. Thank you for choosing LocalFix!`;

    const messageSid = await this.sendSMS({
      to: phone,
      message,
    });

    logger.info({
      service: 'Twilio',
      method: 'sendOnMyWayNotification',
      to: phone,
      technician: data.technicianName,
      messageSid
    });

    return messageSid;
  }

  async sendCriticalAlert(
    phone: string,
    data: {
      recipientName: string;
      alertMessage: string;
    }
  ): Promise<string> {
    const message = `ALERT - ${data.recipientName}: ${data.alertMessage}`;

    const messageSid = await this.sendSMS({
      to: phone,
      message,
    });

    logger.info({
      service: 'Twilio',
      method: 'sendCriticalAlert',
      to: phone,
      messageSid
    });

    return messageSid;
  }

  async sendAppointmentConfirmationRequest(
    phone: string,
    data: {
      providerName: string;
      customerName: string;
      serviceName: string;
      appointmentTime: string;
      confirmationLink: string;
    }
  ): Promise<string> {
    const message = `New appointment request! Customer: ${data.customerName}, Service: ${data.serviceName}, Time: ${data.appointmentTime}. Confirm: ${data.confirmationLink}`;

    const messageSid = await this.sendSMS({
      to: phone,
      message,
    });

    logger.info({
      service: 'Twilio',
      method: 'sendAppointmentConfirmationRequest',
      to: phone,
      customer: data.customerName,
      messageSid
    });

    return messageSid;
  }

  async getMessageStatus(messageSid: string): Promise<{
    status: string;
    errorCode?: number;
    errorMessage?: string;
  }> {
    const logContext = {
      service: 'Twilio',
      method: 'getMessageStatus',
      messageSid
    };

    try {
      const message = await this.client.messages(messageSid).fetch();

      logger.info({
        ...logContext,
        status: message.status
      });

      return {
        status: message.status,
        errorCode: message.errorCode || undefined,
        errorMessage: message.errorMessage || undefined,
      };
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('Twilio', 'Failed to get message status', error);
    }
  }

  private normalizePhoneNumber(phone: string): string {
    let normalized = phone.replace(/[^\d+]/g, '');

    if (!normalized.startsWith('+')) {
      if (normalized.startsWith('1') && normalized.length === 11) {
        normalized = '+' + normalized;
      } else if (normalized.length === 10) {
        normalized = '+1' + normalized;
      } else {
        normalized = '+1' + normalized;
      }
    }

    return normalized;
  }

  validatePhoneNumber(phone: string): boolean {
    const normalized = this.normalizePhoneNumber(phone);
    const phoneRegex = /^\+1\d{10}$/;
    return phoneRegex.test(normalized);
  }

  getCircuitBreakerState(): string {
    return this.circuitBreaker.getState();
  }
}

export const smsService = new SMSService();
