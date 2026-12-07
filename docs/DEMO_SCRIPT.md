# DevConnect — 7-Minute Demo Presentation Script

**Target Duration**: ~7 minutes  
**Presenters**: Adapt account names and live URLs before presenting.

---

## Segment 1: Project Introduction & Problem Statement (~0:00 – 1:00)

> "Hi everyone. Today I'm presenting **DevConnect**, a full-stack developer networking and portfolio platform built with a TypeScript monorepo.
>
> General social networks aren't built around technical credibility—code portfolios, Markdown engineering write-ups, verified skill endorsements, and distraction-free collaboration get buried under generic feeds. Meanwhile, standalone portfolio sites lack real-time peer interaction and discovery.
>
> **DevConnect** solves this by uniting an interactive developer portfolio, a technical Markdown blogging engine, structured skill/location discovery, mutual developer connections, peer skill endorsements, and real-time notifications inside one cohesive platform."

---

## Segment 2: Technology Stack & System Architecture (~1:00 – 2:00)

> "DevConnect is organized as an **npm workspaces monorepo** containing three packages:
>
> - **`@devconnect/shared`**: Shared TypeScript DTO contracts, API route constants, and Socket.io event names shared between frontend and backend so type mismatches fail at compile time.
> - **`client`**: Built with **React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, TanStack React Query, and Zustand**, with lazy-loaded route bundles keeping our initial JS payload lightweight (~383 kB).
> - **`server`**: Built on **Node.js, Express 5, TypeScript, Prisma ORM 7, PostgreSQL, and Socket.io**, backed by Zod request validation, Multer + Cloudinary image processing, and structured error middleware."

---

## Segment 3: Database Design (~2:00 – 2:45)

> _(Show [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) ER diagram)_
>
> "Our PostgreSQL database is modeled in Prisma across seven core entities: **`User`**, **`Project`**, **`BlogPost`**, **`Skill`**, **`Endorsement`**, **`Connection`**, and **`Notification`**.
>
> - Composite uniqueness constraints (`@@unique([userId, name])` on `Skill`, `@@unique([skillId, endorsedByUserId])` on `Endorsement`, and `@@unique([requesterId, receiverId])` on `Connection`) protect social integrity at the database layer.
> - On top of that, connection mutations execute inside PostgreSQL transactions using canonical unordered advisory locks (`pg_advisory_xact_lock`) so concurrent or reverse-direction duplicate requests can never slip through."

---

## Segment 4: Authentication & Application Security (~2:45 – 3:35)

> _(Demo `/register` or `/login`)_
>
> "Security is enforced across every layer:
>
> - Passwords are hashed with **bcrypt (12 salt rounds)** and `passwordHash` is never returned in API responses.
> - Authentication issues **HS256 JWTs inside `HttpOnly` cookies** (`SameSite` and `Secure` configurable per environment) verified for issuer, audience, and algorithm, plus per-IP rate limiting on `/api/auth/login`, `/register`, and `/github` via `express-rate-limit`.
> - State-changing requests use `verifyOrigin` Origin/Referer validation against `ALLOWED_ORIGINS` when those headers are supplied, Zod input sanitization rejects unsafe URL schemes like `javascript:`, and uploaded avatars are validated against MIME allowlists, a 2 MB limit, and binary **magic-byte signatures** before Cloudinary upload.
> - We also support **GitHub OAuth 2.0** using HMAC-SHA256 signed state cookies validated in constant time."

---

## Segment 5: Live Product Walkthrough — Main Features (~3:35 – 5:35)

> _(Walk through live UI using two side-by-side browser windows)_
>
> 1. **Personalized Dashboard (`/`)**:
>    "Upon signing in, the personalized dashboard queries live PostgreSQL aggregations—connections, projects, and endorsements counts—alongside recent activity, shared-skill developer suggestions excluding existing/pending connections, and trending blog posts."
> 2. **Developer Profile & Projects (`/profile`)**:
>    "Developers customize their bio, location, social links, Cloudinary avatar, skills, and portfolio projects—each protected by server-side ownership checks."
> 3. **Technical Blog System (`/blogs`)**:
>    "Authors draft Markdown posts with live side-by-side preview, syntax-highlighted code blocks, and XSS link sanitization. Drafts remain strictly visible (`404`-isolated) only to their author until published."
> 4. **Developer Discovery (`/developers`)**:
>    "Users search by name or `@username` with debounced input, filter by skill or location, paginate, and sort results via `GET /api/users`."

---

## Segment 6: Real-Time Notifications & Skill Endorsements (~5:35 – 6:25)

> _(Demonstrate between Browser A & Browser B side-by-side)_
>
> "Watch our two logged-in accounts:
>
> - When Account A clicks **Connect** on Account B, Express saves the `PENDING` connection and persists a `Notification` row in PostgreSQL, then **Socket.io** emits `notification:new` strictly to room `user:<AccountB.id>`—never trusting client-supplied user IDs because rooms are bound server-side after validating the HTTP-only JWT cookie on handshake.
> - Instantly, Account B's notification bell updates, they accept the request, and Account A receives a real-time acceptance notification.
> - Now that they are mutual connections, Account A can **Endorse** Account B's skill. Non-connections, self-endorsements, and duplicate endorsements are rejected on both UI and server, while valid endorsements increment the skill count and trigger another live notification."

---

## Segment 7: Deployment, Testing & Conclusion (~6:25 – 7:00)

> "For production, DevConnect targets **Neon PostgreSQL**, **Railway** for the Express/Socket.io API (with automated `prisma migrate deploy`, `trust proxy`, strict CORS, and `SameSite=None; Secure` cookies), and **Vercel** for the Vite React frontend with SPA routing rewrites.
>
> Quality is backed by **65 automated tests** across Vitest frontend tests (`14`), Jest QA & security audit tests (`4`), and PostgreSQL integration suites (`47`), alongside clean linting, strict TypeScript checks, and Prettier formatting.
>
> Thank you—I'm happy to take any questions!"

