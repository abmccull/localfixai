import {
  CaptureLeadInput,
  CaptureLeadOutput,
  ValidationError,
  NotFoundError,
} from '../../types';
import { LeadRepository } from '../../repositories/LeadRepository';
import { ProviderRepository } from '../../repositories/ProviderRepository';
import { logger } from '../../utils/logger';
import { config } from '../../config';

export class CaptureLeadService {
  private leadRepo: LeadRepository;
  private providerRepo: ProviderRepository;

  constructor() {
    this.leadRepo = new LeadRepository();
    this.providerRepo = new ProviderRepository();
  }

  /**
   * MCP Tool: capture_lead
   * Validates inputs, creates lead record, sets status to "HeldA"
   * Returns leadId, status, and softHoldExpiry (30 minutes from now)
   */
  async execute(input: CaptureLeadInput): Promise<CaptureLeadOutput> {
    try {
      // Validate input
      this.validateInput(input);

      const {
        userName,
        userEmail,
        userPhone,
        category,
        zip,
        projectSummary,
        consent,
        selectedProviderId,
      } = input;

      // Check consent
      if (!consent) {
        throw new ValidationError(
          'User consent is required to capture lead information'
        );
      }

      // Verify provider exists and is eligible
      const provider = await this.providerRepo.findById(selectedProviderId);
      if (!provider) {
        throw new NotFoundError('Selected provider not found', {
          selectedProviderId,
        });
      }

      const eligibility = await this.providerRepo.checkEligibility(
        selectedProviderId
      );
      if (!eligibility.eligible) {
        throw new ValidationError(
          `Selected provider is not eligible: ${eligibility.reason}`,
          { selectedProviderId }
        );
      }

      // Find territory for category and ZIP
      const territory = await this.providerRepo.findTerritory(
        category.toLowerCase().trim(),
        zip
      );

      if (!territory) {
        throw new NotFoundError(
          `No service territory found for ${category} in ZIP ${zip}`,
          { category, zip }
        );
      }

      // Create lead with soft hold
      const lead = await this.leadRepo.create({
        userName,
        userEmail,
        userPhone,
        category: category.toLowerCase().trim(),
        zip,
        projectSummary,
        selectedProvider: selectedProviderId,
        territoryId: territory.id,
        softHoldDurationMinutes: config.app.softHoldDurationMinutes,
      });

      logger.info('Lead captured successfully', {
        leadId: lead.id,
        providerId: selectedProviderId,
        category,
        zip,
      });

      // Calculate soft hold expiry
      const softHoldExpiry = lead.softHoldExpiry!.toISOString();

      return {
        leadId: lead.id,
        status: lead.status,
        softHoldExpiry,
        providerName: provider.name,
        message: `Your request has been received! We've reserved a spot with ${provider.name}. Please complete booking within 30 minutes to secure your appointment.`,
      };
    } catch (error) {
      logger.error('capture_lead failed', {
        input: {
          ...input,
          userPhone: '***', // Redact PII in logs
          userEmail: '***',
        },
        error,
      });
      throw error;
    }
  }

  /**
   * Validate input parameters
   */
  private validateInput(input: CaptureLeadInput): void {
    // Validate required fields
    if (!input.userName || input.userName.trim() === '') {
      throw new ValidationError('User name is required');
    }

    if (!input.userEmail || input.userEmail.trim() === '') {
      throw new ValidationError('User email is required');
    }

    if (!input.userPhone || input.userPhone.trim() === '') {
      throw new ValidationError('User phone number is required');
    }

    if (!input.category || input.category.trim() === '') {
      throw new ValidationError('Category is required');
    }

    if (!input.zip || input.zip.trim() === '') {
      throw new ValidationError('ZIP code is required');
    }

    if (!input.selectedProviderId || input.selectedProviderId.trim() === '') {
      throw new ValidationError('Selected provider ID is required');
    }

    // Validate email format
    const emailPattern = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    if (!emailPattern.test(input.userEmail)) {
      throw new ValidationError('Invalid email format');
    }

    // Validate phone format (E.164 format preferred, but flexible)
    const phonePattern = /^\+?[1-9]\d{1,14}$/;
    const cleanPhone = input.userPhone.replace(/[\s\-\(\)]/g, '');
    if (!phonePattern.test(cleanPhone)) {
      throw new ValidationError(
        'Invalid phone number format. Please use format: +1234567890 or (123) 456-7890'
      );
    }

    // Validate ZIP code
    const zipPattern = /^\d{5}$/;
    if (!zipPattern.test(input.zip)) {
      throw new ValidationError('Invalid ZIP code format. Must be 5 digits.');
    }

    // Validate name length
    if (input.userName.length < 2 || input.userName.length > 100) {
      throw new ValidationError('Name must be between 2 and 100 characters');
    }

    // Validate project summary length (if provided)
    if (input.projectSummary && input.projectSummary.length > 1000) {
      throw new ValidationError(
        'Project summary must be less than 1000 characters'
      );
    }

    // Validate category
    const allowedCategories = [
      'plumbing',
      'roofing',
      'electrical',
      'hvac',
      'flooring',
    ];
    const normalizedCategory = input.category.toLowerCase().trim();
    if (!allowedCategories.includes(normalizedCategory)) {
      throw new ValidationError(
        `Invalid category. Allowed categories: ${allowedCategories.join(', ')}`
      );
    }

    // Validate consent
    if (typeof input.consent !== 'boolean') {
      throw new ValidationError('Consent must be a boolean value');
    }
  }

  /**
   * Sanitize input to prevent XSS and injection attacks
   */
  private sanitizeInput(input: CaptureLeadInput): CaptureLeadInput {
    return {
      ...input,
      userName: this.sanitizeString(input.userName),
      userEmail: this.sanitizeString(input.userEmail),
      userPhone: this.sanitizeString(input.userPhone),
      projectSummary: input.projectSummary
        ? this.sanitizeString(input.projectSummary)
        : '',
      category: this.sanitizeString(input.category),
      zip: this.sanitizeString(input.zip),
    };
  }

  /**
   * Basic string sanitization
   */
  private sanitizeString(str: string): string {
    return str
      .trim()
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .replace(/[\x00-\x1F\x7F]/g, ''); // Remove control characters
  }
}
