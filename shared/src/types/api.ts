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
  rememberMe?: boolean;
}

export interface SkillDto {
  id: string;
  userId: string;
  name: string;
  endorsementCount: number;
}

export interface ProjectAuthorDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

export interface ProjectDto {
  id: string;
  userId: string;
  title: string;
  description: string;
  techStack: string[];
  githubUrl: string | null;
  liveUrl: string | null;
  createdAt: string;
  updatedAt: string;
  author?: ProjectAuthorDto;
}

export interface PublicProfile {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  createdAt: string;
  connectionCount: number;
  skills: SkillDto[];
  projects: ProjectDto[];
}

export interface MyProfile extends AuthUser {
  connectionCount: number;
  skills: SkillDto[];
  projects: ProjectDto[];
}

export interface UpdateProfileRequest {
  name?: string;
  bio?: string | null;
  location?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  portfolioUrl?: string | null;
}

export interface CreateSkillRequest {
  name: string;
}

export interface UpdateSkillRequest {
  name: string;
}

export interface CreateProjectRequest {
  title: string;
  description: string;
  techStack: string[];
  githubUrl?: string | null;
  liveUrl?: string | null;
}

export type UpdateProjectRequest = Partial<CreateProjectRequest>;

export interface BlogAuthorDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

export interface BlogPostDto {
  id: string;
  userId: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  author: BlogAuthorDto;
}

export interface CreateBlogPostRequest {
  title: string;
  content: string;
  excerpt?: string | null;
  published?: boolean;
}

export type UpdateBlogPostRequest = Partial<CreateBlogPostRequest>;

export type UserDiscoverySort = 'newest' | 'oldest' | 'name_asc' | 'name_desc';

export interface UserDiscoveryItemDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  createdAt: string;
  skills: SkillDto[];
  projectCount: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface UserDiscoveryFiltersMeta {
  availableSkills: string[];
  availableLocations: string[];
}

export interface UserDiscoveryPayload {
  users: UserDiscoveryItemDto[];
  pagination: PaginationMeta;
  filters: UserDiscoveryFiltersMeta;
}

export interface UserDiscoveryQuery {
  q?: string;
  skill?: string;
  location?: string;
  page?: number;
  limit?: number;
  sort?: UserDiscoverySort;
}

export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export type RelationshipState = 'SELF' | 'NONE' | 'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED';

export interface ConnectionUserDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
}

export interface ConnectionDto {
  id: string;
  requesterId: string;
  receiverId: string;
  status: ConnectionStatus;
  createdAt: string;
  updatedAt: string;
  user: ConnectionUserDto;
}

export interface MutualConnectionsPayload {
  targetUserId: string;
  mutualConnections: ConnectionUserDto[];
  count: number;
}

export interface ConnectionStatusPayload {
  targetUserId: string;
  relationship: RelationshipState;
  connectionId: string | null;
  mutualCount: number;
}

export interface SendConnectionRequest {
  receiverId?: string;
  username?: string;
}

export interface EndorserSummaryDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

export interface EndorsementDto {
  id: string;
  skillId: string;
  skillName: string;
  endorsedByUserId: string;
  createdAt: string;
  endorsedBy: EndorserSummaryDto;
}

export interface CreateEndorsementRequest {
  skillId: string;
}

export interface CreateEndorsementPayload {
  endorsement: EndorsementDto;
  endorsementCount: number;
}

export interface SkillEndorsementsPayload {
  skillId: string;
  skillName: string;
  ownerId: string;
  endorsementCount: number;
  viewerHasEndorsed: boolean;
  viewerEndorsementId: string | null;
  endorsements: EndorsementDto[];
}

export interface DeveloperSkillEndorsementSummaryDto {
  skillId: string;
  name: string;
  endorsementCount: number;
  viewerHasEndorsed: boolean;
  viewerEndorsementId: string | null;
}

export interface DeveloperEndorsementsPayload {
  developerId: string;
  username: string;
  totalEndorsements: number;
  canEndorse: boolean;
  topSkills: DeveloperSkillEndorsementSummaryDto[];
  skills: DeveloperSkillEndorsementSummaryDto[];
  endorsements: EndorsementDto[];
}

export interface PopularSkillDto {
  name: string;
  developerCount: number;
  endorsementCount: number;
}

export interface PopularSkillsPayload {
  skills: PopularSkillDto[];
}

export type NotificationType =
  'CONNECTION_REQUEST' | 'CONNECTION_ACCEPTED' | 'SKILL_ENDORSED' | 'SYSTEM';

export interface NotificationActorDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

export interface NotificationDto {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  message: string;
  read: boolean;
  createdAt: string;
  actor: NotificationActorDto | null;
}

export interface NotificationsPayload {
  notifications: NotificationDto[];
  unreadCount: number;
}

export interface NotificationRealtimePayload {
  notification: NotificationDto;
  unreadCount: number;
}

export type DashboardActivityType =
  'CONNECTION_ACCEPTED' | 'SKILL_ENDORSED' | 'PROJECT_CREATED' | 'BLOG_PUBLISHED';

export interface DashboardActivityActorDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
}

export interface DashboardActivityItemDto {
  id: string;
  type: DashboardActivityType;
  title: string;
  description: string;
  href: string;
  createdAt: string;
  actor: DashboardActivityActorDto;
}

export interface DashboardSuggestedDeveloperDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  skills: string[];
  sharedSkills: string[];
  projectCount: number;
  endorsementCount: number;
  suggestionReason: string;
}

export interface DashboardTrendingPostDto {
  post: BlogPostDto;
  authorConnectionsCount: number;
  authorEndorsementsCount: number;
  rankingNote: string;
}

export interface DashboardStatsDto {
  connectionsCount: number;
  pendingReceivedCount: number;
  pendingSentCount: number;
  projectsCount: number;
  endorsementsCount: number;
  skillsCount: number;
  publishedBlogsCount: number;
  unreadNotificationsCount: number;
}

export interface DashboardSummaryUserDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  createdAt: string;
}

export interface DashboardPayload {
  user: DashboardSummaryUserDto;
  stats: DashboardStatsDto;
  recentActivity: DashboardActivityItemDto[];
  suggestedDevelopers: DashboardSuggestedDeveloperDto[];
  trendingPosts: DashboardTrendingPostDto[];
  trendingCriteria: string;
  recentNotifications: NotificationDto[];
}
