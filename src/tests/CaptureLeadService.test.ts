import { CaptureLeadService } from '../services/mcp/CaptureLeadService';
import { LeadRepository } from '../repositories/LeadRepository';
import { ProviderRepository } from '../repositories/ProviderRepository';
import { ValidationError, NotFoundError } from '../types';

jest.mock('../repositories/LeadRepository');
jest.mock('../repositories/ProviderRepository');
jest.mock('../cache/redis');

describe('CaptureLeadService', () => {
  let service: CaptureLeadService;
  let mockLeadRepo: jest.Mocked<LeadRepository>;
  let mockProviderRepo: jest.Mocked<ProviderRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CaptureLeadService();
    mockLeadRepo = new LeadRepository() as jest.Mocked<LeadRepository>;
    mockProviderRepo = new ProviderRepository() as jest.Mocked<ProviderRepository>;
    (service as any).leadRepo = mockLeadRepo;
    (service as any).providerRepo = mockProviderRepo;
  });

  describe('execute', () => {
    const validInput = {
      userName: 'John Doe',
      userEmail: 'john@example.com',
      userPhone: '+1234567890',
      category: 'plumbing',
      zip: '84101',
      projectSummary: 'Need to fix leaky faucet',
      consent: true,
      selectedProviderId: 'provider-123',
    };

    it('should capture lead successfully with valid input', async () => {
      const provider = {
        id: 'provider-123',
        name: 'Best Plumbing',
        categories: ['plumbing'],
        serviceAreas: ['84101'],
        licenses: [],
        insurance: [],
        googleData: { placeId: '123', rating: 4.5, reviewCount: 50, lastSync: new Date() },
        availability: { integration: 'google_calendar' as const, timeZone: 'America/Denver' },
        capacity: { slotLengthMins: [30, 60], maxDailyEstimates: 10, buffers: { beforeMins: 15, afterMins: 15 } },
        billing: { plan: 'pay_per_lead', leadFee: 25 },
        notifySettings: { email: 'test@example.com' },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const territory = {
        id: 'territory-1',
        name: 'SLC Plumbing',
        zips: ['84101'],
        category: 'plumbing',
        maxProviders: 3,
        activeProviderIds: ['provider-123'],
      };

      const lead = {
        id: 'lead-123',
        userName: 'John Doe',
        userEmail: 'john@example.com',
        userPhone: '+1234567890',
        category: 'plumbing',
        zip: '84101',
        projectSummary: 'Need to fix leaky faucet',
        selectedProvider: 'provider-123',
        consentAt: new Date(),
        status: 'HeldA' as const,
        territoryId: 'territory-1',
        softHoldExpiry: new Date(Date.now() + 30 * 60000),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockProviderRepo.findById.mockResolvedValue(provider);
      mockProviderRepo.checkEligibility.mockResolvedValue({ eligible: true });
      mockProviderRepo.findTerritory.mockResolvedValue(territory);
      mockLeadRepo.create.mockResolvedValue(lead);

      const result = await service.execute(validInput);

      expect(result.leadId).toBe('lead-123');
      expect(result.status).toBe('HeldA');
      expect(result.providerName).toBe('Best Plumbing');
      expect(result.message).toContain('Best Plumbing');
      expect(mockLeadRepo.create).toHaveBeenCalled();
    });

    it('should throw ValidationError when consent is false', async () => {
      await expect(
        service.execute({
          ...validInput,
          consent: false,
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid email', async () => {
      await expect(
        service.execute({
          ...validInput,
          userEmail: 'invalid-email',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid phone number', async () => {
      await expect(
        service.execute({
          ...validInput,
          userPhone: 'not-a-phone',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid ZIP code', async () => {
      await expect(
        service.execute({
          ...validInput,
          zip: '1234', // Invalid format
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for empty name', async () => {
      await expect(
        service.execute({
          ...validInput,
          userName: '',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for unsupported category', async () => {
      await expect(
        service.execute({
          ...validInput,
          category: 'landscaping',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when provider does not exist', async () => {
      mockProviderRepo.findById.mockResolvedValue(null);

      await expect(service.execute(validInput)).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError when provider is not eligible', async () => {
      const provider = {
        id: 'provider-123',
        name: 'Test Provider',
      } as any;

      mockProviderRepo.findById.mockResolvedValue(provider);
      mockProviderRepo.checkEligibility.mockResolvedValue({
        eligible: false,
        reason: 'Rating too low',
      });

      await expect(service.execute(validInput)).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when territory does not exist', async () => {
      const provider = {
        id: 'provider-123',
        name: 'Test Provider',
      } as any;

      mockProviderRepo.findById.mockResolvedValue(provider);
      mockProviderRepo.checkEligibility.mockResolvedValue({ eligible: true });
      mockProviderRepo.findTerritory.mockResolvedValue(null);

      await expect(service.execute(validInput)).rejects.toThrow(NotFoundError);
    });

    it('should accept phone numbers in various formats', async () => {
      const provider = { id: 'provider-123', name: 'Test' } as any;
      const territory = { id: 'territory-1', zips: ['84101'], category: 'plumbing' } as any;
      const lead = {
        id: 'lead-123',
        status: 'HeldA' as const,
        softHoldExpiry: new Date(),
      } as any;

      mockProviderRepo.findById.mockResolvedValue(provider);
      mockProviderRepo.checkEligibility.mockResolvedValue({ eligible: true });
      mockProviderRepo.findTerritory.mockResolvedValue(territory);
      mockLeadRepo.create.mockResolvedValue(lead);

      // Test with formatted phone
      const result1 = await service.execute({
        ...validInput,
        userPhone: '(123) 456-7890',
      });
      expect(result1.leadId).toBe('lead-123');

      // Test with dashes
      const result2 = await service.execute({
        ...validInput,
        userPhone: '123-456-7890',
      });
      expect(result2.leadId).toBe('lead-123');
    });
  });
});
