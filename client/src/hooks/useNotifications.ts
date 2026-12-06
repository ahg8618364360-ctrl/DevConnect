import { useEffect } from 'react';
import {
  SOCKET_EVENTS,
  type NotificationRealtimePayload,
  type NotificationsPayload,
} from '@devconnect/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  buildApiUrl,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/api';
import { CONNECTION_QUERY_KEYS } from './useConnections';
import { DASHBOARD_QUERY_KEYS } from './useDashboard';
import { ENDORSEMENT_QUERY_KEYS } from './useEndorsements';
import { PROFILE_QUERY_KEYS } from './useProfile';

export const NOTIFICATION_QUERY_KEYS = {
  all: ['notifications'] as const,
  list: (unreadOnly = false, limit = 50) =>
    ['notifications', 'list', { unreadOnly, limit }] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
};

export function useNotifications(
  options?: { unreadOnly?: boolean; limit?: number },
  enabled = true,
) {
  const unreadOnly = options?.unreadOnly ?? false;
  const limit = options?.limit ?? 50;

  return useQuery({
    queryKey: NOTIFICATION_QUERY_KEYS.list(unreadOnly, limit),
    queryFn: () => fetchNotifications({ unreadOnly, limit }),
    enabled,
    staleTime: 20 * 1000,
  });
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery({
    queryKey: NOTIFICATION_QUERY_KEYS.unreadCount,
    queryFn: fetchUnreadNotificationCount,
    enabled,
    staleTime: 20 * 1000,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (data) => {
      queryClient.setQueryData(NOTIFICATION_QUERY_KEYS.unreadCount, data.unreadCount);
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: (data) => {
      queryClient.setQueryData(NOTIFICATION_QUERY_KEYS.unreadCount, data.unreadCount);
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    },
  });
}

export function useNotificationSocket(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const socketUrl = buildApiUrl('');
    const socket = io(socketUrl || undefined, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    socket.on(SOCKET_EVENTS.NOTIFICATION_NEW, (payload: NotificationRealtimePayload) => {
      queryClient.setQueryData(NOTIFICATION_QUERY_KEYS.unreadCount, payload.unreadCount);

      queryClient.setQueriesData<NotificationsPayload>(
        { queryKey: ['notifications', 'list'] },
        (existing) => {
          if (!existing) return existing;
          const alreadyExists = existing.notifications.some(
            (item) => item.id === payload.notification.id,
          );
          const nextList = alreadyExists
            ? existing.notifications
            : [payload.notification, ...existing.notifications];

          return {
            notifications: nextList,
            unreadCount: payload.unreadCount,
          };
        },
      );

      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });

      if (
        payload.notification.type === 'CONNECTION_REQUEST' ||
        payload.notification.type === 'CONNECTION_ACCEPTED'
      ) {
        void queryClient.invalidateQueries({ queryKey: CONNECTION_QUERY_KEYS.all });
        void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
        void queryClient.invalidateQueries({ queryKey: ENDORSEMENT_QUERY_KEYS.all });
      } else if (payload.notification.type === 'SKILL_ENDORSED') {
        void queryClient.invalidateQueries({ queryKey: ENDORSEMENT_QUERY_KEYS.all });
        void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.all });
      }
    });

    socket.on(
      SOCKET_EVENTS.NOTIFICATION_READ,
      (payload: { notificationId: string; unreadCount: number }) => {
        queryClient.setQueryData(NOTIFICATION_QUERY_KEYS.unreadCount, payload.unreadCount);
        void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
        void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
      },
    );

    socket.on(SOCKET_EVENTS.NOTIFICATION_READ_ALL, (payload: { unreadCount: number }) => {
      queryClient.setQueryData(NOTIFICATION_QUERY_KEYS.unreadCount, payload.unreadCount);
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.all });
    });

    return () => {
      socket.disconnect();
    };
  }, [enabled, queryClient]);
}
