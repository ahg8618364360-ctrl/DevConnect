import { useState, type FormEvent, type ReactNode } from 'react';
import { Code2, Loader2, LogOut, Search, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useCurrentUser, useLogoutMutation } from '../hooks/useAuth';
import { useReceivedRequests } from '../hooks/useConnections';
import { AvatarDisplay } from './AvatarDisplay';
import { NotificationBell } from './NotificationBell';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { data: receivedRequests } = useReceivedRequests(Boolean(user));
  const pendingCount = receivedRequests?.length ?? 0;
  const logoutMutation = useLogoutMutation();
  const [searchUsername, setSearchUsername] = useState('');

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      navigate('/login', { replace: true });
    } catch {
      // Logout mutation state exposes error inline if needed.
    }
  };

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = searchUsername.trim().replace(/^@+/, '');
    if (!cleaned) {
      return;
    }
    setSearchUsername('');
    navigate(`/developers/${encodeURIComponent(cleaned)}`);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0A192F] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A8A] ring-1 ring-blue-400/30">
                <Code2 className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <span className="text-base font-bold tracking-tight">DevConnect</span>
            </Link>

            <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
              {user && (
                <>
                  <NavLink to="/" end className={navLinkClass}>
                    Overview
                  </NavLink>
                  <NavLink to="/profile" className={navLinkClass}>
                    My Profile
                  </NavLink>
                  <NavLink to="/connections" className={navLinkClass}>
                    <span>Connections</span>
                    {pendingCount > 0 && (
                      <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-blue-500 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                        {pendingCount}
                      </span>
                    )}
                  </NavLink>
                </>
              )}
              <NavLink to="/developers" end className={navLinkClass}>
                Developers
              </NavLink>
              <NavLink to="/blogs" className={navLinkClass}>
                Technical Blog
              </NavLink>
              <NavLink to="/developers/adarsh_dev" className={navLinkClass}>
                Featured Profile
              </NavLink>
            </nav>
          </div>

          <div className="flex flex-1 items-center justify-end gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="hidden max-w-xs flex-1 items-center md:flex"
              role="search"
              aria-label="Find developer by username"
            >
              <div className="relative flex w-full items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchUsername}
                  onChange={(event) => setSearchUsername(event.target.value)}
                  placeholder="Lookup @username…"
                  aria-label="Lookup developer username"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/70 py-1.5 pr-14 pl-8 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  Go
                </button>
              </div>
            </form>

            {user ? (
              <div className="flex items-center gap-3">
                <NotificationBell />
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-lg px-2 py-1 transition-colors hover:bg-white/10"
                >
                  <AvatarDisplay name={user.name} avatarUrl={user.avatar} size="sm" />
                  <div className="hidden text-left sm:block">
                    <p className="text-xs font-semibold leading-tight text-white">{user.name}</p>
                    <p className="font-mono text-[11px] text-slate-300">@{user.username}</p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {logoutMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  Join DevConnect
                </Link>
              </div>
            )}
          </div>
        </div>

        {user && (
          <nav
            aria-label="Mobile"
            className="flex items-center gap-2 border-t border-slate-800 px-4 py-2 sm:hidden"
          >
            <NavLink to="/" end className={navLinkClass}>
              Overview
            </NavLink>
            <NavLink to="/profile" className={navLinkClass}>
              My Profile
            </NavLink>
            <NavLink to="/connections" className={navLinkClass}>
              Connections{pendingCount > 0 ? ` (${pendingCount})` : ''}
            </NavLink>
            <NavLink to="/notifications" className={navLinkClass}>
              Notifications
            </NavLink>
            <NavLink to="/developers" end className={navLinkClass}>
              Developers
            </NavLink>
            <NavLink to="/blogs" className={navLinkClass}>
              Blog
            </NavLink>
            <NavLink to="/developers/adarsh_dev" className={navLinkClass}>
              Featured
            </NavLink>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
