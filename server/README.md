# DevConnect Server

Backend API workspace for DevConnect built with Node.js, Express, TypeScript, and Prisma ORM (PostgreSQL).

## Structure

```text
server/
├── prisma/
│   └── schema.prisma       # PostgreSQL datasource & Prisma generator
├── src/
│   ├── config/env.ts       # Environment variable loader & validation
│   ├── lib/prisma.ts       # Prisma Client singleton & database health check
│   ├── middleware/         # 404 and error handling middleware
│   ├── routes/             # Express route modules (/api/health)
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
- `CLIENT_URL`: Allowed CORS origin for the frontend (default: `http://localhost:5173`)
- `DATABASE_URL`: PostgreSQL connection string for Prisma ORM

## API Endpoints

- `GET /api/health`: Returns service health, uptime, environment, and PostgreSQL connectivity state.

## Scripts

Run from the repository root with `-w server`, or inside `server/`:

- `npm run dev`: Start Express server with `tsx watch`
- `npm run build`: Compile TypeScript to `dist/`
- `npm run start`: Run compiled production build (`node dist/index.js`)
- `npm run typecheck`: Run TypeScript type-checking (`tsc --noEmit`)
- `npm run prisma:generate`: Generate Prisma Client into `src/generated/prisma`
- `npm run prisma:validate`: Validate `prisma/schema.prisma`
