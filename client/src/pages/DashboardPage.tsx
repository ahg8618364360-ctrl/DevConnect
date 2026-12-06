import { useState } from 'react';
import type { DashboardActivityType } from '@devconnect/shared';
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Database,
  FolderGit2,
  Loader2,
  MapPin,
  PenSquare,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AvatarDisplay } from '../components/AvatarDisplay';
import { ConnectionActionButton } from '../components/ConnectionActionButton';
import { DashboardSkeleton } from '../components/LoadingSkeletons';
import { NotificationTypeIcon } from '../components/NotificationBell';
import { useCurrentUser } from '../hooks/useAuth';
import { useDashboard } from '../hooks/useDashboard';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useMarkNotificationReadMutation } from '../hooks/useNotifications';
import { getApiErrorMessage } from '../lib/api';
import { estimateReadingMinutes } from '../lib/markdown';
import { formatNotificationRelativeTime, getNotificationDestination } from '../lib/notifications';
import { useAppStore } from '../store/useAppStore';

function ActivityTypeIcon({ type }: { type: DashboardActivityType }) {
  switch (type) {
    case 'CONNECTION_ACCEPTED':
      return <UserCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />;
    case 'SKILL_ENDORSED':
      return <Award className="h-4 w-4 text-amber-600" aria-hidden="true" />;
    case 'PROJECT_CREATED':
      return <FolderGit2 className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />;
    case 'BLOG_PUBLISHED':
      return <BookOpen className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />;
  }
}

