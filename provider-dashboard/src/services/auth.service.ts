import { apiService } from './api';
import { User, Session, LoginFormData } from '@/types';

export const authService = {
  async login(credentials: LoginFormData): Promise<Session> {
    const response = await apiService.post<any>('/auth/login', credentials);
    // Backend returns { user, token, refreshToken } but frontend expects { user, accessToken, expiresAt }
    const { user, token, refreshToken } = response.data;
    const normalizedUser = {
      ...user,
      providerOrgId: user.providerOrgId || user.provider_org_id,
    };

    if (token) {
      localStorage.setItem('accessToken', token);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(normalizedUser));
    }

    // Return in the format the frontend expects
    return {
      user: normalizedUser,
      accessToken: token,
      expiresAt: Date.now() + 15 * 60 * 1000, // 15 minutes from now
    };
  },

  async logout(): Promise<void> {
    try {
      await apiService.post('/auth/logout');
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  },

  async getCurrentUser(): Promise<User | null> {
    try {
      const response = await apiService.get<User>('/auth/me');
      const user = response.data;
      if (!user) return null;
      return {
        ...user,
        providerOrgId: user.providerOrgId || user.provider_org_id,
      };
    } catch {
      return null;
    }
  },

  async refreshToken(): Promise<Session> {
    const response = await apiService.post<Session>('/auth/refresh');
    if (response.data.accessToken) {
      localStorage.setItem('accessToken', response.data.accessToken);
    }
    return response.data;
  },

  getStoredUser(): User | null {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  getStoredToken(): string | null {
    return localStorage.getItem('accessToken');
  },

  isAuthenticated(): boolean {
    return !!this.getStoredToken();
  },
};
