import { useState } from 'react';
import { Bell, Check, CheckCheck, Loader2, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AvatarDisplay } from '../components/AvatarDisplay';
import { NotificationTypeIcon } from '../components/NotificationBell';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotifications,
} from '../hooks/useNotifications';
import { getApiErrorMessage } from '../lib/api';
import {
  formatNotificationRelativeTime,
  getNotificationBadgeLabel,
  getNotificationDestination,
} from '../lib/notifications';

type NotificationFilter = 'all' | 'unread';

export function NotificationsPage() {
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [busyNotificationId, setBusyNotificationId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const notificationsQuery = useNotifications(
    { unreadOnly: filter === 'unread', limit: 100 },
    true,
  );
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();

  const notifications = notificationsQuery.data?.notifications ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const handleMarkSingleRead = async (notificationId: string) => {
    setFeedback(null);
    setBusyNotificationId(notificationId);
    try {
      await markReadMutation.mutateAsync(notificationId);
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: getApiErrorMessage(error, 'Unable to mark notification as read.'),
      });
    } finally {
      setBusyNotificationId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setFeedback(null);
    try {
      const result = await markAllMutation.mutateAsync();
      setFeedback({
        kind: 'success',
        message:
          result.updatedCount > 0
            ? `Marked ${result.updatedCount} ${result.updatedCount === 1 ? 'notification' : 'notifications'} as read.`
            : 'All notifications are already read.',
      });
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: getApiErrorMessage(error, 'Unable to mark all notifications as read.'),
      });
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
              Real-Time Activity
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Live updates for connection requests, accepted invitations, and skill endorsements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-xs font-semibold text-[#1E3A8A]">
              {unreadCount} unread
            </span>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || markAllMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {markAllMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Mark all as read</span>
            </button>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div role="tablist" aria-label="Notifications filter" className="flex gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-[#0A192F] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All notifications
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'unread'}
              onClick={() => setFilter('unread')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                filter === 'unread'
                  ? 'bg-[#0A192F] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
        </section>

        {feedback && (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-4 py-3 text-sm ${
              feedback.kind === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 font-medium text-emerald-800'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {notificationsQuery.isLoading ? (
          <div
            className="flex min-h-[16rem] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-600">Loading notifications…</p>
          </div>
        ) : notificationsQuery.isError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs"
          >
            <h2 className="text-base font-semibold text-[#0F172A]">Unable to load notifications</h2>
            <p className="mt-1 text-sm text-rose-700">
              {getApiErrorMessage(
                notificationsQuery.error,
                'Could not fetch notifications right now.',
              )}
            </p>
            <button
              type="button"
              onClick={() => void notificationsQuery.refetch()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <Bell className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              {filter === 'unread'
                ? 'You have read all of your notifications.'
                : 'New connection requests, accepted invitations, and skill endorsements will appear here.'}
            </p>
          </div>
        ) : (
          <section
            aria-label="Notification items"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <ul className="divide-y divide-slate-100">
              {notifications.map((item) => {
                const isBusy = busyNotificationId === item.id;
                const destination = getNotificationDestination(item);

                return (
                  <li
                    key={item.id}
                    className={`flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
                      item.read ? 'bg-white' : 'bg-blue-50/40'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3.5">
                      {item.actor ? (
                        <Link
                          to={`/developers/${encodeURIComponent(item.actor.username)}`}
                          className="shrink-0"
                        >
                          <AvatarDisplay
                            name={item.actor.name}
                            avatarUrl={item.actor.avatar}
                            size="md"
                          />
                        </Link>
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100">
                          <NotificationTypeIcon type={item.type} />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            <NotificationTypeIcon type={item.type} />
                            <span>{getNotificationBadgeLabel(item.type)}</span>
                          </span>
                          {!item.read && (
                            <span className="inline-flex items-center rounded-full bg-[#1E3A8A] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Unread
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-slate-500">
                            {formatNotificationRelativeTime(item.createdAt)}
                          </span>
                        </div>

                        <p className="mt-1.5 text-sm font-medium text-[#0F172A]">{item.message}</p>

                        {item.actor && (
                          <Link
                            to={`/developers/${encodeURIComponent(item.actor.username)}`}
                            className="mt-1 inline-block font-mono text-xs text-slate-500 hover:text-[#1E3A8A]"
                          >
                            @{item.actor.username}
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        to={destination}
                        onClick={() => {
                          if (!item.read) {
                            void handleMarkSingleRead(item.id);
                          }
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        View
                      </Link>

                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkSingleRead(item.id)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Mark as read</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
