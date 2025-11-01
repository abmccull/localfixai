import sgMail from '@sendgrid/mail';
import config from '../../config';
import logger from '../../utils/logger';
import { withRetry, CircuitBreaker } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';

interface EmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  templateId?: string;
  dynamicTemplateData?: Record<string, any>;
  attachments?: Array<{
    content: string;
    filename: string;
    type: string;
    disposition: string;
  }>;
}

interface AppointmentEmailData {
  customerName: string;
  providerName: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  address?: string;
  visitType: 'OnSite' | 'Virtual';
  providerPhone: string;
  icsContent?: string;
}

export class EmailService {
  private circuitBreaker: CircuitBreaker;

  constructor() {
    if (!config.communications.sendgrid.apiKey) {
      throw new Error('SendGrid API key is not configured');
    }

    sgMail.setApiKey(config.communications.sendgrid.apiKey);
    this.circuitBreaker = new CircuitBreaker(5, 60000, 30000);

    logger.info('Email Service initialized');
  }

  async sendEmail(params: EmailParams): Promise<void> {
    if (!params.to) {
      throw new ValidationError('Recipient email is required');
    }

    const logContext = {
      service: 'SendGrid',
      method: 'sendEmail',
      to: params.to,
      subject: params.subject
    };

    logger.info({ ...logContext, msg: 'Sending email' });

    try {
      await this.circuitBreaker.execute(async () => {
        await withRetry(async () => {
          const msg: any = {
            to: params.to,
            from: config.communications.sendgrid.fromEmail,
            replyTo: config.communications.sendgrid.fromEmail,
          };

          if (params.templateId) {
            msg.templateId = params.templateId;
            msg.dynamicTemplateData = params.dynamicTemplateData || {};
          } else {
            msg.subject = params.subject;
            msg.html = params.html;
            msg.text = params.text || this.stripHtml(params.html);
          }

          if (params.attachments) {
            msg.attachments = params.attachments;
          }

          await sgMail.send(msg);

          logger.info({
            ...logContext,
            msg: 'Email sent successfully'
          });
        }, {
          maxAttempts: 3,
          initialDelayMs: 1000,
          onRetry: (error, attempt) => {
            logger.warn({
              ...logContext,
              msg: 'Retrying email send',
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
      throw new ExternalServiceError('SendGrid', 'Failed to send email', error);
    }
  }

  async sendAppointmentConfirmation(
    email: string,
    data: AppointmentEmailData
  ): Promise<void> {
    const html = this.generateAppointmentConfirmationHtml(data);

    const attachments = data.icsContent ? [{
      content: Buffer.from(data.icsContent).toString('base64'),
      filename: 'appointment.ics',
      type: 'text/calendar',
      disposition: 'attachment'
    }] : undefined;

    await this.sendEmail({
      to: email,
      subject: `Appointment Confirmation - ${data.serviceName}`,
      html,
      attachments,
    });

    logger.info({
      service: 'SendGrid',
      method: 'sendAppointmentConfirmation',
      to: email,
      provider: data.providerName
    });
  }

  async send24HourReminder(
    email: string,
    data: AppointmentEmailData
  ): Promise<void> {
    const html = this.generate24HourReminderHtml(data);

    await this.sendEmail({
      to: email,
      subject: `Reminder: Your appointment tomorrow with ${data.providerName}`,
      html,
    });

    logger.info({
      service: 'SendGrid',
      method: 'send24HourReminder',
      to: email,
      provider: data.providerName
    });
  }

  async send1HourReminder(
    email: string,
    data: AppointmentEmailData
  ): Promise<void> {
    const html = this.generate1HourReminderHtml(data);

    await this.sendEmail({
      to: email,
      subject: `Reminder: Your appointment in 1 hour with ${data.providerName}`,
      html,
    });

    logger.info({
      service: 'SendGrid',
      method: 'send1HourReminder',
      to: email,
      provider: data.providerName
    });
  }

  async sendProviderLeadNotification(
    email: string,
    leadData: {
      customerName: string;
      serviceName: string;
      appointmentTime: string;
      address?: string;
      phoneNumber?: string;
      projectSummary?: string;
    }
  ): Promise<void> {
    const html = this.generateProviderLeadHtml(leadData);

    await this.sendEmail({
      to: email,
      subject: `New Lead: ${leadData.serviceName} - ${leadData.customerName}`,
      html,
    });

    logger.info({
      service: 'SendGrid',
      method: 'sendProviderLeadNotification',
      to: email,
      customer: leadData.customerName
    });
  }

  async sendComplianceExpiryWarning(
    email: string,
    data: {
      providerName: string;
      documentType: 'license' | 'insurance';
      expiryDate: string;
      daysUntilExpiry: number;
    }
  ): Promise<void> {
    const html = this.generateComplianceWarningHtml(data);

    await this.sendEmail({
      to: email,
      subject: `Action Required: ${data.documentType} expiring in ${data.daysUntilExpiry} days`,
      html,
    });

    logger.info({
      service: 'SendGrid',
      method: 'sendComplianceExpiryWarning',
      to: email,
      documentType: data.documentType,
      daysUntilExpiry: data.daysUntilExpiry
    });
  }

  private generateAppointmentConfirmationHtml(data: AppointmentEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; }
            .details { background-color: white; padding: 15px; margin: 15px 0; border-radius: 8px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 6px; margin: 10px 0; }
            .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Appointment Confirmed!</h1>
            </div>
            <div class="content">
              <p>Hi ${data.customerName},</p>
              <p>Your appointment has been confirmed with ${data.providerName}.</p>
              <div class="details">
                <h3>Appointment Details</h3>
                <p><strong>Service:</strong> ${data.serviceName}</p>
                <p><strong>Date:</strong> ${data.appointmentDate}</p>
                <p><strong>Time:</strong> ${data.appointmentTime}</p>
                <p><strong>Type:</strong> ${data.visitType}</p>
                ${data.address ? `<p><strong>Address:</strong> ${data.address}</p>` : ''}
                <p><strong>Provider Phone:</strong> ${data.providerPhone}</p>
              </div>
              <p>You will receive reminders 24 hours and 1 hour before your appointment.</p>
              <p>If you need to reschedule or cancel, please contact us as soon as possible.</p>
            </div>
            <div class="footer">
              <p>© ${new Date().getFullYear()} LocalFix.ai. All rights reserved.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private generate24HourReminderHtml(data: AppointmentEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #f59e0b; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; }
            .details { background-color: white; padding: 15px; margin: 15px 0; border-radius: 8px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Appointment Reminder</h1>
            </div>
            <div class="content">
              <p>Hi ${data.customerName},</p>
              <p>This is a reminder that you have an appointment tomorrow with ${data.providerName}.</p>
              <div class="details">
                <p><strong>Service:</strong> ${data.serviceName}</p>
                <p><strong>Date:</strong> ${data.appointmentDate}</p>
                <p><strong>Time:</strong> ${data.appointmentTime}</p>
                ${data.address ? `<p><strong>Address:</strong> ${data.address}</p>` : ''}
              </div>
              <p>Looking forward to serving you!</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private generate1HourReminderHtml(data: AppointmentEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #dc2626; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Appointment Starting Soon!</h1>
            </div>
            <div class="content">
              <p>Hi ${data.customerName},</p>
              <p>Your appointment with ${data.providerName} is starting in 1 hour.</p>
              <p><strong>Time:</strong> ${data.appointmentTime}</p>
              ${data.address ? `<p><strong>Address:</strong> ${data.address}</p>` : ''}
              <p>The technician will be on their way shortly.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private generateProviderLeadHtml(data: any): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #10b981; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; }
            .details { background-color: white; padding: 15px; margin: 15px 0; border-radius: 8px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>New Lead Received!</h1>
            </div>
            <div class="content">
              <p>You have a new lead request.</p>
              <div class="details">
                <p><strong>Customer:</strong> ${data.customerName}</p>
                <p><strong>Service:</strong> ${data.serviceName}</p>
                <p><strong>Appointment Time:</strong> ${data.appointmentTime}</p>
                ${data.address ? `<p><strong>Address:</strong> ${data.address}</p>` : ''}
                ${data.phoneNumber ? `<p><strong>Phone:</strong> ${data.phoneNumber}</p>` : ''}
                ${data.projectSummary ? `<p><strong>Details:</strong> ${data.projectSummary}</p>` : ''}
              </div>
              <p>Please log in to your dashboard to confirm or reschedule this appointment.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private generateComplianceWarningHtml(data: any): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #dc2626; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; }
            .warning { background-color: #fef2f2; border-left: 4px solid #dc2626; padding: 15px; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Action Required: Document Expiring</h1>
            </div>
            <div class="content">
              <p>Hi ${data.providerName},</p>
              <div class="warning">
                <p><strong>Your ${data.documentType} is expiring in ${data.daysUntilExpiry} days!</strong></p>
                <p>Expiry Date: ${data.expiryDate}</p>
              </div>
              <p>Please upload an updated document to maintain your active status and continue receiving leads.</p>
              <p>Log in to your dashboard to update your compliance documents.</p>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '').trim();
  }

  getCircuitBreakerState(): string {
    return this.circuitBreaker.getState();
  }
}

export const emailService = new EmailService();
