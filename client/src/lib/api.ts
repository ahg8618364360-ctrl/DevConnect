import {
  API_ROUTES,
  type ApiErrorResponse,
  type ApiResponse,
  type HealthStatus,
} from '@devconnect/shared';

const rawBaseUrl = import.meta.env.VITE_API_URL?.trim() ?? '';
const API_BASE_URL = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;

export function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  const payload = (await response.json()) as ApiResponse<T> | ApiErrorResponse;

  if (!response.ok || !payload.success) {
    const message =
      'error' in payload ? payload.error.message : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload.data;
}

export function fetchHealthStatus(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>(API_ROUTES.HEALTH);
}
