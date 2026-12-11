import { NextResponse, type NextRequest } from 'next/server';
import type { FleetApp } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getFleetBaseUrls, isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { getSessionUser } from '@/lib/guard';
import { signSsoToken, SSO_TTL_SECONDS } from '@/lib/bridge';

const TARGET_APPS: FleetApp[] = ['RAHMA', 'PRESTON', 'DERBY'];

export async function GET(req: NextRequest) {
  if (!isPhaseEnabled(2)) return phaseLockedResponse(2);

  const sp = req.nextUrl.searchParams;
  const targetRaw = (sp.get('targetApp') ?? sp.get('client_id') ?? '')
    .trim()
    .toUpperCase() as FleetApp;
  const redirectUri = sp.get('redirect_uri')?.trim() || '';

  if (!TARGET_APPS.includes(targetRaw)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'targetApp / client_id harus RAHMA, PRESTON, atau DERBY.',
        },
      },
      { status: 400 }
    );
  }

  const session = await getSessionUser(req);
  if (!session) {
    if (redirectUri) {
      const loginUrl = new URL('/login', req.nextUrl.origin);
      loginUrl.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(loginUrl, 302);
    }
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' } },
      { status: 401 }
    );
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      nrp: true,
      avatarUrl: true,
      canonicalRole: true,
      divisionCode: true,
      isActive: true,
    },
  });
  if (!dbUser || !dbUser.isActive) {
    return NextResponse.json(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Akun tidak aktif.' } },
      { status: 401 }
    );
  }

  const compactAvatarUrl =
    dbUser.avatarUrl && !dbUser.avatarUrl.startsWith('data:')
      ? dbUser.avatarUrl
      : null;

  const { token, claims } = signSsoToken({
    user_id: dbUser.id,
    email: dbUser.email,
    full_name: dbUser.fullName,
    nrp: dbUser.nrp,
    avatar_url: compactAvatarUrl,
    canonical_role: dbUser.canonicalRole,
    division_code: dbUser.divisionCode,
    target_app: targetRaw,
  });

  await prisma.ssoTokenNonce.create({
    data: {
      jti: claims.jti,
      userId: dbUser.id,
      email: dbUser.email,
      targetApp: targetRaw,
      expiresAt: new Date(claims.exp * 1000),
    },
  });

  const urls = getFleetBaseUrls();
  const allowedPrefix = urls[targetRaw];
  const safeCallback =
    redirectUri && redirectUri.startsWith(allowedPrefix)
      ? `${redirectUri}${redirectUri.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
      : `${allowedPrefix}/api/auth/sso-consume?token=${encodeURIComponent(token)}`;

  if (sp.get('redirect') === '1' || redirectUri) {
    return NextResponse.redirect(safeCallback, 302);
  }

  return NextResponse.json({
    success: true,
    data: {
      targetApp: targetRaw,
      token,
      consumeUrl: safeCallback,
      expiresInSeconds: SSO_TTL_SECONDS,
    },
  });
}
