import { CreateAppointmentService } from '../services/mcp/CreateAppointmentService';
import { AppointmentRepository } from '../repositories/AppointmentRepository';
import { LeadRepository } from '../repositories/LeadRepository';
import { ProviderRepository } from '../repositories/ProviderRepository';
import { cache } from '../cache/redis';
import { ValidationError, NotFoundError, ConflictError } from '../types';

jest.mock('../repositories/AppointmentRepository');
jest.mock('../repositories/LeadRepository');
jest.mock('../repositories/ProviderRepository');
jest.mock('../cache/redis');
jest.mock('../services/GoogleCalendarService', () => ({
  GoogleCalendarService: jest.fn().mockImplementation(() => ({
    generateIcsLink: jest.fn().mockReturnValue('data:text/calendar;base64,abc'),
  })),
}));

describe('CreateAppointmentService', () => {
  let service: CreateAppointmentService;
  let mockAppointmentRepo: jest.Mocked<AppointmentRepository>;
  let mockLeadRepo: jest.Mocked<LeadRepository>;
  let mockProviderRepo: jest.Mocked<ProviderRepository>;

  const validInput = {
    leadId: '123e4567-e89b-12d3-a456-426614174000',
    slotId: 'slot_20261230_1',
    visitType: 'OnSite' as const,
    address: '123 Main St',
    sourceSelection: 'primary' as const,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    service = new CreateAppointmentService();
    mockAppointmentRepo = new AppointmentRepository() as jest.Mocked<AppointmentRepository>;
    mockLeadRepo = new LeadRepository() as jest.Mocked<LeadRepository>;
    mockProviderRepo = new ProviderRepository() as jest.Mocked<ProviderRepository>;
    (service as unknown as { appointmentRepo: AppointmentRepository }).appointmentRepo =
      mockAppointmentRepo;
    (service as unknown as { leadRepo: LeadRepository }).leadRepo = mockLeadRepo;
    (service as unknown as { providerRepo: ProviderRepository }).providerRepo = mockProviderRepo;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects a non-UUID lead id', async () => {
    await expect(service.execute({ ...validInput, leadId: 'lead-1' })).rejects.toBeInstanceOf(
      ValidationError
    );
  });

  it('throws when the lead is missing', async () => {
    mockLeadRepo.findById.mockResolvedValue(null);
    await expect(service.execute(validInput)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws when the soft hold has expired', async () => {
    mockLeadRepo.findById.mockResolvedValue({
      id: validInput.leadId,
      selectedProvider: 'provider-123',
    } as never);
    mockLeadRepo.isHoldValid.mockResolvedValue(false);

    await expect(service.execute(validInput)).rejects.toBeInstanceOf(ConflictError);
  });

  it('books an appointment when the hold and slot are valid', async () => {
    mockLeadRepo.findById.mockResolvedValue({
      id: validInput.leadId,
      selectedProvider: 'provider-123',
      category: 'plumbing',
      zip: '84101',
      userName: 'Jane Doe',
      userPhone: '+18015550100',
      projectSummary: 'Leaky faucet',
    } as never);
    mockLeadRepo.isHoldValid.mockResolvedValue(true);
    mockLeadRepo.updateStatus.mockResolvedValue(true);
    (cache.getSlotHold as jest.Mock).mockResolvedValue({
      slotId: validInput.slotId,
      providerId: 'provider-123',
      startTime: '2099-01-15T16:00:00.000Z',
      endTime: '2099-01-15T16:30:00.000Z',
    });
    (cache.releaseSoftHold as jest.Mock).mockResolvedValue(true);
    mockProviderRepo.findById.mockResolvedValue({
      id: 'provider-123',
      name: 'Best Plumbing',
    } as never);
    mockAppointmentRepo.hasConflict.mockResolvedValue(false);
    mockAppointmentRepo.create.mockResolvedValue({
      id: 'appt-1',
      status: 'Pending',
    } as never);
    mockAppointmentRepo.setIcsUrl.mockResolvedValue(true);

    const result = await service.execute(validInput);

    expect(result.appointmentId).toBe('appt-1');
    expect(result.confirmationDetails.providerName).toBe('Best Plumbing');
    expect(result.icsUrl).toContain('data:text/calendar');
    expect(mockLeadRepo.updateStatus).toHaveBeenCalledWith(validInput.leadId, 'Booked');
  });
});
