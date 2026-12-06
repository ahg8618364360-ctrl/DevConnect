import type { ReactNode } from 'react';
import { Code2, FolderGit2, ShieldCheck, Users } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const PLATFORM_HIGHLIGHTS = [
  {
    icon: FolderGit2,
    title: 'Portfolio Showcase',
    detail: 'Publish engineering projects with verified tech stacks and live links.',
  },
  {
    icon: Users,
    title: 'Developer Network',
    detail: 'Connect with peers and exchange credible, skill-level endorsements.',
  },
  {
    icon: ShieldCheck,
    title: 'Session Security',
    detail: 'Protected by bcrypt hashing, HTTP-only cookies, and Origin guards.',
  },
] as const;

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12">
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#0A192F] px-6 py-8 text-white sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-[#0A192F] shadow-sm">
              <Code2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-white">DevConnect</span>
          </div>

          <div className="mt-4 lg:mt-8">
            <p className="text-xs font-semibold tracking-[0.08em] text-sky-200 uppercase">
              Developer Platform
            </p>
            <h2 className="mt-2 text-xl leading-[1.2] font-bold tracking-[-0.02em] text-white sm:text-2xl lg:mt-3 lg:text-3xl lg:leading-[1.15]">
              Your engineering identity, structured in one place.
            </h2>
            <p className="mt-2.5 hidden max-w-md text-sm leading-relaxed text-slate-300 sm:block lg:mt-4">
              Sign in to manage your developer profile, ship portfolio case studies, and connect
              with builders across the stack.
            </p>

            <ul className="mt-4 flex flex-wrap gap-2 lg:hidden">
              {PLATFORM_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.title}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-sky-100"
                  >
                    <Icon className="h-3.5 w-3.5 text-sky-200" aria-hidden="true" />
                    <span>{item.title}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <ul className="relative z-10 mt-10 hidden space-y-5 lg:block">
          {PLATFORM_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/10 text-sky-200">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="relative z-10 mt-12 hidden text-xs text-slate-400 lg:block">
          DevConnect &bull; Built with React, TypeScript, Express &amp; PostgreSQL
        </p>
      </aside>

      <main className="flex items-center justify-center bg-white px-5 py-10 sm:px-8 lg:col-span-7 lg:px-14 lg:py-12">
        <div className="w-full max-w-[440px]">
          <header className="mb-8">
            <h1 className="text-2xl leading-[1.2] font-bold tracking-[-0.015em] text-[#0A192F] sm:text-[28px]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>
          </header>

          {children}

          <footer className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
            {footer}
          </footer>
        </div>
      </main>
    </div>
  );
}
