import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, UpdateProfileData, ChangePasswordData, PreferencesData } from '@/services';
import { useToast } from '@/components/ui';

export const useCurrentUser = () => {
  return useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      const response = await usersApi.getCurrentUser();
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: false,
  });
};

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (data: UpdateProfileData) => usersApi.updateProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      showToast('Profile updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update profile', 'error');
    },
  });
};

export const useChangePassword = () => {
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (data: ChangePasswordData) => usersApi.changePassword(data),
    onSuccess: () => {
      showToast('Password changed successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to change password', 'error');
    },
  });
};

export const useSetup2FA = () => {
  const { showToast } = useToast();

  return useMutation({
    mutationFn: () => usersApi.setup2FA(),
    onError: (error: any) => {
      showToast(error.message || 'Failed to setup 2FA', 'error');
    },
  });
};

export const useVerify2FA = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (token: string) => usersApi.verify2FA(token),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      showToast('2FA enabled successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to verify 2FA', 'error');
    },
  });
};

export const useDisable2FA = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: () => usersApi.disable2FA(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      showToast('2FA disabled', 'info');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to disable 2FA', 'error');
    },
  });
};

export const usePreferences = () => {
  return useQuery({
    queryKey: ['preferences'],
    queryFn: async () => {
      const response = await usersApi.getPreferences();
      return response.data;
    },
  });
};

export const useUpdatePreferences = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (data: PreferencesData) => usersApi.updatePreferences(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['preferences'] });
      showToast('Preferences updated successfully', 'success');
    },
    onError: (error: any) => {
      showToast(error.message || 'Failed to update preferences', 'error');
    },
  });
};
