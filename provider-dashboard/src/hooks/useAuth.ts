import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, usePathname } from 'next/navigation';
import { authService } from '@/services/auth.service';
import { LoginFormData } from '@/types';
import { useToast } from '@/components/ui';
import { useState, useEffect } from 'react';

export const useAuth = () => {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Check if we should fetch user data (client-side only, with token check)
  const [shouldFetchUser, setShouldFetchUser] = useState(false);

  useEffect(() => {
    // Only fetch user if we have a token and we're not on the login page
    const hasToken = !!localStorage.getItem('accessToken');
    const isLoginPage = pathname === '/login';
    setShouldFetchUser(hasToken && !isLoginPage);
  }, [pathname]);

  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => authService.getCurrentUser(),
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: shouldFetchUser, // Only run query if we should fetch
  });

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginFormData) => authService.login(credentials),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      showToast('Login successful!', 'success');
      router.push('/dashboard');
    },
    onError: (error: any) => {
      showToast(error.message || 'Login failed. Please try again.', 'error');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      queryClient.clear();
      showToast('Logged out successfully', 'info');
    },
  });

  return {
    user: user ?? null,
    isLoading,
    isAuthenticated: !!user,
    login: loginMutation.mutate,
    logout: logoutMutation.mutate,
    isLoggingIn: loginMutation.isPending,
  };
};
