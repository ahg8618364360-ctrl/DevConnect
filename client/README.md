# DevConnect Client

Frontend workspace for DevConnect built with React, Vite, TypeScript, Tailwind CSS, TanStack React Query, and Zustand.

## Structure

```text
client/
├── src/
│   ├── hooks/          # React Query hooks (e.g., useHealthCheck)
│   ├── lib/            # Typed API fetch client
│   ├── store/          # Zustand client state stores
│   ├── App.tsx         # Root application component
│   ├── index.css       # Tailwind CSS v4 entry
│   └── main.tsx        # React entry point with QueryClientProvider
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Environment Variables

Copy `.env.example` to `.env`:

- `VITE_API_URL` (optional): Backend base URL (e.g., `http://localhost:5000`). If unset, Vite proxies `/api/*` requests to `http://localhost:5000`.

## Scripts

Run from the repository root with `-w client`, or inside `client/`:

- `npm run dev`: Start Vite dev server on `http://localhost:5173`
- `npm run build`: Type-check (`tsc -b`) and create production build in `dist/`
- `npm run preview`: Preview production build locally
- `npm run typecheck`: Run TypeScript type-checking (`tsc -b --noEmit`)
