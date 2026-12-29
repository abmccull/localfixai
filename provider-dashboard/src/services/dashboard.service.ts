import { apiService } from './api';
import {
  Lead,
  Appointment,
  AnalyticsData,
  Invoice,
  Credit,
  PaginatedResponse,
  ProviderOrg,
} from '@/types';

// DEPRECATED: This file is maintained for backward compatibility
// New code should use the modular service files in /services/*
// - leadsApi from './leads.service'
// - appointmentsApi from './appointments.service'
// - analyticsApi from './analytics.service'
// - billingApi from './billing.service'
// - providersApi from './providers.service'

export const dashboardService = {
  // Leads - Now using /leads endpoint
  async getLeads(params?: {
    status?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<Lead>> {
    const response = await apiService.get<PaginatedResponse<Lead>>('/leads', {
      params: { ...params, limit: params?.pageSize },
    });
    return response.data;
  },

  async getLeadById(id: string): Promise<Lead> {
    const response = await apiService.get<Lead>(`/leads/${id}`);
    return response.data;
  },

  async updateLeadStatus(id: string, status: string): Promise<Lead> {
    const response = await apiService.put<Lead>(`/leads/${id}/status`, { status });
    return response.data;
  },

  async updateLead(
    id: string,
    data: Partial<{
      user_name: string;
      user_email: string;
      user_phone: string;
      project_summary: string;
    }>
  ): Promise<Lead> {
    const response = await apiService.put<Lead>(`/leads/${id}`, data);
    return response.data;
  },

  async disputeLead(id: string, reason: string): Promise<Lead> {
    const response = await apiService.post<Lead>(`/leads/${id}/dispute`, { reason });
    return response.data;
  },

  // Appointments - Now using /appointments endpoint
  async getAppointments(params?: {
    startDate?: string;
    endDate?: string;
    status?: string;
  }): Promise<Appointment[]> {
    const response = await apiService.get<Appointment[]>('/appointments', { params });
    return response.data;
  },

  async getAppointmentById(id: string): Promise<Appointment> {
    const response = await apiService.get<Appointment>(`/appointments/${id}`);
    return response.data;
  },

  async confirmAppointment(id: string): Promise<Appointment> {
    const response = await apiService.post<Appointment>(`/appointments/${id}/confirm`, {});
    return response.data;
  },

  async rescheduleAppointment(
    id: string,
    data: { startTime: string; endTime: string }
  ): Promise<Appointment> {
    const response = await apiService.put<Appointment>(`/appointments/${id}`, {
      start_time: data.startTime,
      end_time: data.endTime,
    });
    return response.data;
  },

  async cancelAppointment(id: string, reason: string): Promise<Appointment> {
    const response = await apiService.post<Appointment>(`/appointments/${id}/cancel`, {
      reason,
    });
    return response.data;
  },

  async assignTechnician(appointmentId: string, techId: string): Promise<Appointment> {
    const response = await apiService.post<Appointment>(
      `/appointments/${appointmentId}/technician`,
      { techId }
    );
    return response.data;
  },

  async updateAppointmentNotes(id: string, notes: string): Promise<Appointment> {
    const response = await apiService.put<Appointment>(`/appointments/${id}`, {
      notes,
    });
    return response.data;
  },

  // Analytics - Mock data for main dashboard (real analytics on /dashboard/analytics)
  async getAnalytics(_params?: { startDate?: string; endDate?: string }): Promise<AnalyticsData> {
    // Return mock data for the main dashboard
    // The dedicated analytics page uses the new analytics service with real data
    return {
      kpis: {
        impressions: 0,
        clicks: 0,
        bookings: 0,
        revenue: 0,
        ctr: 0,
        bookingRate: 0,
        revenuePerLead: 0,
        disputeRate: 0,
      },
      impressionsOverTime: [],
      bookingsOverTime: [],
      revenueOverTime: [],
      categoryBreakdown: [],
    };
  },

  async exportAnalytics(params?: {
    startDate?: string;
    endDate?: string;
    format?: 'csv' | 'xlsx';
  }): Promise<Blob> {
    const response = await apiService.get('/analytics/export', {
      params,
      responseType: 'blob',
    });
    return response.data as unknown as Blob;
  },

  // Billing - Now using /billing endpoint
  async getInvoices(params?: {
    page?: number;
    pageSize?: number;
  }): Promise<PaginatedResponse<Invoice>> {
    const response = await apiService.get<PaginatedResponse<Invoice>>('/billing/invoices', {
      params: { ...params, limit: params?.pageSize },
    });
    return response.data;
  },

  async getInvoiceById(id: string): Promise<Invoice> {
    const response = await apiService.get<Invoice>(`/billing/invoices/${id}`);
    return response.data;
  },

  async downloadInvoice(id: string): Promise<Blob> {
    const response = await apiService.get(`/billing/invoices/${id}/download`, {
      responseType: 'blob',
    });
    return response.data as unknown as Blob;
  },

  async getCredits(): Promise<Credit[]> {
    const response = await apiService.get<Credit[]>('/billing/credits');
    return response.data;
  },

  async updatePaymentMethod(paymentMethodId: string): Promise<void> {
    await apiService.post('/billing/payment-methods', { paymentMethodId });
  },

  // Provider Organization - Now using /providers endpoint
  async getProviderOrg(): Promise<ProviderOrg> {
    // Get current user to get provider ID
    const userResponse = await apiService.get<any>('/users/me');
    const providerId = userResponse.data.provider_org_id || userResponse.data.providerOrgId;

    if (!providerId) {
      throw new Error('Provider ID not found');
    }

    const response = await apiService.get<ProviderOrg>(`/providers/${providerId}`);
    return response.data;
  },

  async updateProviderOrg(data: Partial<ProviderOrg>): Promise<ProviderOrg> {
    // Get current user to get provider ID
    const userResponse = await apiService.get<any>('/users/me');
    const providerId = userResponse.data.provider_org_id || userResponse.data.providerOrgId;

    if (!providerId) {
      throw new Error('Provider ID not found');
    }

    const response = await apiService.put<ProviderOrg>(`/providers/${providerId}`, data);
    return response.data;
  },

  async uploadDocument(file: File, type: 'license' | 'insurance'): Promise<string> {
    // Get current user to get provider ID
    const userResponse = await apiService.get<any>('/users/me');
    const providerId = userResponse.data.provider_org_id || userResponse.data.providerOrgId;

    if (!providerId) {
      throw new Error('Provider ID not found');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    const response = await apiService.post<{ url: string }>(
      `/providers/${providerId}/documents`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data.url;
  },
};