export function DashboardPage() {
  const { data: currentUser } = useCurrentUser();
  const dashboardQuery = useDashboard(Boolean(currentUser));
  const markReadMutation = useMarkNotificationReadMutation();
  const { autoRefresh, toggleAutoRefresh, incrementRefreshCount } = useAppStore();
  const healthQuery = useHealthCheck(autoRefresh);

  const [suggestionFeedback, setSuggestionFeedback] = useState<{
    userId: string;
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [busyNotifId, setBusyNotifId] = useState<string | null>(null);

  const handleRefreshHealth = () => {
    incrementRefreshCount();
    void healthQuery.refetch();
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    setBusyNotifId(notificationId);
    try {
      await markReadMutation.mutateAsync(notificationId);
    } finally {
      setBusyNotifId(null);
    }
  };

  if (dashboardQuery.isLoading) {
    return (
      <AppShell>
        <DashboardSkeleton />
      </AppShell>
    );
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <AppShell>
        <div
          role="alert"
          className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs"
        >
          <h1 className="text-lg font-bold text-[#0F172A]">Unable to load your dashboard</h1>
          <p className="mt-1.5 text-sm text-rose-700">
            {getApiErrorMessage(
              dashboardQuery.error,
              'Could not load personalized workspace metrics from the server.',
            )}
          </p>
          <button
            type="button"
            onClick={() => void dashboardQuery.refetch()}
            className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      </AppShell>
    );
  }

  const {
    user,
    stats,
    recentActivity,
    suggestedDevelopers,
    trendingPosts,
    trendingCriteria,
    recentNotifications,
  } = dashboardQuery.data;

  const statCards = [
    {
      label: 'Connections',
      value: stats.connectionsCount,
      detail:
        stats.pendingReceivedCount > 0
          ? `${stats.pendingReceivedCount} incoming pending`
          : stats.pendingSentCount > 0
            ? `${stats.pendingSentCount} awaiting reply`
            : 'Accepted developer peers',
      href: '/connections',
      icon: Users,
    },
    {
      label: 'Projects',
      value: stats.projectsCount,
      detail: `${stats.publishedBlogsCount} published ${
        stats.publishedBlogsCount === 1 ? 'article' : 'articles'
      }`,
      href: '/profile',
      icon: FolderGit2,
    },
    {
      label: 'Endorsements',
      value: stats.endorsementsCount,
      detail: `Across ${stats.skillsCount} listed ${stats.skillsCount === 1 ? 'skill' : 'skills'}`,
      href: '/profile',
      icon: Award,
    },
    {
      label: 'Notifications',
      value: stats.unreadNotificationsCount,
      detail:
        stats.unreadNotificationsCount === 0
          ? 'All caught up'
          : `${stats.unreadNotificationsCount} unread alerts`,
      href: '/notifications',
      icon: Bell,
    },
  ] as const;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 1 & 2 & 10. Welcome Section, User Profile Summary & Quick Actions */}
        <section
          aria-label="Welcome and user profile summary"
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
        >
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="flex min-w-0 items-start gap-4">
              <Link to="/profile" className="shrink-0">
                <AvatarDisplay name={user.name} avatarUrl={user.avatar} size="lg" />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
                  Personalized Workspace
                </p>
                <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[#0F172A] sm:text-2xl">
                  Welcome back, {user.name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                  <span className="font-mono font-medium text-[#1E3A8A]">@{user.username}</span>
                  {user.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span>{user.location}</span>
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-slate-600">
                  {user.bio?.trim() ||
                    'Complete your developer profile with skills and projects to get stronger peer matches.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 lg:justify-end">
              <Link
                to="/developers"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
              >
                <Compass className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>Discover</span>
              </Link>
              <Link
                to="/connections"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
              >
                <Users className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>Connections</span>
              </Link>
              <Link
                to="/blogs/new"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
              >
                <PenSquare className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>Write Article</span>
              </Link>
              <Link
                to="/profile"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
              >
                <span>Open My Profile</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* 3, 4 & 5. Statistics Cards (Connections, Projects, Endorsements, Unread Notifications) */}
        <section
          aria-label="Developer statistics"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.href}
                className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-[#1E3A8A]/45 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    {card.label}
                  </p>
                  <Icon className="h-4 w-4 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
                </div>
                <p className="mt-2.5 font-mono text-2xl font-bold text-[#0F172A] group-hover:text-[#1E3A8A] sm:text-3xl">
                  {card.value}
                </p>
                <p className="mt-1 text-xs text-slate-600">{card.detail}</p>
              </Link>
            );
          })}
        </section>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Column: Suggested Developers + Trending Blog Posts */}
          <div className="space-y-6 lg:col-span-7">
            {/* 7. Suggested Developers */}
            <section
              aria-labelledby="suggested-developers-heading"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="suggested-developers-heading"
                    className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]"
                  >
                    <UserPlus className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
                    <span>Suggested Developers</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Matched by shared technical stack and community endorsements, excluding active
                    connections.
                  </p>
                </div>
                <Link
                  to="/developers"
                  className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  Explore all
                </Link>
              </div>

              {suggestedDevelopers.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
                  <Users className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                    No new suggestions right now
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    You have already connected with or invited all currently registered developers.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  {suggestedDevelopers.map((dev) => {
                    const cardNotice =
                      suggestionFeedback?.userId === dev.id ? suggestionFeedback : null;
                    return (
                      <li
                        key={dev.id}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 transition-colors hover:border-slate-300"
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <Link
                              to={`/developers/${encodeURIComponent(dev.username)}`}
                              className="shrink-0"
                            >
                              <AvatarDisplay name={dev.name} avatarUrl={dev.avatar} size="md" />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/developers/${encodeURIComponent(dev.username)}`}
                                className="block truncate text-sm font-bold text-[#0F172A] hover:text-[#1E3A8A]"
                              >
                                {dev.name}
                              </Link>
                              <p className="truncate font-mono text-xs text-slate-500">
                                @{dev.username}
                              </p>
                              {dev.location && (
                                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                                  <MapPin className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                  <span className="truncate">{dev.location}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A]">
                            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{dev.suggestionReason}</span>
                          </p>

                          {dev.skills.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {dev.skills.map((skillName) => (
                                <span
                                  key={skillName}
                                  className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                                >
                                  {skillName}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 space-y-2 border-t border-slate-200/80 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Link
                              to={`/developers/${encodeURIComponent(dev.username)}`}
                              className="text-xs font-semibold text-slate-700 hover:text-[#1E3A8A]"
                            >
                              View profile
                            </Link>
                            <ConnectionActionButton
                              targetUserId={dev.id}
                              relationship="NONE"
                              connectionId={null}
                              compact
                              onStatusFeedback={(notice) =>
                                setSuggestionFeedback({ userId: dev.id, ...notice })
                              }
                            />
                          </div>

                          {cardNotice && (
                            <p
                              role={cardNotice.kind === 'error' ? 'alert' : 'status'}
                              className={`text-[11px] font-medium ${
                                cardNotice.kind === 'error' ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              {cardNotice.message}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* 8. Trending Blog Posts */}
            <section
              aria-labelledby="trending-blogs-heading"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2
                    id="trending-blogs-heading"
                    className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]"
                  >
                    <TrendingUp className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
                    <span>Trending Technical Articles</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">{trendingCriteria}</p>
                </div>
                <Link to="/blogs" className="text-xs font-semibold text-[#1E3A8A] hover:underline">
                  All articles
                </Link>
              </div>

              {trendingPosts.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-8 text-center">
                  <BookOpen className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                    No published articles yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Share an architecture post or engineering walkthrough with the DevConnect
                    community.
                  </p>
                  <Link
                    to="/blogs/new"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Write first article</span>
                  </Link>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {trendingPosts.map(({ post, rankingNote }) => (
                    <li key={post.id} className="py-4 first:pt-1 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <Link
                          to={`/developers/${encodeURIComponent(post.author.username)}`}
                          className="inline-flex items-center gap-2 font-medium text-[#0F172A] hover:text-[#1E3A8A]"
                        >
                          <AvatarDisplay
                            name={post.author.name}
                            avatarUrl={post.author.avatar}
                            size="sm"
                            className="h-6 w-6 text-[10px]"
                          />
                          <span>{post.author.name}</span>
                        </Link>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
                          {rankingNote}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-bold tracking-tight text-[#0F172A]">
                        <Link
                          to={`/blogs/${encodeURIComponent(post.slug)}`}
                          className="hover:text-[#1E3A8A]"
                        >
                          {post.title}
                        </Link>
                      </h3>
                      {post.excerpt && (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{post.excerpt}</p>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>
                              {new Intl.DateTimeFormat('en-US', {
                                month: 'short',
                                day: 'numeric',
                              }).format(new Date(post.createdAt))}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>{estimateReadingMinutes(post.content)} min read</span>
                          </span>
                        </div>

                        <Link
                          to={`/blogs/${encodeURIComponent(post.slug)}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline"
                        >
                          <span>Read article</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Secondary Column: Recent Activity Feed, Recent Notifications, System Health */}
          <div className="space-y-6 lg:col-span-5">
            {/* 6. Recent Activity Feed */}
            <section
              aria-labelledby="recent-activity-heading"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="recent-activity-heading"
                  className="flex items-center gap-2 text-base font-semibold text-[#0F172A]"
                >
                  <Activity className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <span>Recent Network Activity</span>
                </h2>
                <span className="font-mono text-xs text-slate-500">{recentActivity.length}</span>
              </div>

              {recentActivity.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
                  <p className="text-xs font-medium text-slate-700">No network activity yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Connect with peers, publish a project, or share a blog post to populate your
                    feed.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {recentActivity.map((item) => (
                    <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        to={item.href}
                        className="group flex items-start gap-3 rounded-lg transition-colors"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC]">
                          <ActivityTypeIcon type={item.type} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs leading-snug font-semibold text-[#0F172A] group-hover:text-[#1E3A8A]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {item.description}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-400">
                          {formatNotificationRelativeTime(item.createdAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 9. Recent Notifications */}
            <section
              aria-labelledby="dashboard-notifications-heading"
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="dashboard-notifications-heading"
                  className="flex items-center gap-2 text-base font-semibold text-[#0F172A]"
                >
                  <Bell className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <span>Recent Notifications</span>
                </h2>
                <Link
                  to="/notifications"
                  className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  View all
                </Link>
              </div>

              {recentNotifications.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center">
                  <p className="text-xs font-medium text-slate-700">No notifications yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Connection requests, acceptances, and skill endorsements appear here live.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {recentNotifications.map((notif) => (
                    <li
                      key={notif.id}
                      className={`flex items-start justify-between gap-3 rounded-lg px-2 py-2.5 ${
                        notif.read ? '' : 'bg-blue-50/50'
                      }`}
                    >
                      <Link
                        to={getNotificationDestination(notif)}
                        onClick={() => {
                          if (!notif.read) {
                            void handleMarkNotificationRead(notif.id);
                          }
                        }}
                        className="flex min-w-0 flex-1 items-start gap-2.5"
                      >
                        <div className="mt-0.5 shrink-0">
                          <NotificationTypeIcon type={notif.type} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs leading-snug font-medium text-[#0F172A] hover:text-[#1E3A8A]">
                            {notif.message}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {formatNotificationRelativeTime(notif.createdAt)}
                          </p>
                        </div>
                      </Link>

                      {!notif.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkNotificationRead(notif.id)}
                          disabled={busyNotifId === notif.id}
                          aria-label="Mark notification as read"
                          title="Mark as read"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#1E3A8A] hover:bg-blue-100 disabled:opacity-50"
                        >
                          {busyNotifId === notif.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Backend Connectivity Status */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">Platform Connectivity</h2>
                </div>
                {healthQuery.data && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {healthQuery.data.status} • {healthQuery.data.database.status}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={toggleAutoRefresh}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-[#1E3A8A]"
                  />
                  <span>Auto-refresh every 15s</span>
                </label>
                <button
                  type="button"
                  onClick={handleRefreshHealth}
                  disabled={healthQuery.isFetching}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${healthQuery.isFetching ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Check now</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
