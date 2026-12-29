import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { providersApi } from '@/services';
import { ProviderOrg } from '@/types';
import { useToast } from '@/components/ui';

export const useProvider = (id: string) => {
  return useQuery({
    queryKey: ['provider', id],
    queryFn: async () => {
      const response = await providersApi.get(id);
      return response.data;
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

export const useUpdateProvider = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<ProviderOrg> }) =>
      providersApi.update(id, data),
    onMutate: async ({ id, data }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['provider', id] });

      // Snapshot the previous value
      const previousProvider = queryClient.getQueryData(['provider', id]);

      // Optimistically update
      queryClient.setQueryData(['provider', id], (old: any) => ({
        ...old?.data,
        ...data,
      }));

      return { previousProvider };
    },
    onError: (error: any, variables, context) => {
      // Rollback on error
      if (context?.previousProvider) {
        queryClient.setQueryData(['provider', variables.id], context.previousProvider);
      }
      showToast(error.message || 'Failed to update provider', 'error');
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['provider', variables.id] });
      showToast('Provider updated successfully', 'success');
    },
  });
};

export const useProviderTerritories = (id: string) => {
  return useQuery({
    queryKey: ['provider', id, 'territories'],
    queryFn: async () => {
      const response = await providersApi.getTerritories(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useUpdateTerritories = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, territories }: { id: string; territories: string[] }) =>
      providersApi.updateTerritories(id, territories),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['provider', variables.id, 'territories'] });
      queryClient.invalidateQueries({ queryKey: ['provider', variables.id] });
      showToast('Territories updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update territories', 'error');
    },
  });
};

export const useProviderDocuments = (id: string) => {
  return useQuery({
    queryKey: ['provider', id, 'documents'],
    queryFn: async () => {
      const response = await providersApi.getDocuments(id);
      return response.data;
    },
    enabled: !!id,
  });
};

export const useUploadDocument = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, file, type }: { id: string; file: File; type: 'license' | 'insurance' }) =>
      providersApi.uploadDocument(id, file, type),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['provider', variables.id, 'documents'] });
      showToast('Document uploaded successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to upload document', 'error');
    },
  });
};

export const useDeleteDocument = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ providerId, documentId }: { providerId: string; documentId: string }) =>
      providersApi.deleteDocument(providerId, documentId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['provider', variables.providerId, 'documents'] });
      showToast('Document deleted successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to delete document', 'error');
    },
  });
};
