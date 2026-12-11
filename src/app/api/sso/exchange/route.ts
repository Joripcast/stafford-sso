import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { verifyBridgeRequestHeaders, verifySsoToken } from '@/lib/bridge';
import { mapCanonicalToNativeRole } from '@/lib/canonical-rbac';
import { queryParameterized } from '@/lib/pg';

const exchangeSchema = z.object({
  token: z.string().min(10),
  targetApp: z.enum(['RAHMA', 'PRESTON', 'DERBY']),
});

export async function POST(req: Request) {
  if (!isPhaseEnabled(2)) return phaseLockedResponse(2);

  const rawBody = await req.text();
  const bridgeCheck = verifyBridgeRequestHeaders(req.headers, rawBody);
  if (!bridgeCheck.ok) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: bridgeCheck.reason } },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Payload JSON tidak valid.' } },
      { status: 400 }
    );
  }

  const parsed = exchangeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Token dan targetApp wajib diisi.' } },
      { status: 400 }
    );
  }

  const verified = verifySsoToken(parsed.data.token);
  if (!verified.ok) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: verified.reason } },
      { status: 401 }
    );
  }

  if (verified.claims.target_app !== parsed.data.targetApp) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'target_app tidak cocok.' } },
      { status: 401 }
    );
  }

  // Atomic single-use nonce consumption (anti-replay) via parameterized pg.Pool
  const nonceRes = await queryParameterized<{ jti: string }>(
    `UPDATE sso_token_nonces
     SET consumed_at = NOW()
     WHERE jti = $1 AND consumed_at IS NULL AND expires_at > NOW()
     RETURNING jti`,
    [verified.claims.jti]
  );

  if (nonceRes.rowCount === 0) {
    await prisma.auditEvent.create({
      data: {
        actorId: verified.claims.user_id,
        eventType: 'SSO_REPLAY_OR_EXPIRED_BLOCKED',
        entityType: 'SSO_NONCE',
        entityId: verified.claims.jti,
        metadata: { targetApp: parsed.data.targetApp, email: verified.claims.email },
      },
    });
    return NextResponse.json(
      {
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Token SSO sudah digunakan atau kedaluwarsa.' },
      },
      { status: 401 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: verified.claims.user_id },
  });
  if (!user || !user.isActive) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Pengguna tidak aktif.' } },
      { status: 401 }
    );
  }

  return NextResponse.json({
    success: true,
    data: {
      valid: true,
      jti: verified.claims.jti,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        nrp: user.nrp,
        avatarUrl: user.avatarUrl,
        canonicalRole: user.canonicalRole,
        divisionCode: user.divisionCode,
        nativeRole: mapCanonicalToNativeRole(
          user.canonicalRole,
          parsed.data.targetApp,
          user.divisionCode
        ),
      },
    },
  });
}
