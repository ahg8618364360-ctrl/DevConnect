# DevConnect

Developer Networking & Portfolio Platform — Monorepo Workspace (Day 1 Foundation).

## Structure

```text
DevConnect/
├── client/          # React + Vite + TypeScript + Tailwind CSS frontend
├── server/          # Node.js + Express + TypeScript + Prisma ORM backend
├── shared/          # Shared TypeScript types, constants, and utilities (@devconnect/shared)
├── package.json     # npm workspaces & root development scripts
├── .env.example     # Root environment variable reference
├── .gitignore
└── README.md
```

## Tech Stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, TanStack React Query, Zustand
- **Backend**: Node.js, Express 5, TypeScript, Prisma ORM, PostgreSQL (`pg` + `@prisma/adapter-pg`)
- **Tooling**: npm workspaces, ESLint, Prettier, Concurrently, `tsx`

## Prerequisites

- Node.js >= 20.19.0 (tested on Node.js v26.9.0)
- npm >= 10 (on Windows PowerShell with restricted script execution policy, use `npm.cmd` / `npx.cmd`)
- PostgreSQL (for database connectivity when running migrations/queries)

## Setup

1. Install workspace dependencies from the repository root:

   ```bash
   npm install
   ```

2. Copy environment variable templates:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

   Update `server/.env` with your PostgreSQL `DATABASE_URL` when ready.

3. Generate the Prisma client:

   ```bash
   npm run prisma:generate
   ```

4. Start both backend and frontend in development mode:

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`
   - Health check: `GET http://localhost:5000/api/health`

## Root Scripts

| Script                    | Description                                                 |
| ------------------------- | ----------------------------------------------------------- |
| `npm run dev`             | Build `shared` and start `server` and `client` concurrently |
| `npm run dev:server`      | Build `shared` and start the Express API server             |
| `npm run dev:client`      | Build `shared` and start the Vite dev server                |
| `npm run build`           | Build `shared`, `server`, and `client`                      |
| `npm run typecheck`       | Run TypeScript type-checking across all workspaces          |
| `npm run lint`            | Run ESLint across the monorepo                              |
| `npm run format`          | Format files with Prettier                                  |
| `npm run format:check`    | Check formatting with Prettier                              |
| `npm run prisma:generate` | Generate the Prisma client in `server/`                     |
| `npm run prisma:validate` | Validate `server/prisma/schema.prisma`                      |

## Package Documentation

- [Client README](./client/README.md)
- [Server README](./server/README.md)
