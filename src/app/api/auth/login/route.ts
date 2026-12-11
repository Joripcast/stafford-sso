import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuthService } from '@/services/auth-service';
import { buildSessionCookieOptions, SESSION_COOKIE_NAME } from '@/lib/guard';
import { checkRateLimit, getClientIp } from '@/lib/security';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== 'test') {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`stafford:login:${ip}`, 10, 15 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'RATE_LIMITED',
            message: 'Terlalu banyak percobaan login. Coba lagi nanti.',
          },
        },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }
  }

  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Email dan kata sandi wajib diisi.' },
      },
      { status: 400 }
    );
  }

  const result = await AuthService.loginWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
    deviceLabel: req.headers.get('user-agent')?.slice(0, 120) || 'Web Browser',
    ipAddress: getClientIp(req),
  });

  if (!result) {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Email atau kata sandi tidak valid.' },
      },
      { status: 401 }
    );
  }

  const res = NextResponse.json({
    success: true,
    data: {
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        canonicalRole: result.user.canonicalRole,
        divisionCode: result.user.divisionCode,
        badgeHex: result.user.badgeHex,
      },
    },
  });
  res.cookies.set(
    SESSION_COOKIE_NAME,
    result.session.token,
    buildSessionCookieOptions(req)
  );
  return res;
}
