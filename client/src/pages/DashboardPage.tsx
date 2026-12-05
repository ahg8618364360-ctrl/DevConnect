import { formatUptime } from '@devconnect/shared';
import { Code2, Loader2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCurrentUser, useLogoutMutation } from '../hooks/useAuth';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { useAppStore } from '../store/useAppStore';

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const logoutMutation = useLogoutMutation();
  const { manualRefreshCount, autoRefresh, incrementRefreshCount, toggleAutoRefresh } =
    useAppStore();
  const { data: health, isLoading, isFetching, refetch } = useHealthCheck(autoRefresh);

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  const handleManualHealthCheck = () => {
    incrementRefreshCount();
    void refetch();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-[#0A192F] text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#0A192F]">
              <Code2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight">DevConnect</span>
          </div>

          <div className="flex items-center gap-4">
            {user ? (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-white">{user.name}</p>
                <p className="text-xs text-sky-200">@{user.username}</p>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              {logoutMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{logoutMutation.isPending ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Authenticated Session Active
              </span>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#0A192F]">
                Welcome back, {user?.name}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Your session is verified via an HTTP-only cookie with the Express backend.
              </p>
            </div>
          </div>

          {user ? (
            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium text-slate-500">Username</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#0A192F]">
                  @{user.username}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email</dt>
                <dd className="mt-1 truncate text-sm font-medium text-slate-800">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Member Since</dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }).format(new Date(user.createdAt))}
                </dd>
              </div>
            </dl>
          ) : null}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0A192F]">Backend Connectivity</h2>
              <p className="text-xs text-slate-500">
                GET /api/health &bull; Manual checks: {manualRefreshCount}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleAutoRefresh}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Auto-refresh: {autoRefresh ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={handleManualHealthCheck}
                disabled={isFetching}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A192F] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#132C4E] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
                <span>{isFetching ? 'Checking…' : 'Check API'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            {isLoading ? (
              <p className="text-sm text-slate-600">Checking backend health…</p>
            ) : health ? (
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">API Service</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-700">
                    {health.service} ({health.status})
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">PostgreSQL (Prisma)</dt>
                  <dd className="mt-0.5 font-semibold text-[#0A192F]">{health.database.status}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Server Uptime</dt>
                  <dd className="mt-0.5 font-mono text-xs text-slate-700">
                    {formatUptime(health.uptimeSeconds)}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  );
}
