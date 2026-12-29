import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { billingApi, InvoiceQueryParams } from '@/services';
import { useToast } from '@/components/ui';

export const useInvoices = (params?: InvoiceQueryParams) => {
  return useQuery({
    queryKey: ['invoices', params],
    queryFn: async () => {
      const response = await billingApi.getInvoices(params);
      return response.data;
    },
    staleTime: 60000, // 1 minute
  });
};

export const useInvoice = (id: string) => {
  return useQuery({
    queryKey: ['invoice', id],
    queryFn: async () => {
      const response = await billingApi.getInvoice(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const usePaymentMethods = () => {
  return useQuery({
    queryKey: ['paymentMethods'],
    queryFn: async () => {
      const response = await billingApi.getPaymentMethods();
      return response.data;
    },
  });
};

export const useAddPaymentMethod = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (paymentMethodId: string) => billingApi.addPaymentMethod(paymentMethodId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paymentMethods'] });
      showToast('Payment method added successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to add payment method', 'error');
    },
  });
};

export const useUpdatePaymentMethod = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => billingApi.updatePaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paymentMethods'] });
      showToast('Default payment method updated', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update payment method', 'error');
    },
  });
};

export const useDeletePaymentMethod = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => billingApi.deletePaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paymentMethods'] });
      showToast('Payment method removed', 'info');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to remove payment method', 'error');
    },
  });
};

export const useCredits = () => {
  return useQuery({
    queryKey: ['credits'],
    queryFn: async () => {
      const response = await billingApi.getCredits();
      return response.data;
    },
  });
};

export const useRequestCredit = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ leadId, amount, reason }: { leadId: string; amount: number; reason: string }) =>
      billingApi.requestCredit(leadId, amount, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credits'] });
      showToast('Credit request submitted', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to request credit', 'error');
    },
  });
};
