# DevConnect Production Deployment Guide

This guide describes how to deploy the **DevConnect** monorepo cleanly across **GitHub**, **Neon PostgreSQL**, **Railway** (Express API + Socket.io), and **Vercel** (React SPA).

---

## 1. Prepare and Push Source Code to GitHub

1. Verify no secrets are staged (`server/.env` and `client/.env` are excluded by `.gitignore`):
   ```bash
   git status --short
   npm run format:check
   npm run lint
   npm run typecheck
   npm run build
   ```
2. Commit and push to your GitHub repository (`main` branch):
   ```bash
   git add .
   git commit -m "Prepare DevConnect Day 15 deployment and documentation"
   git push origin main
   ```

---

## 2. Database Deployment on Neon PostgreSQL

1. Create a PostgreSQL 16 project in **Neon Console**.
2. Copy the PostgreSQL connection string (`DATABASE_URL`) ensuring SSL is enabled (`?sslmode=require`).
3. Apply versioned Prisma migrations cleanly from your local machine or via Railway startup **without seeding dev data**:
   ```bash
   # PowerShell example:
   $env:DATABASE_URL="postgresql://USER:PASS@HOST.neon.tech/neondb?sslmode=require"
   npm.cmd run prisma:deploy
   ```
4. Verify database migration state:
   ```bash
   Set-Location server
   ..\node_modules\.bin\prisma.cmd migrate status
   ```
   > **Important**: Do **not** run `npm run prisma:seed` in production.

---

## 3. Backend Deployment on Railway (Express + Socket.io)

The repository includes [railway.json](../railway.json) configured for the npm workspaces monorepo:

- **Build Command**: `npm ci && npm run prisma:generate && npm run build -w shared && npm run build -w server`
- **Start Command**: `npm run prisma:deploy && npm run start`
- **Healthcheck Path**: `/api/health`

### Railway Setup Steps

1. Create a **New Project -> Deploy from GitHub repo** in Railway targeting the root directory (`/`).
2. Configure **Environment Variables** in Railway:
   - `NODE_ENV=production`
   - `DATABASE_URL=<Neon connection string with ?sslmode=require>`
   - `JWT_SECRET=<random 64-hex secret >= 32 chars>`
   - `JWT_EXPIRES_IN=7d`
   - `JWT_ISSUER=devconnect-api`
   - `JWT_AUDIENCE=devconnect-client`
   - `CLIENT_URL=https://<your-vercel-app>.vercel.app` (update once Vercel URL is assigned)
   - `ALLOWED_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `COOKIE_SAME_SITE=none` _(required for cross-domain cookies between Vercel and Railway)_
   - `COOKIE_SECURE=true`
   - `GITHUB_CLIENT_ID=<GitHub OAuth App Client ID>`
   - `GITHUB_CLIENT_SECRET=<GitHub OAuth App Client Secret>`
   - `GITHUB_CALLBACK_URL=https://<your-railway-domain>.up.railway.app/api/auth/github/callback`
   - `CLOUDINARY_CLOUD_NAME=<Cloudinary cloud name>`
   - `CLOUDINARY_API_KEY=<Cloudinary API key>`
   - `CLOUDINARY_API_SECRET=<Cloudinary API secret>`
   - `CLOUDINARY_FOLDER=devconnect/avatars`
3. Generate a public Railway domain and confirm `GET https://<your-railway-domain>.up.railway.app/api/health` returns `"status": "ok"` and `"database": { "status": "connected" }`.

---

## 4. Frontend Deployment on Vercel (React + Vite SPA)

[client/vercel.json](../client/vercel.json) provides the Vercel Vite build commands and SPA fallback rewrite rule (`/(.*) -> /index.html`).

### Vercel Setup Steps

1. Import the GitHub repository in **Vercel Dashboard**.
2. Set **Root Directory** to `client`.
3. Add **Environment Variable**:
   - `VITE_API_URL=https://<your-railway-domain>.up.railway.app` _(no trailing slash)_
4. Deploy. `client/vercel.json` automatically runs:
   - Install Command: `cd .. && npm ci`
   - Build Command: `cd .. && npm run build -w shared && npm run build -w client`
   - Output Directory: `dist`
5. Once Vercel assigns `https://<your-vercel-app>.vercel.app`, ensure `CLIENT_URL` and `ALLOWED_ORIGINS` on Railway match it identically and redeploy Railway if updated.
6. Update your **GitHub OAuth App** settings:
   - **Homepage URL**: `https://<your-vercel-app>.vercel.app`
   - **Authorization callback URL**: `https://<your-railway-domain>.up.railway.app/api/auth/github/callback`

---

## 5. Production End-to-End Verification Checklist

After deploying both services and configuring all production environment variables, verify with two separate developer accounts (Account A & Account B):

- [ ] **Health Check**: `GET <RAILWAY_URL>/api/health` returns HTTP `200` with Neon `connected`.
- [ ] **SPA Routing**: Direct browser refresh on `/developers`, `/blogs`, `/login` returns HTTP `200` via Vercel rewrite.
- [ ] **Registration & Login**: Register Account A and Account B; reload page to confirm HTTP-only cross-site session persists; test Logout.
- [ ] **GitHub OAuth**: Sign in via **Continue with GitHub** and confirm redirect back to Vercel authenticated.
- [ ] **Profile & Avatar Upload**: Update bio/location/links, add/edit/delete skills, upload JPEG/PNG avatar (`<= 2 MB`), verify Cloudinary HTTPS URL loads.
- [ ] **Projects CRUD**: Create, edit, and delete a project on Account A; confirm visibility on public profile.
- [ ] **Technical Blog CRUD & Draft Privacy**: Create a Draft post on Account A (`hidden` when logged in as Account B), then Publish and confirm visible in `/blogs`.
- [ ] **Developer Discovery**: Filter `/developers` by search query, skill, location, sorting, and pagination.
- [ ] **Connections & Real-Time Notifications**: Keep Account B open in a second browser/incognito session -> send connection request from Account A -> verify instant Socket.io notification bell badge on Account B -> Accept request -> verify instant accepted notification on Account A.
- [ ] **Skill Endorsements**: Endorse Account B's skill from Account A -> verify count updates, endorsement badge shows `Endorsed`, and Account B receives a real-time notification; verify mark-as-read & mark-all-read.
- [ ] **Personalized Dashboard**: Confirm `/` renders live stats, recent activity feed, shared-skill suggestions, trending posts, and notifications.
