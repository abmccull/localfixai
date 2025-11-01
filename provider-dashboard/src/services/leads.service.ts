import { apiService } from './api';
import { Lead, PaginatedResponse } from '@/types';

export interface LeadQueryParams {
  status?: string;
  page?: number;
  limit?: number;
}

export const leadsApi = {
  // List leads
  list: (params?: LeadQueryParams) => apiService.get<PaginatedResponse<Lead>>('/leads', { params }),

  // Get single lead
  get: (id: string) => apiService.get<Lead>(`/leads/${id}`),

  // Update lead status
  updateStatus: (id: string, status: string) =>
    apiService.put<Lead>(`/leads/${id}/status`, { status }),

  // Decline lead
  decline: (id: string) => apiService.delete<void>(`/leads/${id}`),

  // Lead notes
  getNotes: (id: string) => apiService.get<any[]>(`/leads/${id}/notes`),

  addNote: (id: string, note: string) => apiService.post<any>(`/leads/${id}/notes`, { note }),

  // Dispute lead
  dispute: (id: string, reason: string) =>
    apiService.post<Lead>(`/leads/${id}/dispute`, { reason }),
};
