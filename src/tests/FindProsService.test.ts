import { FindProsService } from '../services/mcp/FindProsService';
import { ProviderRepository } from '../repositories/ProviderRepository';
import { cache } from '../cache/redis';
import { ValidationError, NotFoundError } from '../types';

// Mock dependencies
jest.mock('../repositories/ProviderRepository');
jest.mock('../cache/redis');

describe('FindProsService', () => {
  let service: FindProsService;
  let mockProviderRepo: jest.Mocked<ProviderRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FindProsService();
    mockProviderRepo = new ProviderRepository() as jest.Mocked<ProviderRepository>;
    (service as any).providerRepo = mockProviderRepo;
  });

  describe('execute', () => {
    it('should return cached results if available', async () => {
      const cachedProviders = [
        {
          providerId: '123',
          name: 'Test Plumber',
          rating: 4.5,
          reviewCount: 50,
          serviceAreas: ['84101'],
          licenses: [{ type: 'Plumbing', state: 'UT' }],
          insuranceBadges: ['General Liability'],
          categories: ['plumbing'],
        },
      ];

      (cache.getFindProsResults as jest.Mock).mockResolvedValue(cachedProviders);

      const result = await service.execute({
        category: 'plumbing',
        zip: '84101',
      });

      expect(result.providers).toEqual(cachedProviders);
      expect(result.matchedCategory).toBe('plumbing');
      expect(cache.getFindProsResults).toHaveBeenCalledWith('plumbing', '84101');
    });

    it('should find providers and cache results when not cached', async () => {
      const territory = {
        id: 'territory-1',
        name: 'Salt Lake City - Plumbing',
        zips: ['84101'],
        category: 'plumbing',
        maxProviders: 3,
        activeProviderIds: ['provider-1', 'provider-2'],
      };

      const providers = [
        {
          providerId: 'provider-1',
          name: 'Best Plumbing',
          rating: 4.8,
          reviewCount: 100,
          serviceAreas: ['84101', '84102'],
          licenses: [{ type: 'Master Plumber', state: 'UT' }],
          insuranceBadges: ['General Liability', 'Workers Comp'],
          categories: ['plumbing'],
        },
        {
          providerId: 'provider-2',
          name: 'Quick Fix Plumbing',
          rating: 4.5,
          reviewCount: 75,
          serviceAreas: ['84101'],
          licenses: [{ type: 'Plumber', state: 'UT' }],
          insuranceBadges: ['General Liability'],
          categories: ['plumbing'],
        },
      ];

      (cache.getFindProsResults as jest.Mock).mockResolvedValue(null);
      mockProviderRepo.findTerritory.mockResolvedValue(territory);
      mockProviderRepo.findEligibleProviders.mockResolvedValue(providers);
      (cache.cacheFindProsResults as jest.Mock).mockResolvedValue(true);

      const result = await service.execute({
        category: 'plumbing',
        zip: '84101',
      });

      expect(result.providers).toHaveLength(2);
      expect(result.providers[0].name).toBe('Best Plumbing');
      expect(result.matchedCategory).toBe('plumbing');
      expect(result.territory).toBe('Salt Lake City - Plumbing');
      expect(cache.cacheFindProsResults).toHaveBeenCalled();
    });

    it('should throw ValidationError for missing category', async () => {
      await expect(
        service.execute({
          category: '',
          zip: '84101',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for missing ZIP', async () => {
      await expect(
        service.execute({
          category: 'plumbing',
          zip: '',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for invalid ZIP format', async () => {
      await expect(
        service.execute({
          category: 'plumbing',
          zip: '1234', // Invalid: too short
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for unsupported category', async () => {
      await expect(
        service.execute({
          category: 'landscaping', // Not in allowed list
          zip: '84101',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw NotFoundError when no territory exists', async () => {
      (cache.getFindProsResults as jest.Mock).mockResolvedValue(null);
      mockProviderRepo.findTerritory.mockResolvedValue(null);

      await expect(
        service.execute({
          category: 'plumbing',
          zip: '99999',
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should throw NotFoundError when no providers available', async () => {
      const territory = {
        id: 'territory-1',
        name: 'Test Territory',
        zips: ['84101'],
        category: 'plumbing',
        maxProviders: 3,
        activeProviderIds: [],
      };

      (cache.getFindProsResults as jest.Mock).mockResolvedValue(null);
      mockProviderRepo.findTerritory.mockResolvedValue(territory);
      mockProviderRepo.findEligibleProviders.mockResolvedValue([]);

      await expect(
        service.execute({
          category: 'plumbing',
          zip: '84101',
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('should normalize category to lowercase', async () => {
      const territory = { id: '1', name: 'Test', zips: ['84101'], category: 'plumbing', maxProviders: 3, activeProviderIds: [] };
      const providers = [
        {
          providerId: '1',
          name: 'Test',
          rating: 4.5,
          reviewCount: 50,
          serviceAreas: ['84101'],
          licenses: [],
          insuranceBadges: [],
          categories: ['plumbing'],
        },
      ];

      (cache.getFindProsResults as jest.Mock).mockResolvedValue(null);
      mockProviderRepo.findTerritory.mockResolvedValue(territory);
      mockProviderRepo.findEligibleProviders.mockResolvedValue(providers);
      (cache.cacheFindProsResults as jest.Mock).mockResolvedValue(true);

      const result = await service.execute({
        category: 'PLUMBING', // Uppercase
        zip: '84101',
      });

      expect(result.matchedCategory).toBe('plumbing');
      expect(mockProviderRepo.findTerritory).toHaveBeenCalledWith('plumbing', '84101');
    });
  });
});
