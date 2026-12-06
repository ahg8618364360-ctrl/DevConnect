import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  PenSquare,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useCurrentUser } from '../hooks/useAuth';
import { useDeveloperEndorsements, usePopularSkills } from '../hooks/useEndorsements';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useMyProfile } from '../hooks/useProfile';
import { useAppStore } from '../store/useAppStore';

export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const { data: profile } = useMyProfile(Boolean(user));
  const { data: myEndorsements } = useDeveloperEndorsements(user?.id, Boolean(user));
  const { data: popularSkillsData } = usePopularSkills(5);
  const { autoRefresh, toggleAutoRefresh, incrementRefreshCount } = useAppStore();
  const healthQuery = useHealthCheck(autoRefresh);

  const handleRefreshHealth = () => {
    incrementRefreshCount();
    void healthQuery.refetch();
  };

  const featuredDevelopers = [
    { name: 'Adarsh Gowda', username: 'adarsh_dev', summary: 'Full-Stack TypeScript Engineer' },
    { name: 'Priya Sharma', username: 'priya_builds', summary: 'Frontend Architect & UI Systems' },
    { name: 'Marcus Chen', username: 'marcus_cloud', summary: 'Backend & PostgreSQL Specialist' },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Welcome / Profile CTA Banner */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:flex-row lg:items-center">
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#1E3A8A] uppercase">
              Developer Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
              Welcome back, {user?.name ?? 'Developer'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your developer profile, account settings, technical skills, and portfolio
              projects.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <Link
              to="/connections"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
            >
              <Users className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>My Connections</span>
            </Link>
            <Link
              to="/blogs"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
            >
              <BookOpen className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>Technical Blog</span>
            </Link>
            <Link
              to="/blogs/new"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] transition-colors hover:bg-slate-50"
            >
              <PenSquare className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>Write Article</span>
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Open My Profile</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Session & Profile Snapshot */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Authenticated Session Active
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Signed in via HTTP-only cookie authentication.
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            </div>

            {user && (
              <dl className="mt-5 space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Username</dt>
                  <dd className="font-mono font-medium text-[#0F172A]">@{user.username}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Email</dt>
                  <dd className="truncate font-mono text-xs text-slate-700">{user.email}</dd>
                </div>
                {profile && (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Skills listed</dt>
                      <dd className="font-mono font-semibold text-[#0F172A]">
                        {profile.skills.length}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Projects</dt>
                      <dd className="font-mono font-semibold text-[#0F172A]">
                        {profile.projects.length}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Connections</dt>
                      <dd className="font-mono font-semibold text-[#1E3A8A]">
                        {profile.connectionCount}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-slate-500">Total endorsements</dt>
                      <dd className="font-mono font-semibold text-[#1E3A8A]">
                        {myEndorsements?.totalEndorsements ??
                          profile.skills.reduce((sum, s) => sum + s.endorsementCount, 0)}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            )}

            {myEndorsements?.topSkills.length || popularSkillsData?.skills.length ? (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                {myEndorsements && myEndorsements.topSkills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                      <Award className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                      <span>Your top skills:</span>
                    </span>
                    {myEndorsements.topSkills.map((skill) => (
                      <span
                        key={skill.skillId}
                        className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 font-medium text-[#1E3A8A]"
                      >
                        {skill.name} ({skill.endorsementCount})
                      </span>
                    ))}
                  </div>
                )}
                {popularSkillsData && popularSkillsData.skills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                      <Sparkles className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                      <span>Popular on DevConnect:</span>
                    </span>
                    {popularSkillsData.skills.map((skill) => (
                      <Link
                        key={skill.name}
                        to="/developers"
                        className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 font-medium text-slate-700 hover:border-[#1E3A8A]/40 hover:text-[#1E3A8A]"
                      >
                        {skill.name} ({skill.endorsementCount})
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </section>

          {/* Backend Connectivity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">Backend Connectivity</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Express API &amp; PostgreSQL database health.
                </p>
              </div>
              <Database className="h-5 w-5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              {healthQuery.isLoading ? (
                <div role="status" aria-live="polite" className="animate-pulse space-y-2.5">
                  <span className="sr-only">Checking API and database status…</span>
                  <div className="flex justify-between">
                    <div className="h-4 w-20 rounded bg-slate-200" />
                    <div className="h-4 w-12 rounded bg-slate-200" />
                  </div>
                  <div className="flex justify-between">
                    <div className="h-4 w-20 rounded bg-slate-200" />
                    <div className="h-4 w-20 rounded bg-slate-200" />
                  </div>
                </div>
              ) : healthQuery.isError ? (
                <p className="text-sm text-rose-700" role="alert">
                  Unable to reach backend health endpoint.
                </p>
              ) : healthQuery.data ? (
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">API Status</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      {healthQuery.data.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Database</span>
                    <span className="font-mono text-xs font-medium text-[#0F172A]">
                      {healthQuery.data.database.status}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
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

        {/* Public Developer Profiles Showcase Links */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Featured Developers</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Browse public developer portfolios, skills, and project showcases.
              </p>
            </div>
            <Link
              to="/developers"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-slate-50"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Browse directory</span>
            </Link>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {featuredDevelopers.map((dev) => (
              <Link
                key={dev.username}
                to={`/developers/${dev.username}`}
                className="group rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 transition-colors hover:border-[#1E3A8A]/50 hover:bg-white"
              >
                <p className="font-semibold text-[#0F172A] group-hover:text-[#1E3A8A]">
                  {dev.name}
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-500">@{dev.username}</p>
                <p className="mt-2 text-xs text-slate-600">{dev.summary}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
