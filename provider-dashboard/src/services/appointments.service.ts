import { apiService } from './api';
import { Appointment } from '@/types';

export interface AppointmentQueryParams {
  startDate?: string;
  endDate?: string;
  status?: string;
}

export const appointmentsApi = {
  // List appointments
  list: (params?: AppointmentQueryParams) =>
    apiService.get<Appointment[]>('/appointments', { params }),

  // Get single appointment
  get: (id: string) => apiService.get<Appointment>(`/appointments/${id}`),

  // Update appointment
  update: (id: string, data: Partial<Appointment>) =>
    apiService.put<Appointment>(`/appointments/${id}`, data),

  // Update status
  updateStatus: (id: string, status: string) =>
    apiService.put<Appointment>(`/appointments/${id}/status`, { status }),

  // Technician assignment
  assignTechnician: (id: string, techId: string) =>
    apiService.post<Appointment>(`/appointments/${id}/technician`, { techId }),

  // Send notification
  sendNotification: (id: string, type: string, message?: string) =>
    apiService.post<void>(`/appointments/${id}/notify`, { type, message }),

  // Quick actions
  confirm: (id: string) => apiService.post<Appointment>(`/appointments/${id}/confirm`, {}),

  cancel: (id: string, reason: string) =>
    apiService.post<Appointment>(`/appointments/${id}/cancel`, { reason }),

  complete: (id: string) => apiService.post<Appointment>(`/appointments/${id}/complete`, {}),
};
