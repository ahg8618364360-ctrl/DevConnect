# DevConnect Client

Frontend workspace for DevConnect built with React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7, TanStack React Query v5, Zustand, Socket.io Client, and Vitest.

## Structure

```text
client/
├── src/
│   ├── components/         # AppShell, AuthLayout, Profile/Project/Blog/Skill/Notification UI & RouteGuards
│   ├── hooks/              # React Query hooks (useAuth, useProfile, useProjects, useBlogs, useUsers, useConnections, useEndorsements, useNotifications, useDashboard)
│   ├── lib/                # API fetch client, Markdown parser & XSS link sanitizer, syntax highlighter, form validation
│   ├── pages/              # Lazy-loaded routes (Dashboard, Profile, Developers, Connections, Blogs, Notifications, Auth)
│   ├── store/              # Zustand store (useAppStore)
│   ├── test/               # Vitest + React Testing Library unit/component suites & test fixtures
│   ├── App.tsx             # Route definitions with React.lazy + Suspense & Socket bridge
│   ├── index.css           # Tailwind CSS v4 styles
│   └── main.tsx            # React root with QueryClientProvider & BrowserRouter
├── .env.example            # Client environment template (VITE_API_URL)
├── index.html
├── package.json
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vercel.json             # Vercel monorepo build commands & SPA fallback rewrite
├── vite.config.ts          # Vite dev server proxy (/api & /socket.io -> localhost:5000)
└── vitest.config.ts        # jsdom test configuration
```

## Routes

- `/login`, `/register` — Public-only authentication pages (`PublicOnlyRoute`)
- `/`, `/profile`, `/connections`, `/notifications`, `/blogs/new`, `/blogs/:idOrSlug/edit` — Authenticated routes (`ProtectedRoute`)
- `/developers`, `/developers/:username`, `/blogs`, `/blogs/:idOrSlug` — Publicly browseable developer directory, profiles, and published blog posts

## Environment Variables

Copy `client/.env.example` to `client/.env`:

- `VITE_API_URL`: Backend API origin (for example `http://localhost:5000` locally or `https://<your-api>.up.railway.app` in Vercel production) without a trailing slash. If left unset locally, Vite proxies `/api` and `/socket.io` requests to `http://localhost:5000`.

## Scripts

Run from repository root using `-w client`, or inside `client/`:

- `npm run dev`: Start Vite dev server on `http://localhost:5173`
- `npm run build`: Run `tsc -b && vite build` (requires `@devconnect/shared` built first)
- `npm run preview`: Preview production bundle locally
- `npm run typecheck`: Run `tsc -b --noEmit`
- `npm run test`: Run Vitest frontend test suite (`vitest run`)

## Production Notes (Vercel)

[vercel.json](./vercel.json) configures Vite monorepo installation/build commands (`cd .. && npm ci`, `cd .. && npm run build -w shared && npm run build -w client`) and rewrites all routes (`/(.*)`) to `/index.html` so direct navigation to dynamic routes like `/developers/username` or `/blogs/slug` resolves cleanly without 404s.
