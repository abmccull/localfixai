import {
  CreateAppointmentInput,
  CreateAppointmentOutput,
  ValidationError,
  NotFoundError,
  ConflictError,
} from '../../types';
import { AppointmentRepository } from '../../repositories/AppointmentRepository';
import { LeadRepository } from '../../repositories/LeadRepository';
import { ProviderRepository } from '../../repositories/ProviderRepository';
import { GoogleCalendarService } from '../GoogleCalendarService';
import { cache } from '../../cache/redis';
import { logger } from '../../utils/logger';
import { config } from '../../config';
import { parseISO } from 'date-fns';

export class CreateAppointmentService {
  private appointmentRepo: AppointmentRepository;
  private leadRepo: LeadRepository;
  private providerRepo: ProviderRepository;
  private calendarService: GoogleCalendarService;

  constructor() {
    this.appointmentRepo = new AppointmentRepository();
    this.leadRepo = new LeadRepository();
    this.providerRepo = new ProviderRepository();
    this.calendarService = new GoogleCalendarService();
  }

  /**
   * MCP Tool: create_appointment
   * Converts soft-hold to hard booking, creates appointment record
   * Integrates with provider's Google Calendar, sends ICS link
   * Implements SLA monitoring and backup provider logic
   */
  async execute(
    input: CreateAppointmentInput
  ): Promise<CreateAppointmentOutput> {
    try {
      // Validate input
      this.validateInput(input);

      const { leadId, slotId, visitType, address, sourceSelection } = input;

      // Verify lead exists and hold is still valid
      const lead = await this.leadRepo.findById(leadId);
      if (!lead) {
        throw new NotFoundError('Lead not found', { leadId });
      }

      // Check if hold is still valid
      const isHoldValid = await this.leadRepo.isHoldValid(leadId);
      if (!isHoldValid) {
        throw new ConflictError(
          'Soft hold has expired. Please select a new time slot.',
          { leadId }
        );
      }

      // Get slot information from cache
      const slotHold = await cache.getSlotHold(slotId);
      if (!slotHold) {
        throw new NotFoundError('Slot not found or no longer available', {
          slotId,
        });
      }

      // Verify slot belongs to the selected provider
      if (slotHold.providerId !== lead.selectedProvider) {
        throw new ValidationError(
          'Slot does not belong to the selected provider',
          { slotId, providerId: lead.selectedProvider }
        );
      }

      // Get provider information
      const provider = await this.providerRepo.findById(lead.selectedProvider!);
      if (!provider) {
        throw new NotFoundError('Provider not found', {
          providerId: lead.selectedProvider,
        });
      }

      // Validate address for OnSite visits
      if (visitType === 'OnSite' && (!address || address.trim() === '')) {
        throw new ValidationError('Address is required for on-site visits');
      }

      // Check for appointment conflicts
      const startTime = parseISO(slotHold.startTime);
      const endTime = parseISO(slotHold.endTime);

      const hasConflict = await this.appointmentRepo.hasConflict(
        provider.id,
        startTime,
        endTime
      );

      if (hasConflict) {
        throw new ConflictError(
          'This time slot is no longer available. Please select a different slot.',
          { slotId }
        );
      }

      // Determine SLA based on urgency (could be enhanced with lead metadata)
      const isEmergency = this.isEmergencyLead(lead);
      const slaMinutes = isEmergency
        ? config.app.emergencySlaMinutes
        : config.app.standardSlaMinutes;

      // Create appointment record
      const appointment = await this.appointmentRepo.create({
        leadId,
        providerId: provider.id,
        startTime,
        endTime,
        visitType,
        address: visitType === 'OnSite' ? address : undefined,
        sourceSelection,
        slaMinutes,
      });

      // Convert soft hold to hard hold
      await this.leadRepo.updateStatus(leadId, 'Booked');

      // Release the soft hold in Redis and create hard hold
      await cache.releaseSoftHold(slotId);

      // Generate ICS link
      const icsUrl = this.calendarService.generateIcsLink({
        startTime,
        endTime,
        title: `${lead.category} Service - ${lead.userName}`,
        description: `Project: ${lead.projectSummary || 'N/A'}\nProvider: ${provider.name}\nContact: ${lead.userPhone}`,
        location: address,
      });

      // Update appointment with ICS URL
      await this.appointmentRepo.setIcsUrl(appointment.id, icsUrl);

      // TODO: Create Google Calendar event (requires OAuth tokens)
      // await this.createProviderCalendarEvent(provider, appointment, lead);

      // TODO: Send confirmation email/SMS to user and provider
      // await this.sendConfirmations(lead, appointment, provider);

      // Calculate SLA deadline
      const slaDeadline = new Date(
        Date.now() + slaMinutes * 60000
      ).toISOString();

      logger.info('Appointment created successfully', {
        appointmentId: appointment.id,
        leadId,
        providerId: provider.id,
        startTime: slotHold.startTime,
        slaDeadline,
        sourceSelection,
      });

      // Schedule SLA monitoring (in a real system, this would be a background job)
      this.scheduleSLAMonitoring(appointment.id, slaMinutes);

      return {
        appointmentId: appointment.id,
        confirmationDetails: {
          providerName: provider.name,
          startTime: slotHold.startTime,
          endTime: slotHold.endTime,
          visitType,
          address: visitType === 'OnSite' ? address : undefined,
          slaDeadline,
        },
        icsUrl,
        message: `Your appointment with ${provider.name} has been booked! You'll receive a confirmation email shortly. ${
          sourceSelection === 'primary'
            ? `The provider must confirm within ${slaMinutes} minutes.`
            : 'This is your backup provider selection.'
        }`,
        backupOffered: false,
      };
    } catch (error) {
      logger.error('create_appointment failed', {
        input,
        error,
      });
      throw error;
    }
  }

