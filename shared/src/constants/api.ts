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
} as const;
