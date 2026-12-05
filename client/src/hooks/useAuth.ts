import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchCurrentUser, loginUser, logoutUser, registerUser } from '../lib/api';
import { useAppStore } from '../store/useAppStore';

export const AUTH_QUERY_KEY = ['auth', 'me'] as const;

export function useCurrentUser() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const clearAuthNotice = useAppStore((state) => state.clearAuthNotice);

  return useMutation({
    mutationFn: loginUser,
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
      clearAuthNotice();
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const clearAuthNotice = useAppStore((state) => state.clearAuthNotice);

  return useMutation({
    mutationFn: registerUser,
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
      clearAuthNotice();
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const setAuthNotice = useAppStore((state) => state.setAuthNotice);

  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth' && query.queryKey[0] !== 'health',
      });
      setAuthNotice('You have been signed out.');
    },
  });
}
