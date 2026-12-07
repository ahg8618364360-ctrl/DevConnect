# DevConnect Installation & Local Development Guide

This guide covers setting up the complete DevConnect monorepo (`shared`, `server`, and `client`) on Windows, macOS, or Linux.

## 1. Prerequisites

- **Node.js**: `>= 20.19.0` (verified on Node.js `v26.9.0`)
- **npm**: `>= 10` (on Windows PowerShell with restricted script policies, substitute `npm.cmd` and `npx.cmd`)
- **PostgreSQL 16**: Local installation, Docker (`docker-compose.yml`), or a managed PostgreSQL instance
- **Git**: For cloning and version control

## 2. Clone and Install Dependencies

```bash
git clone https://github.com/ahg8618364360-ctrl/DevConnect.git
cd DevConnect
npm install
```

Root `npm install` links all three npm workspaces (`@devconnect/shared`, `@devconnect/server`, `@devconnect/client`) via the root lockfile.

## 3. Configure Environment Variables

Create `.env` files from the provided templates (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

At minimum, update `server/.env`:

- Set `DATABASE_URL` to your local PostgreSQL connection string.
- Set `JWT_SECRET` to a random secret of at least `32` characters (for example: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

See [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) for optional GitHub OAuth and Cloudinary settings.

## 4. Start PostgreSQL & Run Prisma Setup

If using the bundled Docker Compose service:

```bash
docker compose up -d postgres
```

Generate the Prisma client and apply migrations:

```bash
npm run prisma:generate
npm run prisma:deploy
```

_(Optional — Local Development Only)_ Seed sample developer profiles, skills, projects, and blog posts:

```bash
npm run prisma:seed
```

> **Important**: Never run `npm run prisma:seed` against your production Neon database.

## 5. Run the Development Servers

```bash
npm run dev
```

This builds `@devconnect/shared` and starts both servers concurrently:

- **Client (Vite)**: `http://localhost:5173` (proxies `/api` and `/socket.io` to port `5000`)
- **Server (Express + Socket.io)**: `http://localhost:5000`
- **Health Endpoint**: `GET http://localhost:5000/api/health`

## 6. Run Quality Checks & Tests

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run test:client
npm run test:server
```
