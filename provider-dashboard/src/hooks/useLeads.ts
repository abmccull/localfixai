import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { leadsApi, LeadQueryParams } from '@/services';
import { useToast } from '@/components/ui';

export const useLeads = (params?: LeadQueryParams) => {
  return useQuery({
    queryKey: ['leads', params],
    queryFn: async () => {
      const response = await leadsApi.list(params);
      return response.data;
    },
    staleTime: 30000, // 30 seconds
    refetchInterval: 60000, // Refetch every minute for real-time updates
  });
};

export const useLead = (id: string) => {
  return useQuery({
    queryKey: ['lead', id],
    queryFn: async () => {
      const response = await leadsApi.get(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useUpdateLeadStatus = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      leadsApi.updateStatus(id, status),
    onMutate: async ({ id, status }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['lead', id] });
      await queryClient.cancelQueries({ queryKey: ['leads'] });

      // Snapshot the previous value
      const previousLead = queryClient.getQueryData(['lead', id]);

      // Optimistically update
      queryClient.setQueryData(['lead', id], (old: any) => ({
        ...old?.data,
        status,
      }));

      return { previousLead };
    },
    onError: (error: any, variables, context) => {
      // Rollback on error
      if (context?.previousLead) {
        queryClient.setQueryData(['lead', variables.id], context.previousLead);
      }
      showToast(error.message || 'Failed to update lead status', 'error');
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast('Lead status updated successfully', 'success');
    },
  });
};

export const useDeclineLead = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id: string) => leadsApi.decline(id),
    onSuccess: (data, id) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.removeQueries({ queryKey: ['lead', id] });
      showToast('Lead declined successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to decline lead', 'error');
    },
  });
};

export const useLeadNotes = (id: string) => {
  return useQuery({
    queryKey: ['lead', id, 'notes'],
    queryFn: async () => {
      const response = await leadsApi.getNotes(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useAddLeadNote = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      leadsApi.addNote(id, note),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id, 'notes'] });
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      showToast('Note added successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to add note', 'error');
    },
  });
};

export const useDisputeLead = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      leadsApi.dispute(id, reason),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['lead', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      showToast('Dispute submitted successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to submit dispute', 'error');
    },
  });
};
