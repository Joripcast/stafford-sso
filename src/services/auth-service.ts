import { prisma } from '@/lib/prisma';
import { isPhaseEnabled } from '@/lib/env';
import { issueSessionToken, invalidateUserCache } from '@/lib/guard';
import { hashPassword, verifyPassword } from '@/lib/security';
import { OutboxWorkerService } from '@/adapters/outbox-worker';

export class AuthService {
  static async loginWithPassword(input: {
    email: string;
    password: string;
    deviceLabel?: string;
    ipAddress?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      return null;
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      return null;
    }

    const session = await issueSessionToken({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      canonicalRole: user.canonicalRole,
      divisionCode: user.divisionCode,
      pwdSig: user.pwdSig,
    });

    await prisma.activeSession.create({
      data: {
        jti: session.jti,
        userId: user.id,
        deviceLabel: input.deviceLabel ?? 'Web Browser',
        ipAddress: input.ipAddress ?? '127.0.0.1',
        issuedApps: ['STAFFORD'],
        expiresAt: session.expiresAt,
      },
    });

    await prisma.auditEvent.create({
      data: {
        actorId: user.id,
        eventType: 'AUTH_LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: input.ipAddress ?? '127.0.0.1',
        metadata: { email: user.email, canonicalRole: user.canonicalRole },
      },
    });

    return { user, session };
  }

  static async updatePassword(userId: string, newPassword: string) {
    const { passwordHash, pwdSig } = await hashPassword(newPassword);
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        pwdSig,
        minTokenIat: BigInt(Date.now()),
      },
    });

    invalidateUserCache(userId);

    await prisma.activeSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await prisma.auditEvent.create({
      data: {
        actorId: userId,
        eventType: 'AUTH_PASSWORD_CHANGED',
        entityType: 'USER',
        entityId: userId,
        metadata: { email: updated.email },
      },
    });

    if (isPhaseEnabled(2)) {
      await OutboxWorkerService.enqueueIdentitySync({
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        passwordHash,
        pwdSig,
        canonicalRole: updated.canonicalRole,
        divisionCode: updated.divisionCode,
        avatarUrl: updated.avatarUrl,
        isActive: updated.isActive,
        invalidateSessions: true,
      });
    }

    return updated;
  }
}
