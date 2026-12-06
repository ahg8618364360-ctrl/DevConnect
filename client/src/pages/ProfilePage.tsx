import { useState, type ComponentType } from 'react';
import type { MyProfile, ProjectDto, PublicProfile } from '@devconnect/shared';
import {
  BookOpen,
  Briefcase,
  Calendar,
  ExternalLink,
  FolderGit2,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  PenSquare,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AvatarDisplay } from '../components/AvatarDisplay';
import { BlogCard } from '../components/BlogCard';
import { ConnectionActionButton } from '../components/ConnectionActionButton';
import { EditProfileModal } from '../components/EditProfileModal';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectModal } from '../components/ProjectModal';
import { SkillsSection } from '../components/SkillsSection';
import { useCurrentUser } from '../hooks/useAuth';
import { useBlogsByAuthor, useDeleteBlogMutation } from '../hooks/useBlogs';
import { useConnectionStatus, useMutualConnections } from '../hooks/useConnections';
import { useDeveloperEndorsements } from '../hooks/useEndorsements';
import { useMyProfile, usePublicProfile } from '../hooks/useProfile';
import { useDeleteProjectMutation } from '../hooks/useProjects';
import { ApiClientError, getApiErrorMessage } from '../lib/api';

interface ProfilePageProps {
  mode: 'me' | 'public';
}

function LinkedInMark({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden="true">
      <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
    </svg>
  );
}

function formatJoinDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return 'Recently joined';
  }
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(parsed);
}

function isMyProfile(profile: MyProfile | PublicProfile): profile is MyProfile {
  return 'email' in profile;
}

