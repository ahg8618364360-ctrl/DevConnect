# DevConnect Server

Backend API workspace for DevConnect built with Node.js, Express, TypeScript, and Prisma ORM (PostgreSQL).

## Structure

```text
server/
├── prisma/
│   └── schema.prisma       # PostgreSQL datasource & Prisma generator
├── src/
│   ├── config/env.ts       # Environment variable loader & validation
│   ├── controllers/        # Express request handlers
│   ├── lib/prisma.ts       # Prisma Client singleton & database health check
│   ├── middleware/         # Auth, 404, and error handling middleware
│   ├── routes/             # Express route modules (/api/health, /api/auth)
│   ├── services/           # Business logic and database queries
│   ├── types/              # Express request type augmentations
│   ├── utils/              # Password, JWT, cookie, and error utilities
│   ├── validators/         # Zod request validation schemas
│   ├── app.ts              # Express app configuration
│   └── index.ts            # Server entry point & graceful shutdown
├── .env.example
├── package.json
├── prisma.config.ts        # Prisma 7 CLI configuration
└── tsconfig.json
```

## Environment Variables

Copy `.env.example` to `.env`:

- `PORT`: HTTP server port (default: `5000`)
- `NODE_ENV`: Runtime environment (`development`, `production`, `test`)
- `CLIENT_URL`: Primary frontend origin for CORS and OAuth redirects (default: `http://localhost:5173`)
- `ALLOWED_ORIGINS`: Comma-separated list of trusted origins for CORS & CSRF Origin checks (defaults to `CLIENT_URL`)
- `DATABASE_URL`: PostgreSQL connection string for Prisma ORM
- `JWT_SECRET`: Secret key (>= 32 characters) used to sign/verify HS256 JWTs and OAuth state cookies
- `JWT_EXPIRES_IN`: JWT expiration window (default: `7d`)
- `JWT_ISSUER`: Expected JWT `iss` claim (default: `devconnect-api`)
- `JWT_AUDIENCE`: Expected JWT `aud` claim (default: `devconnect-client`)
- `COOKIE_SAME_SITE`: Cookie SameSite policy (`lax`, `strict`, or `none`; `none` enforces `Secure=true`)
- `RATE_LIMIT_WINDOW_MS`: Rate-limit window in milliseconds (default: `900000`)
- `RATE_LIMIT_LOGIN_MAX`: Max login requests per window (default: `20`)
- `RATE_LIMIT_REGISTER_MAX`: Max registration requests per window (default: `10`)
- `RATE_LIMIT_OAUTH_MAX`: Max GitHub OAuth requests per window (default: `20`)
- `GITHUB_CLIENT_ID`: GitHub OAuth App Client ID (optional until OAuth is enabled)
- `GITHUB_CLIENT_SECRET`: GitHub OAuth App Client Secret (optional until OAuth is enabled)
- `GITHUB_CALLBACK_URL`: GitHub OAuth callback URL (default: `http://localhost:5000/api/auth/github/callback`)

> **Future Improvement (Refresh Tokens)**: The current 7-day HTTP-only HS256 JWT session cookie avoids premature complexity for Day 3. Adding short-lived access tokens (e.g., 15m) paired with rotating refresh tokens stored in PostgreSQL/Redis is recommended when multi-device session revocation is needed.

## API Endpoints

- `GET /api/health`: Returns service health, uptime, environment, and PostgreSQL connectivity state.
- `POST /api/auth/register`: Register a new user (`name`, `username`, `email`, `password`) and set HTTP-only auth cookie.
- `POST /api/auth/login`: Authenticate with `email` and `password` and set HTTP-only auth cookie.
- `POST /api/auth/logout`: Clear the HTTP-only auth cookie.
- `GET /api/auth/me`: Return the currently authenticated user (requires valid JWT cookie or Bearer token).
- `GET /api/auth/github`: Initiate GitHub OAuth 2.0 login flow.
- `GET /api/auth/github/callback`: Handle GitHub OAuth callback and issue HTTP-only auth cookie.

## GitHub OAuth Setup

1. Go to GitHub **Settings -> Developer settings -> OAuth Apps -> New OAuth App**.
2. Set **Homepage URL** to `http://localhost:5173`.
3. Set **Authorization callback URL** to `http://localhost:5000/api/auth/github/callback`.
4. Copy the generated Client ID and Client Secret into `server/.env` as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

## Scripts

Run from the repository root with `-w server`, or inside `server/`:

- `npm run dev`: Start Express server with `tsx watch`
- `npm run build`: Compile TypeScript to `dist/`
- `npm run start`: Run compiled production build (`node dist/index.js`)
- `npm run typecheck`: Run TypeScript type-checking (`tsc --noEmit`)
- `npm run prisma:generate`: Generate Prisma Client into `src/generated/prisma`
- `npm run prisma:validate`: Validate `prisma/schema.prisma`
