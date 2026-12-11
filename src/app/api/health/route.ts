import { NextResponse } from 'next/server';
import { getStaffordRolloutPhase } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { getStorageAdapter } from '@/adapters/storage';

export async function GET() {
  const startedAt = Date.now();
  let dbOk = false;
  let dbError: string | undefined;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch (err) {
    dbError = err instanceof Error ? err.message : 'PostgreSQL unreachable';
  }

  const storage = await getStorageAdapter().healthCheck();
  const healthy = dbOk && storage.ok;

  return NextResponse.json(
    {
      ok: healthy,
      app: 'STAFFORD',
      phase: getStaffordRolloutPhase(),
      status: healthy ? 'HEALTHY' : 'DEGRADED',
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      checks: {
        database: { ok: dbOk, details: dbError ?? 'stafford_sso connected' },
        storage,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
