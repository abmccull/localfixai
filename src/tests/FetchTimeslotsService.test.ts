import { FetchTimeslotsService } from '../services/mcp/FetchTimeslotsService';
import { ProviderRepository } from '../repositories/ProviderRepository';
import { cache } from '../cache/redis';
import { ValidationError, NotFoundError } from '../types';

jest.mock('../repositories/ProviderRepository');
jest.mock('../cache/redis');
jest.mock('../services/GoogleCalendarService', () => ({
  GoogleCalendarService: jest.fn().mockImplementation(() => ({
    getFreeBusy: jest.fn().mockResolvedValue([]),
    generateAvailableSlots: jest.fn().mockReturnValue([
      {
        slotId: 'slot_20261230_1',
        startTime: '2026-12-30T16:00:00.000Z',
        endTime: '2026-12-30T16:30:00.000Z',
        durationMins: 30,
        available: true,
      },
    ]),
  })),
}));

describe('FetchTimeslotsService', () => {
  let service: FetchTimeslotsService;
  let mockProviderRepo: jest.Mocked<ProviderRepository>;

  const validInput = {
    providerId: 'provider-123',
    startDate: '2099-01-15',
    days: 7,
    visitType: 'OnSite' as const,
    zip: '84101',
  };

  const provider = {
    id: 'provider-123',
    name: 'Best Plumbing',
    availability: {
      integration: 'manual' as const,
      timeZone: 'America/Denver',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FetchTimeslotsService();
    mockProviderRepo = new ProviderRepository() as jest.Mocked<ProviderRepository>;
    (service as unknown as { providerRepo: ProviderRepository }).providerRepo = mockProviderRepo;
  });

  it('rejects an invalid ZIP before hitting the repository', async () => {
    await expect(service.execute({ ...validInput, zip: '84' })).rejects.toBeInstanceOf(
      ValidationError
    );
    expect(mockProviderRepo.findById).not.toHaveBeenCalled();
  });

  it('throws NotFoundError when the provider does not exist', async () => {
    mockProviderRepo.findById.mockResolvedValue(null);
    await expect(service.execute(validInput)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('returns generated slots for an eligible provider', async () => {
    mockProviderRepo.findById.mockResolvedValue(provider as never);
    mockProviderRepo.checkEligibility.mockResolvedValue({ eligible: true });
    mockProviderRepo.getAvailabilityConfig.mockResolvedValue({
      availability: provider.availability,
      capacity: { slotLengthMins: [30], buffers: { beforeMins: 15 } },
    } as never);
    (cache.getTimeslots as jest.Mock).mockResolvedValue(null);
    (cache.getProviderHeldSlots as jest.Mock).mockResolvedValue([]);
    (cache.cacheTimeslots as jest.Mock).mockResolvedValue(undefined);

    const result = await service.execute(validInput);

    expect(result.providerName).toBe('Best Plumbing');
    expect(result.timeZone).toBe('America/Denver');
    expect(result.slots).toHaveLength(1);
    expect(cache.cacheTimeslots).toHaveBeenCalled();
  });
});
