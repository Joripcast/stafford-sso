import crypto from 'node:crypto';
import type { FleetApp } from '@prisma/client';
import { getBridgeSecret, getFleetBaseUrls } from '@/lib/env';
import { computeBridgeSignature } from '@/lib/bridge';
import { prisma } from '@/lib/prisma';

const FLEET_TARGETS: FleetApp[] = ['RAHMA', 'PRESTON', 'DERBY'];

export class OutboxWorkerService {
  static async enqueueIdentitySync(user: {
    id: string;
    email: string;
    fullName: string;
    nrp?: string | null;
    passwordHash?: string;
    pwdSig?: string;
    canonicalRole: string;
    divisionCode?: string | null;
    avatarUrl?: string | null;
    isActive: boolean;
    invalidateSessions?: boolean;
  }) {
    const urls = getFleetBaseUrls();
    const events = FLEET_TARGETS.map((targetApp) => ({
      eventType: 'stafford.identity.synced',
      targetApp,
      targetUrl: `${urls[targetApp]}/api/v1/bridge/identity-sync`,
      entityType: 'USER',
      entityId: user.id,
      payload: {
        eventType: 'user.identity.synced',
        user: {
          email: user.email.toLowerCase(),
          fullName: user.fullName,
          nrp: user.nrp ?? null,
          ...(user.passwordHash ? { passwordHash: user.passwordHash } : {}),
          ...(user.pwdSig ? { pwdSig: user.pwdSig } : {}),
          canonicalRole: user.canonicalRole,
          divisionCode: user.divisionCode ?? null,
          avatarUrl: user.avatarUrl ?? null,
          isActive: user.isActive,
          invalidateSessions: Boolean(user.invalidateSessions),
        },
      },
    }));

    return prisma.outboxEvent.createMany({ data: events });
  }

  static async enqueueSessionRevoked(userId: string, email: string) {
    const urls = getFleetBaseUrls();
    const events = FLEET_TARGETS.map((targetApp) => ({
      eventType: 'user.session.revoked',
      targetApp,
      targetUrl: `${urls[targetApp]}/api/v1/bridge/identity-sync`,
      entityType: 'USER',
      entityId: userId,
      payload: {
        eventType: 'user.session.revoked',
        user: {
          email: email.toLowerCase(),
          revokedAt: Date.now(),
        },
      },
    }));

    return prisma.outboxEvent.createMany({ data: events });
  }

  static async processPending(limit = 50): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    const pending = await prisma.outboxEvent.findMany({
      where: { status: { in: ['PENDING', 'FAILED'] }, attempts: { lt: 5 } },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    const secret = getBridgeSecret();
    let succeeded = 0;
    let failed = 0;

    for (const ev of pending) {
      const rawBody = JSON.stringify(ev.payload);
      const timestamp = String(Math.floor(Date.now() / 1000));
      const eventId = ev.id;
      const signature = computeBridgeSignature(timestamp, eventId, rawBody, secret);

      try {
        const res = await fetch(ev.targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GSI-Source': 'STAFFORD',
            'X-GSI-Timestamp': timestamp,
            'X-GSI-Event-Id': eventId,
            'X-GSI-Signature': signature,
          },
          body: rawBody,
          signal: AbortSignal.timeout(4000),
        });

        if (res.ok) {
          await prisma.outboxEvent.update({
            where: { id: ev.id },
            data: {
              status: 'PROCESSED',
              attempts: { increment: 1 },
              processedAt: new Date(),
              lastError: null,
            },
          });
          succeeded += 1;
        } else {
          await prisma.outboxEvent.update({
            where: { id: ev.id },
            data: {
              status: 'FAILED',
              attempts: { increment: 1 },
              lastError: `HTTP ${res.status}`,
            },
          });
          failed += 1;
        }
      } catch (err) {
        await prisma.outboxEvent.update({
          where: { id: ev.id },
          data: {
            status: 'FAILED',
            attempts: { increment: 1 },
            lastError: err instanceof Error ? err.message : 'Network error',
          },
        });
        failed += 1;
      }
    }

    return { processed: pending.length, succeeded, failed };
  }
}
