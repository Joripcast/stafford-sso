import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import type { CanonicalRole, DivisionCode } from '@prisma/client';
import { getSessionSecret } from './env';
import { prisma } from './prisma';
import { verifyCsrfOrigin } from './security';

export const SESSION_COOKIE_NAME = 'stafford_session';
const ROLE_CACHE_TTL_MS = 15_000;

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  canonicalRole: CanonicalRole;
  divisionCode: DivisionCode | null;
  pwdSig: string;
  jti: string;
  iat?: number;
}

interface CachedStatus {
  canonicalRole: CanonicalRole;
  divisionCode: DivisionCode | null;
  isActive: boolean;
  pwdSig: string;
  minTokenIat: bigint | null;
  expiresAt: number;
}

const statusCache = new Map<string, CachedStatus>();

export function invalidateUserCache(userId?: string): void {
  if (userId) statusCache.delete(userId);
  else statusCache.clear();
}

export async function issueSessionToken(user: {
  id: string;
  email: string;
  fullName: string;
  canonicalRole: CanonicalRole;
  divisionCode: DivisionCode | null;
  pwdSig: string;
}): Promise<{ token: string; jti: string; expiresAt: Date }> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);

  const token = await new SignJWT({
    email: user.email,
    fullName: user.fullName,
    canonicalRole: user.canonicalRole,
    divisionCode: user.divisionCode,
    pwdSig: user.pwdSig,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(getSessionSecret());

  return { token, jti, expiresAt };
}

export function buildSessionCookieOptions(req?: Request | NextRequest) {
  const isProd = process.env.NODE_ENV === 'production';
  const proto = req?.headers.get('x-forwarded-proto') ?? '';
  const isHttps = proto === 'https' || String(req?.url ?? '').startsWith('https://');
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isProd || isHttps,
    path: '/',
    maxAge: 8 * 60 * 60,
  };
}

export async function getSessionUser(
  req?: Request | NextRequest
): Promise<SessionUser | null> {
  try {
    let rawToken: string | undefined;
    if (req) {
      const authHeader = req.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        rawToken = authHeader.slice(7).trim();
      } else {
        const cookieHeader = req.headers.get('cookie') ?? '';
        const match = cookieHeader
          .split(';')
          .map((c) => c.trim())
          .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
        if (match) {
          rawToken = decodeURIComponent(match.split('=')[1] ?? '');
        }
      }
    } else {
      const store = await cookies();
      rawToken = store.get(SESSION_COOKIE_NAME)?.value;
    }
    if (!rawToken) return null;

    const { payload } = await jwtVerify(rawToken, getSessionSecret(), {
      algorithms: ['HS256'],
    });
    const userId = payload.sub;
    const jti = payload.jti;
    const tokenPwdSig = typeof payload.pwdSig === 'string' ? payload.pwdSig : '';
    if (!userId || !jti) return null;

    const sessionRow = await prisma.activeSession.findUnique({
      where: { jti },
      select: { revokedAt: true },
    });
    if (sessionRow?.revokedAt) return null;

    const now = Date.now();
    let cached = statusCache.get(userId);
    if (!cached || cached.expiresAt <= now) {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          canonicalRole: true,
          divisionCode: true,
          isActive: true,
          pwdSig: true,
          minTokenIat: true,
        },
      });
      if (!dbUser) return null;
      cached = {
        canonicalRole: dbUser.canonicalRole,
        divisionCode: dbUser.divisionCode,
        isActive: dbUser.isActive,
        pwdSig: dbUser.pwdSig,
        minTokenIat: dbUser.minTokenIat,
        expiresAt: now + ROLE_CACHE_TTL_MS,
      };
      statusCache.set(userId, cached);
    }

    if (!cached.isActive || cached.pwdSig !== tokenPwdSig) {
      return null;
    }
    if (
      cached.minTokenIat &&
      typeof payload.iat === 'number' &&
      BigInt(payload.iat) * 1000n < cached.minTokenIat
    ) {
      return null;
    }

    return {
      id: userId,
      email: String(payload.email ?? ''),
      fullName: String(payload.fullName ?? ''),
      canonicalRole: cached.canonicalRole,
      divisionCode: cached.divisionCode,
      pwdSig: cached.pwdSig,
      jti,
      iat: typeof payload.iat === 'number' ? payload.iat : undefined,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: Request | NextRequest,
  allowedRoles?: CanonicalRole[]
): Promise<{ user: SessionUser } | { response: NextResponse }> {
  if (!verifyCsrfOrigin(req)) {
    return {
      response: NextResponse.json(
        { success: false, error: { code: 'CSRF_MISMATCH', message: 'Origin tidak cocok.' } },
        { status: 403 }
      ),
    };
  }

  const user = await getSessionUser(req);
  if (!user) {
    return {
      response: NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' } },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.canonicalRole)) {
    return {
      response: NextResponse.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: `Peran ${user.canonicalRole} tidak diizinkan mengakses resource ini.`,
          },
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}
