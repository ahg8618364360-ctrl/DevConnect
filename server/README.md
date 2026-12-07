# DevConnect Server

Backend API and Socket.io service for DevConnect built with Node.js, Express 5, TypeScript, Prisma ORM 7 (`@prisma/adapter-pg` + `pg`), PostgreSQL, Zod 4, and Jest / `tsx --test`.

## Structure

```text
server/
├── prisma/
│   ├── migrations/         # Versioned SQL migrations (initial schema -> latest)
│   ├── schema.prisma       # PostgreSQL schema (User, Project, BlogPost, Skill, Endorsement, Connection, Notification)
│   └── seed.ts             # Local development seed script (do not run in production)
├── src/
│   ├── config/env.ts       # Environment validation & cookie/CORS/OAuth helpers
│   ├── controllers/        # Express handlers (auth, profile, project, blog, user, connection, endorsement, notification, dashboard)
│   ├── lib/                # Prisma PG singleton, Cloudinary uploader, authenticated Socket.io server
│   ├── middleware/         # Auth JWT middleware, Origin CSRF guard, rate limiter, Multer avatar validator, error handler
│   ├── routes/             # REST routers mounted under /api/*
│   ├── services/           # Transactional & business logic services
│   ├── types/              # Express Request user augmentation
│   ├── utils/              # bcrypt helpers, HS256 JWT & OAuth HMAC state helpers, AppError
│   ├── validators/         # Zod request & query schemas
│   ├── app.ts              # Express app factory (trust proxy in production, CORS, JSON, cookies, /api router)
│   └── index.ts            # HTTP + Socket.io bootstrap & SIGINT/SIGTERM graceful shutdown
├── tests/
│   ├── *.integration.test.ts      # 8 Node `tsx --test` multi-account integration suites (47 tests)
│   └── jest/backend.audit.jest.ts # Jest QA & security audit suite (4 end-to-end integration tests)
├── .env.example
├── jest.config.ts
├── package.json
├── prisma.config.ts
└── tsconfig.json
```

## API Overview

Base prefix: `/api` (full parameter & payload reference in [docs/API_DOCUMENTATION.md](../docs/API_DOCUMENTATION.md)):

- `GET /api/health` — Service health & PostgreSQL connectivity status
- `/api/auth/*` — Register, login, logout, current user (`/me`), and GitHub OAuth (`/github`, `/github/callback`)
- `/api/profiles/*` — Self profile/avatar/skills management & public profile lookup (`/:username`)
- `/api/projects/*` — Portfolio project CRUD & per-developer project listing
- `/api/blogs/*` — Technical blog CRUD, draft visibility isolation, & author/public feeds
- `/api/users` — Paginated, sortable developer search & filter discovery (`q`, `skill`, `location`, `page`, `limit`, `sort`)
- `/api/connections/*` — Send, accept, reject, cancel, remove, mutuals, status, & request lists
- `/api/endorsements/*` — Connection-gated skill endorsements & popular skill aggregation
- `/api/notifications/*` — Persistent notifications, unread count, single/bulk mark-as-read + Socket.io (`notification:new`, `notification:read`, `notification:read-all`)
- `/api/dashboard` — Authenticated summary counts, activity feed, suggested developers, trending posts, & notifications

## Environment Variables

Copy `server/.env.example` to `server/.env`. See [docs/ENVIRONMENT_VARIABLES.md](../docs/ENVIRONMENT_VARIABLES.md) for every variable and production Neon / Railway configuration details (including cross-origin `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true` when Vercel and Railway run on separate domains).

## Scripts

Run from repository root with `-w server`, or inside `server/`:

- `npm run dev`: Start Express API + Socket.io with `tsx watch`
- `npm run build`: Compile TypeScript to `dist/` (`shared` must be built first)
- `npm run start`: Run compiled production build (`node dist/index.js`)
- `npm run typecheck`: Run `tsc --noEmit`
- `npm run test`: Run all 8 `tsx --test` integration suites against PostgreSQL
- `npm run test:jest`: Run Jest QA & security integration suite (`node --experimental-vm-modules`)
- `npm run prisma:generate`: Generate Prisma Client
- `npm run prisma:validate`: Validate `prisma/schema.prisma`
- `npm run prisma:deploy`: Apply production migrations (`prisma migrate deploy`)
- `npm run prisma:seed`: Populate sample development data (development only)

## Production Security Notes (Railway)

- When `NODE_ENV=production`, `createApp()` sets `app.set('trust proxy', 1)` so `express-rate-limit` and request metadata respect Railway's reverse proxy headers cleanly.
- Never run `prisma:seed` against the production database.
