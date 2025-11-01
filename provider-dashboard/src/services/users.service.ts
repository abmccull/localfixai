import { apiService } from './api';
import { User } from '@/types';

export interface UpdateProfileData {
  email?: string;
  name?: string;
  phone?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export interface PreferencesData {
  email: boolean;
  sms: boolean;
  webhookUrl?: string;
}

export const usersApi = {
  // Profile
  getCurrentUser: () => apiService.get<User>('/users/me'),

  updateProfile: (data: UpdateProfileData) => apiService.put<User>('/users/me', data),

  changePassword: (data: ChangePasswordData) => apiService.put<void>('/users/me/password', data),

  // 2FA
  setup2FA: () => apiService.post<{ qrCode: string; secret: string }>('/users/me/2fa/setup', {}),

  verify2FA: (token: string) =>
    apiService.post<{ success: boolean }>('/users/me/2fa/verify', { token }),

  disable2FA: () => apiService.delete<void>('/users/me/2fa'),

  // Preferences
  getPreferences: () => apiService.get<PreferencesData>('/users/me/preferences'),

  updatePreferences: (data: PreferencesData) =>
    apiService.put<PreferencesData>('/users/me/preferences', data),
};
