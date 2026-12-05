import 'dotenv/config';

function parsePort(rawPort: string | undefined): number {
  const parsed = Number(rawPort ?? '5000');
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}"`);
  }
  return parsed;
}

export const env = {
  PORT: parsePort(process.env.PORT),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  CLIENT_URL: process.env.CLIENT_URL ?? 'http://localhost:5173',
  DATABASE_URL: process.env.DATABASE_URL?.trim() || undefined,
} as const;
