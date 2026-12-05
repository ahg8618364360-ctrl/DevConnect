import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { useCurrentUser } from '../hooks/useAuth';

function FullPageAuthSpinner() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white px-4 text-[#0A192F]"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-7 w-7 animate-spin text-[#1E3A8A]" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-600">Checking session…</p>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data: user, isLoading, isError, error } = useCurrentUser();

  if (isLoading) {
    return <FullPageAuthSpinner />;
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-6">
        <div className="max-w-md rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
          <h1 className="text-base font-semibold text-rose-900">Unable to verify session</h1>
          <p className="mt-2 text-sm text-rose-700">
            {error instanceof Error
              ? error.message
              : 'Backend authentication service is unreachable.'}
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading) {
    return <FullPageAuthSpinner />;
  }

  if (user) {
    const state = location.state as { from?: { pathname?: string } } | null;
    const target =
      state?.from?.pathname && state.from.pathname !== '/login' ? state.from.pathname : '/';
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
