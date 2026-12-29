import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { appointmentsApi, AppointmentQueryParams } from '@/services';
import { Appointment } from '@/types';
import { useToast } from '@/components/ui';

export const useAppointments = (params?: AppointmentQueryParams) => {
  return useQuery({
    queryKey: ['appointments', params],
    queryFn: async () => {
      const response = await appointmentsApi.list(params);
      return response.data;
    },
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every minute
  });
};

export const useAppointment = (id: string) => {
  return useQuery({
    queryKey: ['appointment', id],
    queryFn: async () => {
      const response = await appointmentsApi.get(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useUpdateAppointment = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Appointment> }) =>
      appointmentsApi.update(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['appointment', id] });
      const previousAppointment = queryClient.getQueryData(['appointment', id]);

      queryClient.setQueryData(['appointment', id], (old: any) => ({
        ...old?.data,
        ...data,
      }));

      return { previousAppointment };
    },
    onError: (error: any, variables, context) => {
      if (context?.previousAppointment) {
        queryClient.setQueryData(['appointment', variables.id], context.previousAppointment);
      }
      showToast(error.message || 'Failed to update appointment', 'error');
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('Appointment updated successfully', 'success');
    },
  });
};

export const useUpdateAppointmentStatus = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      appointmentsApi.updateStatus(id, status),
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ['appointment', id] });
      const previousAppointment = queryClient.getQueryData(['appointment', id]);

      queryClient.setQueryData(['appointment', id], (old: any) => ({
        ...old?.data,
        status,
      }));

      return { previousAppointment };
    },
    onError: (error: any, variables, context) => {
      if (context?.previousAppointment) {
        queryClient.setQueryData(['appointment', variables.id], context.previousAppointment);
      }
      showToast(error.message || 'Failed to update status', 'error');
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('Status updated successfully', 'success');
    },
  });
};

export const useConfirmAppointment = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => appointmentsApi.confirm(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast('Appointment confirmed successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to confirm appointment', 'error');
    },
  });
};

export const useCancelAppointment = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      appointmentsApi.cancel(id, reason),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('Appointment cancelled', 'info');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to cancel appointment', 'error');
    },
  });
};

export const useCompleteAppointment = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => appointmentsApi.complete(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast('Appointment marked as completed', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to complete appointment', 'error');
    },
  });
};

export const useAssignTechnician = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, techId }: { id: string; techId: string }) =>
      appointmentsApi.assignTechnician(id, techId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appointment', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      showToast('Technician assigned successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to assign technician', 'error');
    },
  });
};

export const useSendNotification = () => {
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, type, message }: { id: string; type: string; message?: string }) =>
      appointmentsApi.sendNotification(id, type, message),
    onSuccess: () => {
      showToast('Notification sent successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to send notification', 'error');
    },
  });
};
