import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { timingSafeCompare } from '@/lib/security';
import { AuthService } from '@/services/auth-service';

const verifySchema = z.object({
  email: z.string().email(),
  otpCode: z.string().length(6),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  if (!isPhaseEnabled(3)) return phaseLockedResponse(3);

  const body = await req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Data OTP tidak valid.' } },
      { status: 400 }
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const challenge = await prisma.otpChallenge.findFirst({
    where: {
      email,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!challenge || challenge.attempts >= 5) {
    return NextResponse.json(
      { success: false, error: { code: 'OTP_INVALID', message: 'Kode OTP tidak valid atau sudah hangus.' } },
      { status: 400 }
    );
  }

  const inputHash = crypto.createHash('sha256').update(parsed.data.otpCode).digest('hex');
  if (!timingSafeCompare(inputHash, challenge.otpHash)) {
    const nextAttempts = challenge.attempts + 1;
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: {
        attempts: nextAttempts,
        ...(nextAttempts >= 5 ? { consumedAt: new Date() } : {}),
      },
    });
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'OTP_MISMATCH',
          message:
            nextAttempts >= 5
              ? 'OTP dibatalkan setelah 5 kali percobaan salah.'
              : 'Kode OTP salah.',
        },
      },
      { status: nextAttempts >= 5 ? 429 : 400 }
    );
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan.' } },
      { status: 404 }
    );
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
  await AuthService.updatePassword(user.id, parsed.data.newPassword);

  return NextResponse.json({
    success: true,
    data: { message: 'Kata sandi berhasil diperbarui dan sesi lama dicabut.' },
  });
}
