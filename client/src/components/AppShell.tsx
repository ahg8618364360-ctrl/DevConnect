import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Code2, Loader2, LogOut, Menu, Search, User, X } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCurrentUser, useLogoutMutation } from '../hooks/useAuth';
import { useReceivedRequests } from '../hooks/useConnections';
import { AvatarDisplay } from './AvatarDisplay';
import { NotificationBell } from './NotificationBell';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user } = useCurrentUser();
  const { data: receivedRequests } = useReceivedRequests(Boolean(user));
  const pendingCount = receivedRequests?.length ?? 0;
  const logoutMutation = useLogoutMutation();
  const [searchUsername, setSearchUsername] = useState('');
  const [openedForPath, setOpenedForPath] = useState<string | null>(null);
  const mobileMenuOpen = openedForPath === location.pathname;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenedForPath(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      setOpenedForPath(null);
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
    setOpenedForPath(null);
    navigate(`/developers/${encodeURIComponent(cleaned)}`);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-lg px-2 py-1.5 text-[13px] font-medium transition-colors xl:px-3 xl:text-sm ${
      isActive ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'
    }`;

  const mobileNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive ? 'bg-white/15 text-white' : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0A192F] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 xl:gap-5">
            <Link to="/" className="flex shrink-0 items-center gap-2.5 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A8A] ring-1 ring-blue-400/30">
                <Code2 className="h-4 w-4 text-white" aria-hidden="true" />
              </div>
              <span className="text-base font-bold tracking-tight">DevConnect</span>
            </Link>

            <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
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
                      <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-blue-500 px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-white">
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

          <div className="flex shrink-0 items-center justify-end gap-2 xl:gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="hidden w-36 items-center lg:flex xl:w-52"
              role="search"
              aria-label="Find developer by username"
            >
              <div className="relative flex w-full items-center">
                <Search
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchUsername}
                  onChange={(event) => setSearchUsername(event.target.value)}
                  placeholder="@username…"
                  aria-label="Lookup developer username"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900/70 py-1.5 pr-9 pl-7 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none xl:pr-12 xl:pl-8"
                />
                <button
                  type="submit"
                  className="absolute right-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white xl:right-1.5 xl:px-2"
                >
                  Go
                </button>
              </div>
            </form>

            {user ? (
              <div className="flex items-center gap-2 xl:gap-3">
                <NotificationBell />
                <Link
                  to="/profile"
                  className="flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-white/10 xl:px-2"
                >
                  <AvatarDisplay name={user.name} avatarUrl={user.avatar} size="sm" />
                  <div className="hidden text-left xl:block">
                    <p className="max-w-[9rem] truncate text-xs leading-tight font-semibold text-white">
                      {user.name}
                    </p>
                    <p className="max-w-[9rem] truncate font-mono text-[11px] text-slate-300">
                      @{user.username}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-2.5 text-xs font-medium whitespace-nowrap text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:inline-flex xl:h-10 xl:px-3"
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
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/login"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 px-3 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10"
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-10 items-center rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                >
                  Join DevConnect
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                setOpenedForPath((prev) => (prev === location.pathname ? null : location.pathname))
              }
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900/60 text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-navigation-drawer"
            className="border-t border-slate-800 bg-[#0A192F] px-4 py-4 sm:px-6 lg:hidden"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="mb-4"
              role="search"
              aria-label="Find developer by username on mobile"
            >
              <div className="relative flex w-full items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchUsername}
                  onChange={(event) => setSearchUsername(event.target.value)}
                  placeholder="Lookup @username…"
                  aria-label="Lookup developer username"
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900/70 pr-14 pl-9 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Go
                </button>
              </div>
            </form>

            <nav aria-label="Mobile" className="space-y-1">
              {user && (
                <>
                  <NavLink to="/" end className={mobileNavLinkClass}>
                    <span>Overview</span>
                  </NavLink>
                  <NavLink to="/profile" className={mobileNavLinkClass}>
                    <span>My Profile</span>
                  </NavLink>
                  <NavLink to="/connections" className={mobileNavLinkClass}>
                    <span>Connections</span>
                    {pendingCount > 0 && (
                      <span className="rounded-full bg-blue-500 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {pendingCount}
                      </span>
                    )}
                  </NavLink>
                  <NavLink to="/notifications" className={mobileNavLinkClass}>
                    <span>Notifications</span>
                  </NavLink>
                </>
              )}
              <NavLink to="/developers" end className={mobileNavLinkClass}>
                <span>Developers</span>
              </NavLink>
              <NavLink to="/blogs" className={mobileNavLinkClass}>
                <span>Technical Blog</span>
              </NavLink>
              <NavLink to="/developers/adarsh_dev" className={mobileNavLinkClass}>
                <span>Featured Profile</span>
              </NavLink>
            </nav>

            <div className="mt-4 border-t border-slate-800 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-3 text-sm font-medium text-slate-100 hover:bg-slate-800 disabled:opacity-60"
                >
                  {logoutMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Sign out</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 text-sm font-medium text-slate-100 hover:bg-white/10"
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                  <Link
                    to="/register"
                    className="flex h-10 items-center justify-center rounded-lg bg-[#1E3A8A] px-3 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Join DevConnect
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
