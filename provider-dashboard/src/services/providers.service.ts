import { apiService } from './api';
import { ProviderOrg, Territory } from '@/types';

export const providersApi = {
  // Provider info
  get: (id: string) => apiService.get<ProviderOrg>(`/providers/${id}`),

  update: (id: string, data: Partial<ProviderOrg>) =>
    apiService.put<ProviderOrg>(`/providers/${id}`, data),

  // Territories
  getTerritories: (id: string) => apiService.get<Territory[]>(`/providers/${id}/territories`),

  updateTerritories: (id: string, territories: string[]) =>
    apiService.put<{ success: boolean }>(`/providers/${id}/territories`, { territories }),

  // Service areas
  getServiceAreas: (id: string) => apiService.get<string[]>(`/providers/${id}/service-areas`),

  updateServiceAreas: (id: string, serviceAreas: string[]) =>
    apiService.put<{ success: boolean }>(`/providers/${id}/service-areas`, { serviceAreas }),

  // Documents
  getDocuments: (id: string) => apiService.get<any[]>(`/providers/${id}/documents`),

  uploadDocument: async (id: string, file: File, type: 'license' | 'insurance') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    return apiService.post<any>(`/providers/${id}/documents`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  deleteDocument: (id: string, documentId: string) =>
    apiService.delete(`/providers/${id}/documents/${documentId}`),
};
