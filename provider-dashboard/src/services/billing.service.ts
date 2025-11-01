import { apiService } from './api';
import { Invoice, Credit, PaginatedResponse } from '@/types';

export interface InvoiceQueryParams {
  page?: number;
  limit?: number;
}

export const billingApi = {
  // Invoices
  getInvoices: (params?: InvoiceQueryParams) =>
    apiService.get<PaginatedResponse<Invoice>>('/billing/invoices', { params }),

  getInvoice: (id: string) => apiService.get<Invoice>(`/billing/invoices/${id}`),

  downloadInvoice: async (id: string) => {
    const response = await apiService.get(`/billing/invoices/${id}/download`, {
      responseType: 'blob',
    });
    return response.data as unknown as Blob;
  },

  // Payment methods
  getPaymentMethods: () => apiService.get<any[]>('/billing/payment-methods'),

  addPaymentMethod: (paymentMethodId: string) =>
    apiService.post<any>('/billing/payment-methods', { paymentMethodId }),

  updatePaymentMethod: (id: string) => apiService.put<void>(`/billing/payment-methods/${id}`, {}),

  deletePaymentMethod: (id: string) => apiService.delete<void>(`/billing/payment-methods/${id}`),

  // Credits
  getCredits: () => apiService.get<Credit[]>('/billing/credits'),

  requestCredit: (leadId: string, amount: number, reason: string) =>
    apiService.post<Credit>('/billing/credits', { leadId, amount, reason }),
};
