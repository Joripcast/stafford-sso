import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import {
  getSessionUser,
  invalidateUserCache,
  SESSION_COOKIE_NAME,
} from '@/lib/guard';
import { verifyCsrfOrigin } from '@/lib/security';
import { OutboxWorkerService } from '@/adapters/outbox-worker';

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json(
      { success: false, error: { code: 'CSRF_MISMATCH', message: 'Origin tidak cocok.' } },
      { status: 403 }
    );
  }

  const isGlobal = req.nextUrl.searchParams.get('global') === '1';
  if (isGlobal && !isPhaseEnabled(3)) {
    return phaseLockedResponse(3);
  }

  const user = await getSessionUser(req);
  if (user) {
    await prisma.activeSession.updateMany({
      where: { jti: user.jti, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (isGlobal) {
      await prisma.user.update({
        where: { id: user.id },
        data: { minTokenIat: BigInt(Date.now()) },
      });
      await prisma.activeSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      invalidateUserCache(user.id);
      await OutboxWorkerService.enqueueSessionRevoked(user.id, user.email);
      await OutboxWorkerService.processPending(10);
    }
  }

  const res = NextResponse.json({
    success: true,
    data: { loggedOut: true, global: isGlobal },
  });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
