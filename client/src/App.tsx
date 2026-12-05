import { formatUptime } from '@devconnect/shared';
import { useHealthCheck } from './hooks/useHealthCheck';
import { useAppStore } from './store/useAppStore';

const WORKSPACES = [
  {
    name: 'client',
    stack: 'React + Vite + TypeScript + Tailwind CSS',
    state: 'TanStack React Query + Zustand',
  },
  {
    name: 'server',
    stack: 'Node.js + Express + TypeScript',
    state: 'Prisma ORM + PostgreSQL',
  },
  {
    name: 'shared',
    stack: 'TypeScript Types & Utilities',
    state: '@devconnect/shared workspace package',
  },
] as const;

export function App() {
  const { manualRefreshCount, autoRefresh, incrementRefreshCount, toggleAutoRefresh } =
    useAppStore();
  const { data, isLoading, isFetching, isError, error, refetch } = useHealthCheck(autoRefresh);

  const handleManualCheck = () => {
    incrementRefreshCount();
    void refetch();
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-3 border-b border-slate-800 pb-6">
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Day 1 — Monorepo Foundation
          </span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">DevConnect</h1>
        <p className="text-sm text-slate-400">
          Developer Networking &amp; Portfolio Platform — Workspace &amp; API connectivity check.
        </p>
      </header>

      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Backend Health Check</h2>
            <p className="text-xs text-slate-400">
              GET /api/health via TanStack React Query &bull; Manual checks: {manualRefreshCount}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleAutoRefresh}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Auto-refresh: {autoRefresh ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={handleManualCheck}
              disabled={isFetching}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {isFetching ? 'Checking...' : 'Check API'}
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/80 p-4">
          {isLoading ? (
            <p className="text-sm text-slate-400">Connecting to DevConnect API...</p>
          ) : isError ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-rose-400">API Connection Failed</p>
              <p className="text-xs text-slate-400">
                {error instanceof Error ? error.message : 'Unable to reach /api/health'}
              </p>
            </div>
          ) : data ? (
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-400">Service Status</dt>
                <dd className="mt-0.5 font-medium text-emerald-400">
                  {data.service} ({data.status})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Environment / Uptime</dt>
                <dd className="mt-0.5 font-medium text-slate-200">
                  {data.environment} &bull; {formatUptime(data.uptimeSeconds)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">PostgreSQL (Prisma)</dt>
                <dd className="mt-0.5 font-medium text-slate-200">
                  {data.database.status} —{' '}
                  <span className="text-xs text-slate-400">{data.database.message}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Last Timestamp</dt>
                <dd className="mt-0.5 font-mono text-xs text-slate-300">{data.timestamp}</dd>
              </div>
            </dl>
          ) : null}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {WORKSPACES.map((ws) => (
          <article key={ws.name} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h3 className="font-mono text-sm font-semibold text-sky-400">{ws.name}/</h3>
            <p className="mt-2 text-xs text-slate-200">{ws.stack}</p>
            <p className="mt-1 text-xs text-slate-400">{ws.state}</p>
          </article>
        ))}
      </section>
    </main>
  );
}

export default App;
