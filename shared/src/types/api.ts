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
  };
}
