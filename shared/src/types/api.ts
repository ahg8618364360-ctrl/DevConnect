export type ServiceStatus = 'ok' | 'degraded' | 'error';

export type DatabaseConnectionState = 'connected' | 'disconnected' | 'unconfigured';

export interface DatabaseHealthStatus {
  configured: boolean;
  status: DatabaseConnectionState;
  message: string;
}

export interface HealthStatus {
  status: ServiceStatus;
  service: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: DatabaseHealthStatus;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPayload {
  user: AuthUser;
}

export interface RegisterRequest {
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}
