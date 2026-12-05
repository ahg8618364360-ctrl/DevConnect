import {
  API_ROUTES,
  type ApiErrorResponse,
  type ApiResponse,
  type AuthPayload,
  type AuthUser,
  type HealthStatus,
  type LoginRequest,
  type RegisterRequest,
} from '@devconnect/shared';

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim() ?? '';
const API_BASE_URL = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const payload = (await response.json().catch(() => null)) as
    ApiResponse<T> | ApiErrorResponse | null;

  if (!response.ok || !payload || !payload.success) {
    const code = payload && 'error' in payload ? payload.error.code : 'REQUEST_FAILED';
    const message =
      payload && 'error' in payload
        ? payload.error.message
        : `Request failed with status ${response.status}`;
    const details = payload && 'error' in payload ? payload.error.details : undefined;
    throw new ApiClientError(response.status, code, message, details);
  }

  return payload.data;
}

export function fetchHealthStatus(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>(API_ROUTES.HEALTH);
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const data = await apiRequest<AuthPayload>(API_ROUTES.AUTH.ME);
    return data.user;
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginUser(input: LoginRequest): Promise<AuthUser> {
  const data = await apiRequest<AuthPayload>(API_ROUTES.AUTH.LOGIN, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function registerUser(input: RegisterRequest): Promise<AuthUser> {
  const data = await apiRequest<AuthPayload>(API_ROUTES.AUTH.REGISTER, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function logoutUser(): Promise<void> {
  await apiRequest<Record<string, never>>(API_ROUTES.AUTH.LOGOUT, {
    method: 'POST',
  });
}
