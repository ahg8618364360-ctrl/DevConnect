import { useEffect, useRef, useState } from 'react';
import type { NotificationDto } from '@devconnect/shared';
import { Award, Bell, Check, CheckCheck, Loader2, UserCheck, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotifications,
  useUnreadNotificationCount,
} from '../hooks/useNotifications';
import { getApiErrorMessage } from '../lib/api';
import { formatNotificationRelativeTime, getNotificationDestination } from '../lib/notifications';
import { AvatarDisplay } from './AvatarDisplay';

export function NotificationTypeIcon({ type }: { type: NotificationDto['type'] }) {
  switch (type) {
    case 'CONNECTION_REQUEST':
      return <UserPlus className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />;
    case 'CONNECTION_ACCEPTED':
      return <UserCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />;
    case 'SKILL_ENDORSED':
      return <Award className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />;
    default:
      return <Bell className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />;
  }
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const unreadQuery = useUnreadNotificationCount(true);
  const dropdownListQuery = useNotifications({ limit: 8 }, isOpen);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllMutation = useMarkAllNotificationsReadMutation();

  const unreadCount = unreadQuery.data ?? 0;
  const notifications = dropdownListQuery.data?.notifications ?? [];

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/60 text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1.5 -right-1.5 inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-blue-500 px-1 py-0.5 font-mono text-[10px] leading-none font-bold text-white ring-2 ring-[#0A192F]"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white text-[#0F172A] shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Notifications</h2>
              <p className="text-[11px] text-slate-500">
                {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void markAllMutation.mutateAsync()}
              disabled={unreadCount === 0 || markAllMutation.isPending}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {markAllMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Mark all read</span>
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {dropdownListQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
                <span>Loading notifications…</span>
              </div>
            ) : dropdownListQuery.isError ? (
              <p role="alert" className="px-4 py-6 text-center text-xs text-rose-700">
                {getApiErrorMessage(dropdownListQuery.error, 'Unable to load notifications.')}
              </p>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-medium text-slate-700">No notifications yet</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Connection activity and skill endorsements appear here in real time.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {notifications.map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors ${
                      item.read ? 'bg-white' : 'bg-blue-50/45'
                    }`}
                  >
                    {item.actor ? (
                      <Link
                        to={`/developers/${encodeURIComponent(item.actor.username)}`}
                        onClick={() => setIsOpen(false)}
                        className="shrink-0"
                      >
                        <AvatarDisplay
                          name={item.actor.name}
                          avatarUrl={item.actor.avatar}
                          size="sm"
                        />
                      </Link>
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100">
                        <NotificationTypeIcon type={item.type} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <Link
                        to={getNotificationDestination(item)}
                        onClick={() => {
                          if (!item.read) {
                            void markReadMutation.mutateAsync(item.id);
                          }
                          setIsOpen(false);
                        }}
                        className="block text-xs leading-snug font-medium text-[#0F172A] hover:text-[#1E3A8A]"
                      >
                        {item.message}
                      </Link>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                        <NotificationTypeIcon type={item.type} />
                        <span>{formatNotificationRelativeTime(item.createdAt)}</span>
                      </div>
                    </div>

                    {!item.read && (
                      <button
                        type="button"
                        onClick={() => void markReadMutation.mutateAsync(item.id)}
                        disabled={markReadMutation.isPending}
                        aria-label="Mark notification as read"
                        title="Mark as read"
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#1E3A8A] hover:bg-blue-100 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
