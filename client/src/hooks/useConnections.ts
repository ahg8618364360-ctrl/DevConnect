import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acceptConnectionRequest,
  cancelConnectionRequest,
  fetchAcceptedConnections,
  fetchConnectionStatus,
  fetchMutualConnections,
  fetchReceivedRequests,
  fetchSentRequests,
  rejectConnectionRequest,
  removeConnection,
  sendConnectionRequest,
} from '../lib/api';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';
import { ENDORSEMENT_QUERY_KEYS } from './useEndorsements';
import { PROFILE_QUERY_KEYS } from './useProfile';

export const CONNECTION_QUERY_KEYS = {
  all: ['connections'] as const,
  accepted: ['connections', 'accepted'] as const,
  received: ['connections', 'received'] as const,
  sent: ['connections', 'sent'] as const,
  status: (target: string) => ['connections', 'status', target.trim().toLowerCase()] as const,
  mutual: (target: string) => ['connections', 'mutual', target.trim().toLowerCase()] as const,
};

export function useAcceptedConnections(enabled = true) {
  return useQuery({
    queryKey: CONNECTION_QUERY_KEYS.accepted,
    queryFn: fetchAcceptedConnections,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useReceivedRequests(enabled = true) {
  return useQuery({
    queryKey: CONNECTION_QUERY_KEYS.received,
    queryFn: fetchReceivedRequests,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useSentRequests(enabled = true) {
  return useQuery({
    queryKey: CONNECTION_QUERY_KEYS.sent,
    queryFn: fetchSentRequests,
    enabled,
    staleTime: 30 * 1000,
  });
}

export function useConnectionStatus(target: string | undefined, enabled = true) {
  const normalized = target?.trim() ?? '';
  return useQuery({
    queryKey: CONNECTION_QUERY_KEYS.status(normalized),
    queryFn: () => fetchConnectionStatus(normalized),
    enabled: enabled && normalized.length > 0,
    staleTime: 20 * 1000,
  });
}

export function useMutualConnections(target: string | undefined, enabled = true) {
  const normalized = target?.trim() ?? '';
  return useQuery({
    queryKey: CONNECTION_QUERY_KEYS.mutual(normalized),
    queryFn: () => fetchMutualConnections(normalized),
    enabled: enabled && normalized.length > 0,
    staleTime: 30 * 1000,
  });
}

function invalidateConnectionRelatedQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: CONNECTION_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: ENDORSEMENT_QUERY_KEYS.all });
  void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
}

export function useSendConnectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendConnectionRequest,
    onSuccess: () => invalidateConnectionRelatedQueries(queryClient),
  });
}

export function useAcceptConnectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: acceptConnectionRequest,
    onSuccess: () => invalidateConnectionRelatedQueries(queryClient),
  });
}

export function useRejectConnectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: rejectConnectionRequest,
    onSuccess: () => invalidateConnectionRelatedQueries(queryClient),
  });
}

export function useCancelConnectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelConnectionRequest,
    onSuccess: () => invalidateConnectionRelatedQueries(queryClient),
  });
}

export function useRemoveConnectionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeConnection,
    onSuccess: () => invalidateConnectionRelatedQueries(queryClient),
  });
}
