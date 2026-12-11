import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { requireAuth } from '@/lib/guard';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ jti: string }> }
) {
  if (!isPhaseEnabled(3)) return phaseLockedResponse(3);

  const auth = await requireAuth(req);
  if ('response' in auth) return auth.response;

  const { jti } = await context.params;
  const target = await prisma.activeSession.findUnique({ where: { jti } });
  if (
    !target ||
    (target.userId !== auth.user.id && auth.user.canonicalRole !== 'SYSTEM_ADMIN')
  ) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Sesi tidak ditemukan.' } },
      { status: 404 }
    );
  }

  await prisma.activeSession.update({
    where: { jti },
    data: { revokedAt: new Date() },
  });

  await prisma.auditEvent.create({
    data: {
      actorId: auth.user.id,
      eventType: 'SESSION_REMOTE_REVOKED',
      entityType: 'ACTIVE_SESSION',
      entityId: jti,
      metadata: { targetUserId: target.userId },
    },
  });

  return NextResponse.json({ success: true, data: { revokedJti: jti } });
}
