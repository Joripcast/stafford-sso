import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { checkRateLimit, getClientIp } from '@/lib/security';

const reqSchema = z.object({
  email: z.string().email(),
  purpose: z.enum(['PASSWORD_RESET', 'ACCOUNT_ACTIVATION']).default('PASSWORD_RESET'),
});

export async function POST(req: Request) {
  if (!isPhaseEnabled(3)) return phaseLockedResponse(3);

  if (process.env.NODE_ENV !== 'test') {
    const rl = checkRateLimit(`stafford:otp:${getClientIp(req)}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan OTP.' } },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }
  }

  const body = await req.json().catch(() => null);
  const parsed = reqSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Email tidak valid.' } },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const otpCode = String(crypto.randomInt(100_000, 999_999));
  const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

  await prisma.otpChallenge.create({
    data: {
      email,
      otpHash,
      purpose: parsed.data.purpose,
      expiresAt: new Date(Date.now() + 10 * 60_000),
    },
  });

  return NextResponse.json({
    success: true,
    data: {
      sent: true,
      ...(process.env.NODE_ENV !== 'production' ? { devOtpPreview: otpCode } : {}),
    },
  });
}
