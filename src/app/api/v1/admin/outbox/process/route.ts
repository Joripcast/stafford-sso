import { NextResponse, type NextRequest } from 'next/server';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { requireAuth } from '@/lib/guard';
import { OutboxWorkerService } from '@/adapters/outbox-worker';

export async function POST(req: NextRequest) {
  if (!isPhaseEnabled(2)) return phaseLockedResponse(2);

  const auth = await requireAuth(req, ['SYSTEM_ADMIN']);
  if ('response' in auth) return auth.response;

  const result = await OutboxWorkerService.processPending(50);
  return NextResponse.json({ success: true, data: result });
}