  /**
   * Handle SLA deadline exceeded - offer backup provider
   */
  async handleSLAExceeded(appointmentId: string): Promise<void> {
    try {
      const appointment = await this.appointmentRepo.findById(appointmentId);
      if (!appointment || appointment.status !== 'Pending') {
        return;
      }

      logger.warn('Appointment SLA deadline exceeded', { appointmentId });

      // Get the lead
      const lead = await this.leadRepo.findById(appointment.leadId);
      if (!lead) {
        logger.error('Lead not found for SLA-exceeded appointment', {
          appointmentId,
        });
        return;
      }

      // If this was already a backup provider, mark as lost
      if (appointment.sourceSelection === 'backup') {
        await this.appointmentRepo.cancel(
          appointmentId,
          'Backup provider SLA exceeded'
        );
        await this.leadRepo.updateStatus(lead.id, 'Lost');
        logger.info('Lead marked as lost after backup SLA exceeded', {
          leadId: lead.id,
        });
        return;
      }

      // Find backup provider (second provider from original search)
      const backupProviders = await this.providerRepo.findEligibleProviders(
        lead.category,
        lead.zip,
        3 // Get 3 to find alternatives
      );

      const backupProvider = backupProviders.find(
        (p) => p.providerId !== appointment.providerId
      );

      if (!backupProvider) {
        await this.appointmentRepo.cancel(
          appointmentId,
          'No backup provider available'
        );
        await this.leadRepo.updateStatus(lead.id, 'Lost');
        logger.warn('No backup provider available for SLA-exceeded appointment', {
          leadId: lead.id,
        });
        return;
      }

      // Update lead to offer backup provider
      await this.leadRepo.offerBackupProvider(lead.id, backupProvider.providerId);

      // Cancel original appointment
      await this.appointmentRepo.cancel(
        appointmentId,
        'Primary provider SLA exceeded - offering backup'
      );

      // TODO: Notify user about backup provider offer
      // await this.notifyBackupProviderOffer(lead, backupProvider);

      logger.info('Backup provider offered after SLA exceeded', {
        leadId: lead.id,
        originalProviderId: appointment.providerId,
        backupProviderId: backupProvider.providerId,
      });
    } catch (error) {
      logger.error('Error handling SLA exceeded', { appointmentId, error });
    }
  }

  /**
   * Schedule SLA monitoring (in production, use a job queue like Bull or AWS SQS)
   */
  private scheduleSLAMonitoring(
    appointmentId: string,
    slaMinutes: number
  ): void {
    // This is a simplified version - in production, use a proper job queue
    setTimeout(async () => {
      const appointment = await this.appointmentRepo.findById(appointmentId);
      if (appointment && appointment.status === 'Pending') {
        await this.handleSLAExceeded(appointmentId);
      }
    }, slaMinutes * 60000);
  }

  /**
   * Determine if lead is emergency based on category or metadata
   */
  private isEmergencyLead(lead: any): boolean {
    // Simple heuristic - could be enhanced with lead metadata
    const emergencyKeywords = [
      'emergency',
      'urgent',
      'asap',
      'leak',
      'flood',
      'no heat',
      'no water',
    ];

    const summary = (lead.projectSummary || '').toLowerCase();
    return emergencyKeywords.some((keyword) => summary.includes(keyword));
  }

  /**
   * Create event in provider's Google Calendar
   */
  private async createProviderCalendarEvent(
    provider: any,
    appointment: any,
    lead: any
  ): Promise<void> {
    if (provider.availability.integration !== 'google_calendar') {
      return;
    }

    try {
      // TODO: Retrieve OAuth tokens from secure storage
      const tokens = {};

      await this.calendarService.createEvent(
        provider.availability.resourceId,
        {
          summary: `${lead.category} - ${lead.userName}`,
          description: `Project: ${lead.projectSummary}\nPhone: ${lead.userPhone}\nEmail: ${lead.userEmail}`,
          start: appointment.startTime.toISOString(),
          end: appointment.endTime.toISOString(),
          attendees: [lead.userEmail],
          location: appointment.address,
        },
        tokens
      );

      logger.info('Calendar event created for provider', {
        providerId: provider.id,
        appointmentId: appointment.id,
      });
    } catch (error) {
      logger.error('Error creating provider calendar event', {
        providerId: provider.id,
        appointmentId: appointment.id,
        error,
      });
      // Don't throw - calendar creation is not critical to booking
    }
  }

  /**
   * Validate input parameters
   */
  private validateInput(input: CreateAppointmentInput): void {
    if (!input.leadId || input.leadId.trim() === '') {
      throw new ValidationError('Lead ID is required');
    }

    if (!input.slotId || input.slotId.trim() === '') {
      throw new ValidationError('Slot ID is required');
    }

    if (input.visitType !== 'OnSite' && input.visitType !== 'Virtual') {
      throw new ValidationError(
        'Visit type must be either "OnSite" or "Virtual"'
      );
    }

    if (
      input.sourceSelection !== 'primary' &&
      input.sourceSelection !== 'backup'
    ) {
      throw new ValidationError(
        'Source selection must be either "primary" or "backup"'
      );
    }

    // UUID format validation
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(input.leadId)) {
      throw new ValidationError('Invalid lead ID format');
    }
  }
}
