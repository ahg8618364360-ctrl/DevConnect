export const API_ROUTES = {
  HEALTH: '/api/health',
  AUTH: {
    REGISTER: '/api/auth/register',
    LOGIN: '/api/auth/login',
    LOGOUT: '/api/auth/logout',
    ME: '/api/auth/me',
    GITHUB: '/api/auth/github',
    GITHUB_CALLBACK: '/api/auth/github/callback',
  },
  PROFILES: {
    ME: '/api/profiles/me',
    AVATAR: '/api/profiles/me/avatar',
    SKILLS: '/api/profiles/me/skills',
  },
  PROJECTS: {
    BASE: '/api/projects',
    ME: '/api/projects/me',
  },
  BLOGS: {
    BASE: '/api/blogs',
    ME: '/api/blogs/me',
  },
  USERS: {
    BASE: '/api/users',
  },
  CONNECTIONS: {
    BASE: '/api/connections',
    RECEIVED: '/api/connections/requests/received',
    SENT: '/api/connections/requests/sent',
    MUTUAL: '/api/connections/mutual',
    STATUS: '/api/connections/status',
  },
  ENDORSEMENTS: {
    BASE: '/api/endorsements',
    POPULAR_SKILLS: '/api/endorsements/popular-skills',
    BY_SKILL: '/api/endorsements/skill',
    BY_DEVELOPER: '/api/endorsements/developer',
  },
  NOTIFICATIONS: {
    BASE: '/api/notifications',
    UNREAD_COUNT: '/api/notifications/unread-count',
    READ_ALL: '/api/notifications/read-all',
  },
  DASHBOARD: {
    BASE: '/api/dashboard',
  },
} as const;

export const SOCKET_EVENTS = {
  NOTIFICATION_NEW: 'notification:new',
  NOTIFICATION_READ: 'notification:read',
  NOTIFICATION_READ_ALL: 'notification:read-all',
} as const;
