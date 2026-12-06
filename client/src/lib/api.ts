import {
  API_ROUTES,
  type ApiErrorResponse,
  type ApiResponse,
  type AuthPayload,
  type AuthUser,
  type BlogPostDto,
  type ConnectionDto,
  type ConnectionStatusPayload,
  type CreateBlogPostRequest,
  type CreateEndorsementPayload,
  type CreateEndorsementRequest,
  type CreateProjectRequest,
  type CreateSkillRequest,
  type DashboardPayload,
  type DeveloperEndorsementsPayload,
  type HealthStatus,
  type LoginRequest,
  type MutualConnectionsPayload,
  type MyProfile,
  type NotificationDto,
  type NotificationsPayload,
  type PopularSkillsPayload,
  type ProjectDto,
  type PublicProfile,
  type RegisterRequest,
  type SendConnectionRequest,
  type SkillDto,
  type SkillEndorsementsPayload,
  type UpdateBlogPostRequest,
  type UpdateProfileRequest,
  type UpdateProjectRequest,
  type UpdateSkillRequest,
  type UserDiscoveryPayload,
  type UserDiscoveryQuery,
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

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const response = await fetch(buildApiUrl(path), {
    ...init,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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

export async function fetchMyProfile(): Promise<MyProfile> {
  const data = await apiRequest<{ profile: MyProfile }>(API_ROUTES.PROFILES.ME);
  return data.profile;
}

export async function fetchPublicProfile(username: string): Promise<PublicProfile> {
  const data = await apiRequest<{ profile: PublicProfile }>(
    `/api/profiles/${encodeURIComponent(username.trim())}`,
  );
  return data.profile;
}

export async function updateMyProfile(input: UpdateProfileRequest): Promise<MyProfile> {
  const data = await apiRequest<{ profile: MyProfile }>(API_ROUTES.PROFILES.ME, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.profile;
}

export async function uploadMyAvatar(file: File): Promise<MyProfile> {
  const formData = new FormData();
  formData.append('avatar', file);
  const data = await apiRequest<{ profile: MyProfile }>(API_ROUTES.PROFILES.AVATAR, {
    method: 'POST',
    body: formData,
  });
  return data.profile;
}

export async function addSkill(input: CreateSkillRequest): Promise<SkillDto> {
  const data = await apiRequest<{ skill: SkillDto }>(API_ROUTES.PROFILES.SKILLS, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.skill;
}

export async function updateSkill(skillId: string, input: UpdateSkillRequest): Promise<SkillDto> {
  const data = await apiRequest<{ skill: SkillDto }>(
    `${API_ROUTES.PROFILES.SKILLS}/${encodeURIComponent(skillId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return data.skill;
}

export async function deleteSkill(skillId: string): Promise<void> {
  await apiRequest<Record<string, never>>(
    `${API_ROUTES.PROFILES.SKILLS}/${encodeURIComponent(skillId)}`,
    {
      method: 'DELETE',
    },
  );
}

export async function fetchMyProjects(): Promise<ProjectDto[]> {
  const data = await apiRequest<{ projects: ProjectDto[] }>(API_ROUTES.PROJECTS.ME);
  return data.projects;
}

export async function fetchProjectsByUsername(username: string): Promise<ProjectDto[]> {
  const data = await apiRequest<{ projects: ProjectDto[] }>(
    `${API_ROUTES.PROJECTS.BASE}/user/${encodeURIComponent(username.trim())}`,
  );
  return data.projects;
}

export async function createProject(input: CreateProjectRequest): Promise<ProjectDto> {
  const data = await apiRequest<{ project: ProjectDto }>(API_ROUTES.PROJECTS.BASE, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.project;
}

export async function updateProject(
  projectId: string,
  input: UpdateProjectRequest,
): Promise<ProjectDto> {
  const data = await apiRequest<{ project: ProjectDto }>(
    `${API_ROUTES.PROJECTS.BASE}/${encodeURIComponent(projectId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return data.project;
}

export async function deleteProject(projectId: string): Promise<void> {
  await apiRequest<Record<string, never>>(
    `${API_ROUTES.PROJECTS.BASE}/${encodeURIComponent(projectId)}`,
    {
      method: 'DELETE',
    },
  );
}

export async function fetchPublishedBlogs(search?: string): Promise<BlogPostDto[]> {
  const trimmed = search?.trim();
  const query = trimmed ? `?q=${encodeURIComponent(trimmed)}` : '';
  const data = await apiRequest<{ posts: BlogPostDto[] }>(`${API_ROUTES.BLOGS.BASE}${query}`);
  return data.posts;
}

export async function fetchMyBlogs(): Promise<BlogPostDto[]> {
  const data = await apiRequest<{ posts: BlogPostDto[] }>(API_ROUTES.BLOGS.ME);
  return data.posts;
}

export async function fetchBlogsByAuthor(username: string): Promise<BlogPostDto[]> {
  const data = await apiRequest<{ posts: BlogPostDto[] }>(
    `${API_ROUTES.BLOGS.BASE}/user/${encodeURIComponent(username.trim())}`,
  );
  return data.posts;
}

export async function fetchBlogPost(idOrSlug: string): Promise<BlogPostDto> {
  const data = await apiRequest<{ post: BlogPostDto }>(
    `${API_ROUTES.BLOGS.BASE}/${encodeURIComponent(idOrSlug.trim())}`,
  );
  return data.post;
}

export async function createBlogPost(input: CreateBlogPostRequest): Promise<BlogPostDto> {
  const data = await apiRequest<{ post: BlogPostDto }>(API_ROUTES.BLOGS.BASE, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.post;
}

export async function updateBlogPost(
  idOrSlug: string,
  input: UpdateBlogPostRequest,
): Promise<BlogPostDto> {
  const data = await apiRequest<{ post: BlogPostDto }>(
    `${API_ROUTES.BLOGS.BASE}/${encodeURIComponent(idOrSlug.trim())}`,
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
  );
  return data.post;
}

export async function deleteBlogPost(idOrSlug: string): Promise<void> {
  await apiRequest<Record<string, never>>(
    `${API_ROUTES.BLOGS.BASE}/${encodeURIComponent(idOrSlug.trim())}`,
    {
      method: 'DELETE',
    },
  );
}

export async function fetchDiscoverUsers(query: UserDiscoveryQuery): Promise<UserDiscoveryPayload> {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set('q', query.q.trim());
  if (query.skill?.trim()) params.set('skill', query.skill.trim());
  if (query.location?.trim()) params.set('location', query.location.trim());
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  if (query.sort) params.set('sort', query.sort);

  const suffix = params.toString();
  const path = suffix ? `${API_ROUTES.USERS.BASE}?${suffix}` : API_ROUTES.USERS.BASE;
  return apiRequest<UserDiscoveryPayload>(path);
}

export async function fetchAcceptedConnections(): Promise<ConnectionDto[]> {
  const data = await apiRequest<{ connections: ConnectionDto[] }>(API_ROUTES.CONNECTIONS.BASE);
  return data.connections;
}

export async function fetchReceivedRequests(): Promise<ConnectionDto[]> {
  const data = await apiRequest<{ requests: ConnectionDto[] }>(API_ROUTES.CONNECTIONS.RECEIVED);
  return data.requests;
}

export async function fetchSentRequests(): Promise<ConnectionDto[]> {
  const data = await apiRequest<{ requests: ConnectionDto[] }>(API_ROUTES.CONNECTIONS.SENT);
  return data.requests;
}

export async function fetchMutualConnections(target: string): Promise<MutualConnectionsPayload> {
  return apiRequest<MutualConnectionsPayload>(
    `${API_ROUTES.CONNECTIONS.MUTUAL}/${encodeURIComponent(target.trim())}`,
  );
}

export async function fetchConnectionStatus(target: string): Promise<ConnectionStatusPayload> {
  return apiRequest<ConnectionStatusPayload>(
    `${API_ROUTES.CONNECTIONS.STATUS}/${encodeURIComponent(target.trim())}`,
  );
}

export async function sendConnectionRequest(input: SendConnectionRequest): Promise<ConnectionDto> {
  const data = await apiRequest<{ connection: ConnectionDto }>(API_ROUTES.CONNECTIONS.BASE, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.connection;
}

export async function acceptConnectionRequest(connectionId: string): Promise<ConnectionDto> {
  const data = await apiRequest<{ connection: ConnectionDto }>(
    `${API_ROUTES.CONNECTIONS.BASE}/${encodeURIComponent(connectionId)}/accept`,
    {
      method: 'PATCH',
    },
  );
  return data.connection;
}

export async function rejectConnectionRequest(connectionId: string): Promise<ConnectionDto> {
  const data = await apiRequest<{ connection: ConnectionDto }>(
    `${API_ROUTES.CONNECTIONS.BASE}/${encodeURIComponent(connectionId)}/reject`,
    {
      method: 'PATCH',
    },
  );
  return data.connection;
}

export async function cancelConnectionRequest(connectionId: string): Promise<void> {
  await apiRequest<Record<string, never>>(
    `${API_ROUTES.CONNECTIONS.BASE}/${encodeURIComponent(connectionId)}/cancel`,
    {
      method: 'DELETE',
    },
  );
}

export async function removeConnection(connectionId: string): Promise<void> {
  await apiRequest<Record<string, never>>(
    `${API_ROUTES.CONNECTIONS.BASE}/${encodeURIComponent(connectionId)}`,
    {
      method: 'DELETE',
    },
  );
}

export async function fetchDeveloperEndorsements(
  target: string,
): Promise<DeveloperEndorsementsPayload> {
  return apiRequest<DeveloperEndorsementsPayload>(
    `${API_ROUTES.ENDORSEMENTS.BY_DEVELOPER}/${encodeURIComponent(target.trim())}`,
  );
}

export async function fetchSkillEndorsements(skillId: string): Promise<SkillEndorsementsPayload> {
  return apiRequest<SkillEndorsementsPayload>(
    `${API_ROUTES.ENDORSEMENTS.BY_SKILL}/${encodeURIComponent(skillId)}`,
  );
}

export async function fetchPopularSkills(limit = 8): Promise<PopularSkillsPayload> {
  return apiRequest<PopularSkillsPayload>(
    `${API_ROUTES.ENDORSEMENTS.POPULAR_SKILLS}?limit=${encodeURIComponent(String(limit))}`,
  );
}

export async function endorseSkill(
  input: CreateEndorsementRequest,
): Promise<CreateEndorsementPayload> {
  return apiRequest<CreateEndorsementPayload>(API_ROUTES.ENDORSEMENTS.BASE, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function removeEndorsement(
  endorsementId: string,
): Promise<{ skillId: string; endorsementCount: number }> {
  return apiRequest<{ skillId: string; endorsementCount: number }>(
    `${API_ROUTES.ENDORSEMENTS.BASE}/${encodeURIComponent(endorsementId)}`,
    {
      method: 'DELETE',
    },
  );
}

export async function fetchNotifications(options?: {
  unreadOnly?: boolean;
  limit?: number;
}): Promise<NotificationsPayload> {
  const params = new URLSearchParams();
  if (options?.unreadOnly) params.set('unreadOnly', 'true');
  if (options?.limit !== undefined) params.set('limit', String(options.limit));
  const suffix = params.toString();
  const path = suffix
    ? `${API_ROUTES.NOTIFICATIONS.BASE}?${suffix}`
    : API_ROUTES.NOTIFICATIONS.BASE;
  return apiRequest<NotificationsPayload>(path);
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const data = await apiRequest<{ unreadCount: number }>(API_ROUTES.NOTIFICATIONS.UNREAD_COUNT);
  return data.unreadCount;
}

export async function markNotificationRead(
  notificationId: string,
): Promise<{ notification: NotificationDto; unreadCount: number }> {
  return apiRequest<{ notification: NotificationDto; unreadCount: number }>(
    `${API_ROUTES.NOTIFICATIONS.BASE}/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
    },
  );
}

export async function markAllNotificationsRead(): Promise<{
  updatedCount: number;
  unreadCount: number;
}> {
  return apiRequest<{ updatedCount: number; unreadCount: number }>(
    API_ROUTES.NOTIFICATIONS.READ_ALL,
    {
      method: 'PATCH',
    },
  );
}

export async function fetchDashboard(): Promise<DashboardPayload> {
  return apiRequest<DashboardPayload>(API_ROUTES.DASHBOARD.BASE);
}
