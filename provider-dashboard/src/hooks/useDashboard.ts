import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardService } from '@/services/dashboard.service';
import { useToast } from '@/components/ui';

export const useLeads = (params?: { status?: string; page?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['leads', params],
    queryFn: () => dashboardService.getLeads(params),
    staleTime: 30000, // 30 seconds
  });
};

export const useLead = (id: string) => {
  return useQuery({
    queryKey: ['lead', id],
    queryFn: () => dashboardService.getLeadById(id),
    enabled: !!id,
  });
};

export const useUpdateLeadStatus = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      dashboardService.updateLeadStatus(id, status),
    onSuccess: async (_data, variables) => {
      // Invalidate all leads queries
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
      // Invalidate the specific lead query
      await queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      // Refetch immediately to update UI
      await queryClient.refetchQueries({ queryKey: ['leads'] });
      showToast('Lead status updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update lead status', 'error');
    },
  });
};

export const useUpdateLead = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<{
        user_name: string;
        user_email: string;
        user_phone: string;
        project_summary: string;
      }>;
    }) => dashboardService.updateLead(id, data),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['leads'] });
      await queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      await queryClient.refetchQueries({ queryKey: ['leads'] });
      showToast('Lead updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update lead', 'error');
    },
  });
};

export const useAppointments = (params?: {
  startDate?: string;
  endDate?: string;
  status?: string;
}) => {
  return useQuery({
    queryKey: ['appointments', params],
    queryFn: () => dashboardService.getAppointments(params),
    staleTime: 30000,
  });
};

export const useAppointment = (id: string) => {
  return useQuery({
    queryKey: ['appointment', id],
    queryFn: () => dashboardService.getAppointmentById(id),
    enabled: !!id,
  });
};

export const useConfirmAppointment = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => dashboardService.confirmAppointment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast('Appointment confirmed successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to confirm appointment', 'error');
    },
  });
};

export const useAnalytics = (params?: { startDate?: string; endDate?: string }) => {
  return useQuery({
    queryKey: ['analytics', params],
    queryFn: () => dashboardService.getAnalytics(params),
    staleTime: 60000, // 1 minute
  });
};

export const useInvoices = (params?: { page?: number; pageSize?: number }) => {
  return useQuery({
    queryKey: ['invoices', params],
    queryFn: () => dashboardService.getInvoices(params),
    staleTime: 60000,
  });
};

export const useProviderOrg = () => {
  return useQuery({
    queryKey: ['providerOrg'],
    queryFn: () => dashboardService.getProviderOrg(),
    staleTime: 300000, // 5 minutes
  });
};

export const useUpdateProviderOrg = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: dashboardService.updateProviderOrg,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providerOrg'] });
      showToast('Settings updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update settings', 'error');
    },
  });
};
