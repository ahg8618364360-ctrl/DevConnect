import type { DatabaseHealthStatus } from '@devconnect/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

let pool: Pool | null = null;
let prismaClient: PrismaClient | null = null;

/**
 * Returns a lazily initialized PrismaClient backed by pg Pool when DATABASE_URL is set.
 */
export function getPrismaClient(): PrismaClient | null {
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!prismaClient) {
    pool = new Pool({ connectionString: env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    prismaClient = new PrismaClient({ adapter });
  }

  return prismaClient;
}

/**
 * Checks PostgreSQL connectivity via Prisma without throwing on startup or health probes.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const client = getPrismaClient();
  if (!client) {
    return {
      configured: false,
      status: 'unconfigured',
      message: 'DATABASE_URL is not set; PostgreSQL connection skipped.',
    };
  }

  try {
    await client.$queryRaw`SELECT 1`;
    return {
      configured: true,
      status: 'connected',
      message: 'PostgreSQL connection is healthy.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database connection error';
    return {
      configured: true,
      status: 'disconnected',
      message,
    };
  }
}

/**
 * Gracefully closes Prisma and the underlying PostgreSQL pool.
 */
export async function disconnectDatabase(): Promise<void> {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}
