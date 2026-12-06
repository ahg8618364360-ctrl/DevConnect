import type { NotificationDto, NotificationType } from '@devconnect/shared';

export function formatNotificationRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return '';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
    new Date(isoDate),
  );
}

export function getNotificationDestination(notification: NotificationDto): string {
  switch (notification.type) {
    case 'CONNECTION_REQUEST':
      return '/connections';
    case 'CONNECTION_ACCEPTED':
      return notification.actor
        ? `/developers/${encodeURIComponent(notification.actor.username)}`
        : '/connections';
    case 'SKILL_ENDORSED':
      return '/profile';
    default:
      return '/notifications';
  }
}

export function getNotificationBadgeLabel(type: NotificationType): string {
  switch (type) {
    case 'CONNECTION_REQUEST':
      return 'Connection request';
    case 'CONNECTION_ACCEPTED':
      return 'Connection accepted';
    case 'SKILL_ENDORSED':
      return 'Skill endorsement';
    default:
      return 'System';
  }
}