export function ProfilePage({ mode }: ProfilePageProps) {
  const { username } = useParams<{ username: string }>();
  const { data: currentUser } = useCurrentUser();

  const myProfileQuery = useMyProfile(mode === 'me');
  const publicProfileQuery = usePublicProfile(mode === 'public' ? username : undefined);

  const deleteProjectMutation = useDeleteProjectMutation();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectDto | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [projectActionError, setProjectActionError] = useState<string | null>(null);

  const activeQuery = mode === 'me' ? myProfileQuery : publicProfileQuery;
  const profile = activeQuery.data;

  const authorBlogsQuery = useBlogsByAuthor(profile?.username);
  const deleteBlogMutation = useDeleteBlogMutation();
  const [deletingBlogId, setDeletingBlogId] = useState<string | null>(null);
  const [blogActionError, setBlogActionError] = useState<string | null>(null);

  const isOwner = mode === 'me' && Boolean(profile && isMyProfile(profile));
  const isViewingOwnPublicUrl =
    mode === 'public' &&
    Boolean(
      currentUser &&
      profile &&
      currentUser.username.toLowerCase() === profile.username.toLowerCase(),
    );

  const canQueryRelationship = Boolean(
    currentUser && profile && !isOwner && !isViewingOwnPublicUrl,
  );
  const connectionStatusQuery = useConnectionStatus(profile?.id, canQueryRelationship);
  const mutualConnectionsQuery = useMutualConnections(profile?.id, canQueryRelationship);
  const developerEndorsementsQuery = useDeveloperEndorsements(profile?.id, Boolean(profile));
  const [connectionFeedback, setConnectionFeedback] = useState<{
    targetId: string;
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const activeConnectionFeedback =
    profile && connectionFeedback?.targetId === profile.id ? connectionFeedback : null;

  const handleOpenCreateProject = () => {
    setEditingProject(null);
    setProjectActionError(null);
    setIsProjectModalOpen(true);
  };

  const handleOpenEditProject = (project: ProjectDto) => {
    setEditingProject(project);
    setProjectActionError(null);
    setIsProjectModalOpen(true);
  };

  const handleDeleteProject = async (projectId: string) => {
    setProjectActionError(null);
    setDeletingProjectId(projectId);
    try {
      await deleteProjectMutation.mutateAsync(projectId);
    } catch (error) {
      setProjectActionError(getApiErrorMessage(error, 'Unable to delete project.'));
    } finally {
      setDeletingProjectId(null);
    }
  };

  if (activeQuery.isLoading) {
    return (
      <AppShell>
        <div
          className="flex min-h-[55vh] flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">Loading developer profile…</p>
        </div>
      </AppShell>
    );
  }

  if (activeQuery.isError || !profile) {
    const isNotFound =
      activeQuery.error instanceof ApiClientError && activeQuery.error.status === 404;

    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-[#0F172A]">
            {isNotFound ? 'Developer profile not found' : 'Unable to load profile'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isNotFound
              ? `No developer with username "@${username ?? ''}" exists on DevConnect.`
              : getApiErrorMessage(activeQuery.error, 'Something went wrong loading this profile.')}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => void activeQuery.refetch()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
            <Link
              to={currentUser ? '/profile' : '/'}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {currentUser ? 'Go to my profile' : 'Back home'}
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const totalEndorsements =
    developerEndorsementsQuery.data?.totalEndorsements ??
    profile.skills.reduce((sum, skill) => sum + skill.endorsementCount, 0);
  const recentEndorsements = developerEndorsementsQuery.data?.endorsements.slice(0, 5) ?? [];
  const socialLinks: Array<{
    label: string;
    url: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    ...(profile.githubUrl ? [{ label: 'GitHub', url: profile.githubUrl, icon: FolderGit2 }] : []),
    ...(profile.linkedinUrl
      ? [{ label: 'LinkedIn', url: profile.linkedinUrl, icon: LinkedInMark }]
      : []),
    ...(profile.portfolioUrl
      ? [{ label: 'Portfolio', url: profile.portfolioUrl, icon: Globe }]
      : []),
  ];

  const peerSuggestions = [
    { name: 'Adarsh Gowda', username: 'adarsh_dev', role: 'Full-Stack TypeScript' },
    { name: 'Priya Sharma', username: 'priya_builds', role: 'Frontend & Design Systems' },
    { name: 'Marcus Chen', username: 'marcus_cloud', role: 'Backend & PostgreSQL' },
  ].filter((peer) => peer.username.toLowerCase() !== profile.username.toLowerCase());

  return (
    <AppShell>
      <div className="space-y-6">
        {isViewingOwnPublicUrl && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#0A192F]">
            <span>You are viewing your public developer profile as visitors see it.</span>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit my profile</span>
            </Link>
          </div>
        )}

        {/* Profile Hero Card */}
        <section
          aria-labelledby="profile-name-heading"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="h-24 bg-[#0A192F] sm:h-28" aria-hidden="true" />

          <div className="px-6 pb-6">
            <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <AvatarDisplay
                  name={profile.name}
                  avatarUrl={profile.avatar}
                  size="xl"
                  className="ring-4 ring-white"
                />

                <div className="pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1
                      id="profile-name-heading"
                      className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl"
                    >
                      {profile.name}
                    </h1>
                    <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700">
                      @{profile.username}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600">
                    {profile.location ? (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        <span>{profile.location}</span>
                      </span>
                    ) : isOwner ? (
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        <span>Add your location</span>
                      </span>
                    ) : null}

                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span>Joined {formatJoinDate(profile.createdAt)}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 font-medium text-[#1E3A8A]">
                      <Users className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {profile.connectionCount}{' '}
                        {profile.connectionCount === 1 ? 'connection' : 'connections'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {isOwner ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] transition-colors hover:border-slate-400 hover:bg-slate-50"
                  >
                    <Pencil className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                    <span>Edit profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenCreateProject}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add project</span>
                  </button>
                </div>
              ) : (
                !isViewingOwnPublicUrl && (
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <ConnectionActionButton
                      key={profile.id}
                      targetUserId={profile.id}
                      relationship={connectionStatusQuery.data?.relationship ?? 'NONE'}
                      connectionId={connectionStatusQuery.data?.connectionId ?? null}
                      loading={canQueryRelationship && connectionStatusQuery.isLoading}
                      disabled={canQueryRelationship && connectionStatusQuery.isError}
                      onStatusFeedback={(notice) =>
                        setConnectionFeedback({ targetId: profile.id, ...notice })
                      }
                    />
                    {connectionStatusQuery.isError && (
                      <p role="alert" className="text-xs font-medium text-rose-700">
                        {getApiErrorMessage(
                          connectionStatusQuery.error,
                          'Unable to load connection status.',
                        )}
                      </p>
                    )}
                    {activeConnectionFeedback && (
                      <p
                        role={activeConnectionFeedback.kind === 'error' ? 'alert' : 'status'}
                        className={`text-xs font-medium ${
                          activeConnectionFeedback.kind === 'error'
                            ? 'text-rose-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {activeConnectionFeedback.message}
                      </p>
                    )}
                  </div>
                )
              )}
            </div>

            <div className="mt-6 grid gap-6 border-t border-slate-100 pt-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  About
                </h2>
                {profile.bio ? (
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {profile.bio}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-slate-400 italic">
                    {isOwner
                      ? 'Tell other engineers what you specialize in by adding a short professional bio.'
                      : 'No bio provided yet.'}
                  </p>
                )}
              </div>

              <div>
                <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Developer Links
                </h2>
                {socialLinks.length > 0 ? (
                  <ul className="mt-2.5 flex flex-col gap-2">
                    {socialLinks.map(({ label, url, icon: Icon }) => (
                      <li key={label}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#1E3A8A]/40 hover:bg-white hover:text-[#1E3A8A]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Icon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            <span>{label}</span>
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-slate-400 italic">
                    {isOwner
                      ? 'Add GitHub, LinkedIn, or portfolio links via Edit profile.'
                      : 'No public links shared.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Main Two-Column Content */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <SkillsSection
              skills={profile.skills}
              isOwner={isOwner}
              endorsementData={developerEndorsementsQuery.data}
              isViewerSignedIn={Boolean(currentUser)}
            />

            {/* Projects Showcase */}
            <section
              aria-labelledby="projects-heading"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 id="projects-heading" className="text-lg font-semibold text-[#0F172A]">
                    Projects Showcase
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Selected engineering builds, open-source repositories, and live demos.
                  </p>
                </div>

                {isOwner ? (
                  <button
                    type="button"
                    onClick={handleOpenCreateProject}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>New project</span>
                  </button>
                ) : (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-medium text-slate-600">
                    {profile.projects.length}{' '}
                    {profile.projects.length === 1 ? 'project' : 'projects'}
                  </span>
                )}
              </div>

              {projectActionError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  {projectActionError}
                </div>
              )}

              {profile.projects.length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                  <Briefcase className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#0F172A]">
                    No projects showcased yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                    {isOwner
                      ? 'Highlight your strongest systems, web apps, or open-source work with stack tags and links.'
                      : `${profile.name} has not published any portfolio projects yet.`}
                  </p>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={handleOpenCreateProject}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Create your first project</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {profile.projects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      isOwner={isOwner}
                      isDeleting={deletingProjectId === project.id}
                      onEdit={handleOpenEditProject}
                      onDelete={handleDeleteProject}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Technical Articles by Developer */}
            <section
              aria-labelledby="articles-heading"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 id="articles-heading" className="text-lg font-semibold text-[#0F172A]">
                    Technical Articles
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Markdown write-ups, architecture posts, and engineering notes.
                  </p>
                </div>

                {isOwner ? (
                  <Link
                    to="/blogs/new"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    <PenSquare className="h-4 w-4" aria-hidden="true" />
                    <span>Write article</span>
                  </Link>
                ) : (
                  <Link
                    to="/blogs"
                    className="text-xs font-semibold text-[#1E3A8A] hover:text-blue-700"
                  >
                    Browse all blogs
                  </Link>
                )}
              </div>

              {blogActionError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                >
                  {blogActionError}
                </div>
              )}

              {authorBlogsQuery.isLoading ? (
                <div className="mt-5 flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1E3A8A]" aria-hidden="true" />
                  <span>Loading articles…</span>
                </div>
              ) : authorBlogsQuery.isError ? (
                <p role="alert" className="mt-5 text-xs text-rose-700">
                  {getApiErrorMessage(authorBlogsQuery.error, 'Unable to load technical articles.')}
                </p>
              ) : (authorBlogsQuery.data ?? []).length === 0 ? (
                <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
                  <BookOpen className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-[#0F172A]">
                    No articles published yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {isOwner
                      ? 'Share your engineering lessons in Markdown with syntax-highlighted code snippets.'
                      : `${profile.name} has not published any technical articles yet.`}
                  </p>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {(authorBlogsQuery.data ?? []).map((post) => (
                    <BlogCard
                      key={post.id}
                      post={post}
                      canManage={isOwner}
                      showStatus={isOwner}
                      isDeleting={deletingBlogId === post.id}
                      onDelete={async (idOrSlug) => {
                        setBlogActionError(null);
                        setDeletingBlogId(idOrSlug);
                        try {
                          await deleteBlogMutation.mutateAsync(idOrSlug);
                        } catch (error) {
                          setBlogActionError(
                            getApiErrorMessage(error, 'Unable to delete article.'),
                          );
                        } finally {
                          setDeletingBlogId(null);
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sidebar: Connection Information & Community Directory */}
          <aside className="space-y-6">
            <section
              aria-labelledby="connections-heading"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h2 id="connections-heading" className="text-base font-semibold text-[#0F172A]">
                  Network &amp; Connections
                </h2>
                <Users className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-center">
                <div>
                  <p className="font-mono text-lg font-bold text-[#0F172A]">
                    {profile.connectionCount}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Connections</p>
                </div>
                <div className="border-x border-slate-200">
                  <p className="font-mono text-lg font-bold text-[#0F172A]">
                    {profile.projects.length}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">Projects</p>
                </div>
                <div>
                  <p className="font-mono text-lg font-bold text-[#0F172A]">{totalEndorsements}</p>
                  <p className="text-[11px] font-medium text-slate-500">Endorsements</p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-slate-600">
                {profile.connectionCount > 0
                  ? `${isOwner ? 'You have' : `${profile.name} has`} ${profile.connectionCount} accepted developer ${
                      profile.connectionCount === 1 ? 'connection' : 'connections'
                    } in the DevConnect network.`
                  : `${isOwner ? 'Your network is getting started.' : `${profile.name} has 0 connections yet.`} Build out skills and projects to connect with peers.`}
              </p>

              {isOwner && (
                <Link
                  to="/connections"
                  className="mt-4 inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-slate-50"
                >
                  Manage connections &amp; requests
                </Link>
              )}

              {canQueryRelationship && mutualConnectionsQuery.data && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Mutual Connections ({mutualConnectionsQuery.data.count})
                  </p>
                  {mutualConnectionsQuery.data.count === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-500">
                      No mutual connections with {profile.name} yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {mutualConnectionsQuery.data.mutualConnections.map((mutual) => (
                        <li key={mutual.id}>
                          <Link
                            to={`/developers/${encodeURIComponent(mutual.username)}`}
                            className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:text-[#1E3A8A]"
                          >
                            <AvatarDisplay
                              name={mutual.name}
                              avatarUrl={mutual.avatar}
                              size="sm"
                              className="h-6 w-6 text-[10px]"
                            />
                            <span className="truncate">{mutual.name}</span>
                            <span className="ml-auto font-mono text-[11px] text-slate-500">
                              @{mutual.username}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {isOwner && isMyProfile(profile) && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Account Email (Private)
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-700">
                    {profile.email}
                  </p>
                </div>
              )}
            </section>

            <section
              aria-labelledby="recent-endorsements-heading"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="recent-endorsements-heading"
                  className="text-base font-semibold text-[#0F172A]"
                >
                  Recent Endorsements
                </h2>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                  {totalEndorsements} total
                </span>
              </div>

              {recentEndorsements.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  {isOwner
                    ? 'Endorsements from connected peers will appear here.'
                    : `No endorsements recorded for ${profile.name} yet.`}
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {recentEndorsements.map((endorsement) => (
                    <li
                      key={endorsement.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2"
                    >
                      <Link
                        to={`/developers/${encodeURIComponent(endorsement.endorsedBy.username)}`}
                        className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#0F172A] hover:text-[#1E3A8A]"
                      >
                        <AvatarDisplay
                          name={endorsement.endorsedBy.name}
                          avatarUrl={endorsement.endorsedBy.avatar}
                          size="sm"
                          className="h-6 w-6 text-[10px]"
                        />
                        <span className="truncate">{endorsement.endorsedBy.name}</span>
                      </Link>
                      <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A8A]">
                        {endorsement.skillName}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="discover-heading"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="discover-heading" className="text-base font-semibold text-[#0F172A]">
                  Explore Developers
                </h2>
                <Link
                  to="/developers"
                  className="text-xs font-semibold text-[#1E3A8A] hover:text-blue-700"
                >
                  View all
                </Link>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Preview public developer profiles across DevConnect.
              </p>

              <ul className="mt-4 space-y-2.5">
                {peerSuggestions.map((peer) => (
                  <li key={peer.username}>
                    <Link
                      to={`/developers/${peer.username}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 transition-colors hover:border-[#1E3A8A]/40 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F172A]">{peer.name}</p>
                        <p className="truncate text-xs text-slate-500">{peer.role}</p>
                      </div>
                      <span className="ml-2 shrink-0 font-mono text-xs font-medium text-[#1E3A8A]">
                        @{peer.username}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>

      {isOwner && isMyProfile(profile) && (
        <>
          {isEditModalOpen && (
            <EditProfileModal
              key={profile.id}
              profile={profile}
              onClose={() => setIsEditModalOpen(false)}
            />
          )}
          {isProjectModalOpen && (
            <ProjectModal
              key={editingProject?.id ?? 'new-project'}
              project={editingProject}
              onClose={() => {
                setIsProjectModalOpen(false);
                setEditingProject(null);
              }}
            />
          )}
        </>
      )}
    </AppShell>
  );
}
