# DevConnect

Full-stack Developer Networking & Portfolio Platform built with a TypeScript npm workspaces monorepo (`client`, `server`, and `shared`).

DevConnect gives software developers a dedicated space to build an engineering profile, showcase projects, write technical Markdown blog posts with syntax highlighting, discover peers by skill and location, form mutual developer connections, endorse skills, receive real-time Socket.io notifications, and review live metrics on a personalized dashboard.

## Monorepo Structure

```text
DevConnect/
├── client/                  # React 19 + Vite + TypeScript + Tailwind CSS v4 frontend (+ Vitest)
├── server/                  # Node.js + Express 5 + Prisma ORM + Socket.io backend (+ Jest & tsx tests)
├── shared/                  # Shared DTO types, API route constants, and format utilities (@devconnect/shared)
├── docs/                    # Architecture, schema, API, user flow, installation, deployment, test & demo docs
├── .env.example             # Root environment variable reference
├── .gitignore
├── .prettierrc / eslint.config.mjs
├── docker-compose.yml       # Local PostgreSQL service for development & integration testing
├── railway.json             # Railway production build & deploy manifest for the Express backend
└── package.json             # npm workspaces & root scripts
```

## Core Features

- **Authentication & Sessions**: Email/password registration and login with `bcrypt` (`12` rounds), HTTP-only HS256 JWT cookies, remember-me vs session cookie lifetimes, rate limiting, Origin/Referer validation on state-changing requests when those headers are supplied, and optional GitHub OAuth 2.0 flow.
- **Developer Profiles & Media**: Public profile pages (`/developers/:username`), bio/location/social links, avatar uploads validated by MIME type + magic bytes (2 MB cap) via Multer & Cloudinary, and skill CRUD.
- **Portfolio Projects**: Full project showcase CRUD (`title`, `description`, `techStack`, `githubUrl`, `liveUrl`) with author ownership checks.
- **Technical Blog Engine**: Markdown editor with live preview and syntax highlighting, XSS-safe link sanitization, draft/published workflow, and author-only draft isolation.
- **Developer Discovery**: Paginated, sortable directory (`GET /api/users`) with debounced search by name/`@username`, skill filtering, and location filtering.
- **Connections Graph**: Transaction-safe & advisory-locked connection requests (`PENDING`, `ACCEPTED`, `REJECTED`), incoming/sent request management, mutual connection lookup, and connection removal.
- **Skill Endorsements**: Peer-validated skill endorsements restricted to accepted connections, preventing self-endorsements and duplicate endorsements, plus popular skill aggregation.
- **Real-Time Notifications**: Authenticated Socket.io rooms (`user:<id>`) pushing persistent DB notifications for connection requests, accepted invitations, and skill endorsements, paired with unread count badges and mark-as-read controls.
- **Personalized Dashboard**: Live PostgreSQL stats, recent activity feed, shared-skill developer suggestions, trending blog posts, unread notifications, and quick actions.

## Technology Stack

- **Frontend**: React 19, Vite 8, React Router v7, TanStack React Query v5, Zustand v5, Tailwind CSS v4, Lucide React, Socket.io Client, Vitest + React Testing Library
- **Backend**: Node.js >= 20.19, Express 5, TypeScript, Prisma ORM 7 (`@prisma/adapter-pg` + `pg`), PostgreSQL 16, Socket.io 4, Zod 4, `bcrypt`, `jsonwebtoken`, Multer, Cloudinary, Jest + `ts-jest`
- **Shared & Tooling**: `@devconnect/shared`, npm workspaces, ESLint 10, Prettier 3, Concurrently, `tsx`

## Quick Start

See the full [Installation Guide](./docs/INSTALLATION.md) for prerequisites and Docker/PostgreSQL setup.

```bash
npm ci
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run prisma:generate
npm run prisma:deploy
npm run dev
```

- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`
- **Health Check**: `GET http://localhost:5000/api/health`

## Root Scripts

| Script                            | Description                                                             |
| --------------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                     | Build `shared` and start `server` and `client` concurrently             |
| `npm run dev:server`              | Build `shared` and start Express dev server                             |
| `npm run dev:client`              | Build `shared` and start Vite dev server                                |
| `npm run build`                   | Build `shared`, `server`, and `client` production bundles               |
| `npm run start`                   | Start compiled production backend (`npm run start -w server`)           |
| `npm run typecheck`               | Run TypeScript type-checking across all workspaces                      |
| `npm run lint`                    | Run ESLint across the monorepo                                          |
| `npm run format` / `format:check` | Format or verify Prettier formatting                                    |
| `npm run test:client`             | Run Vitest unit & component suite in `client/`                          |
| `npm run test:server`             | Run `tsx --test` integration suites and Jest QA suite in `server/`      |
| `npm run prisma:generate`         | Generate Prisma Client in `server/src/generated/prisma`                 |
| `npm run prisma:validate`         | Validate `server/prisma/schema.prisma`                                  |
| `npm run prisma:deploy`           | Apply pending Prisma migrations (`prisma migrate deploy`)               |
| `npm run prisma:seed`             | Seed sample development data (local dev only — never run in production) |

> **Windows PowerShell note**: Use `npm.cmd` / `npx.cmd` when PowerShell script execution policies restrict `.ps1` wrappers.

## Documentation Index

- [Client Workspace README](./client/README.md)
- [Server Workspace README](./server/README.md)
- [Installation Guide](./docs/INSTALLATION.md)
- [Environment Variable Guide](./docs/ENVIRONMENT_VARIABLES.md)
- [Database Schema Diagram](./docs/DATABASE_SCHEMA.md)
- [API Endpoint Documentation](./docs/API_DOCUMENTATION.md)
- [User Flow Diagrams](./docs/USER_FLOWS.md)
- [Test Results Report](./docs/TEST_RESULTS.md)
- [Deployment Instructions](./docs/DEPLOYMENT.md)
- [Seven-Minute Demo Script](./docs/DEMO_SCRIPT.md)


## Final Submission Checklist

| Assignment Deliverable | Status / Location |
|---|---|
| Monorepo source code | GitHub repository: https://github.com/ahg8618364360-ctrl/DevConnect |
| Live frontend deployment | Pending Vercel deployment |
| Live backend deployment | Pending Railway deployment |
| Database schema and API documentation | [Database Schema](./docs/DATABASE_SCHEMA.md) � [API Documentation](./docs/API_DOCUMENTATION.md) |
| User-flow diagrams | [User Flows](./docs/USER_FLOWS.md) |
| Frontend and backend test results | [Test Results Report](./docs/TEST_RESULTS.md) � 65 local automated tests passed |
| Seven-minute project demonstration | [Demo Script](./docs/DEMO_SCRIPT.md) � recording/link pending |

**Deployment note:** Live deployment URLs and production end-to-end verification must be added after successful deployment. Local build and test success does not mean the application is deployed.


