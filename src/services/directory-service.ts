import type { CanonicalRole, DivisionCode, FleetApp } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isPhaseEnabled } from '@/lib/env';
import { invalidateUserCache } from '@/lib/guard';
import { hashPassword } from '@/lib/security';
import {
  canAssignRole,
  getAllNativeRoles,
  mapCanonicalToNativeRole,
} from '@/lib/canonical-rbac';
import { OutboxWorkerService } from '@/adapters/outbox-worker';

const FLEET_APPS: FleetApp[] = ['STAFFORD', 'RAHMA', 'PRESTON', 'DERBY'];

export class DirectoryService {
  static async listUsers() {
    const users = await prisma.user.findMany({
      orderBy: [{ canonicalRole: 'asc' }, { fullName: 'asc' }],
      select: {
        id: true,
        email: true,
        fullName: true,
        nrp: true,
        avatarUrl: true,
        canonicalRole: true,
        divisionCode: true,
        badgeHex: true,
        isActive: true,
        createdAt: true,
        roleMappings: {
          select: { targetApp: true, nativeRole: true, isOverride: true },
        },
      },
    });

    return users.map((u) => ({
      ...u,
      fleetRoles: getAllNativeRoles(u.canonicalRole, u.divisionCode),
    }));
  }

  static async createUser(
    actor: { id: string; canonicalRole: CanonicalRole },
    input: {
      email: string;
      fullName: string;
      nrp?: string | null;
      avatarUrl?: string | null;
      password: string;
      canonicalRole: CanonicalRole;
      divisionCode?: DivisionCode | null;
      badgeHex?: string;
    }
  ) {
    if (!canAssignRole(actor.canonicalRole, input.canonicalRole)) {
      throw new Error('FORBIDDEN_HIERARCHY');
    }

    const email = input.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new Error('DUPLICATE_EMAIL');

    const { passwordHash, pwdSig } = await hashPassword(input.password);
    const created = await prisma.user.create({
      data: {
        email,
        fullName: input.fullName.trim(),
        nrp: input.nrp ? input.nrp.trim() : null,
        avatarUrl: input.avatarUrl ? input.avatarUrl.trim() : null,
        passwordHash,
        pwdSig,
        canonicalRole: input.canonicalRole,
        divisionCode: input.divisionCode ?? null,
        badgeHex: input.badgeHex ?? '#4338CA',
        isActive: true,
        roleMappings: {
          create: FLEET_APPS.map((targetApp) => ({
            targetApp,
            canonicalRole: input.canonicalRole,
            nativeRole: mapCanonicalToNativeRole(
              input.canonicalRole,
              targetApp,
              input.divisionCode ?? null
            ),
            divisionCode: input.divisionCode ?? null,
          })),
        },
      },
    });

    await prisma.auditEvent.create({
      data: {
        actorId: actor.id,
        eventType: 'DIRECTORY_USER_CREATED',
        entityType: 'USER',
        entityId: created.id,
        metadata: {
          email: created.email,
          canonicalRole: created.canonicalRole,
          divisionCode: created.divisionCode,
        },
      },
    });

    if (isPhaseEnabled(2)) {
      await OutboxWorkerService.enqueueIdentitySync({
        id: created.id,
        email: created.email,
        fullName: created.fullName,
        nrp: created.nrp,
        passwordHash,
        pwdSig,
        canonicalRole: created.canonicalRole,
        divisionCode: created.divisionCode,
        avatarUrl: created.avatarUrl,
        isActive: created.isActive,
        invalidateSessions: false,
      });
    }

    return created;
  }

  static async updateUser(
    actor: { id: string; canonicalRole: CanonicalRole },
    targetUserId: string,
    input: {
      fullName?: string;
      nrp?: string | null;
      avatarUrl?: string | null;
      canonicalRole?: CanonicalRole;
      divisionCode?: DivisionCode | null;
      badgeHex?: string;
      isActive?: boolean;
    }
  ) {
    const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) throw new Error('NOT_FOUND');

    if (
      input.canonicalRole &&
      !canAssignRole(actor.canonicalRole, input.canonicalRole)
    ) {
      throw new Error('FORBIDDEN_HIERARCHY');
    }

    const nextRole = input.canonicalRole ?? existing.canonicalRole;
    const nextDiv =
      input.divisionCode !== undefined ? input.divisionCode : existing.divisionCode;
    const nextActive =
      input.isActive !== undefined ? input.isActive : existing.isActive;
    const invalidate = existing.isActive !== nextActive && !nextActive;

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(input.fullName ? { fullName: input.fullName.trim() } : {}),
        ...(input.nrp !== undefined ? { nrp: input.nrp ? input.nrp.trim() : null } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl ? input.avatarUrl.trim() : null } : {}),
        canonicalRole: nextRole,
        divisionCode: nextDiv,
        ...(input.badgeHex ? { badgeHex: input.badgeHex } : {}),
        isActive: nextActive,
        ...(invalidate ? { minTokenIat: BigInt(Date.now()) } : {}),
      },
    });

    for (const targetApp of FLEET_APPS) {
      await prisma.userRoleMapping.upsert({
        where: { userId_targetApp: { userId: updated.id, targetApp } },
        update: {
          canonicalRole: nextRole,
          nativeRole: mapCanonicalToNativeRole(nextRole, targetApp, nextDiv),
          divisionCode: nextDiv,
        },
        create: {
          userId: updated.id,
          targetApp,
          canonicalRole: nextRole,
          nativeRole: mapCanonicalToNativeRole(nextRole, targetApp, nextDiv),
          divisionCode: nextDiv,
        },
      });
    }

    invalidateUserCache(updated.id);

    await prisma.auditEvent.create({
      data: {
        actorId: actor.id,
        eventType: 'DIRECTORY_USER_UPDATED',
        entityType: 'USER',
        entityId: updated.id,
        metadata: {
          email: updated.email,
          canonicalRole: nextRole,
          divisionCode: nextDiv,
          isActive: nextActive,
        },
      },
    });

    if (isPhaseEnabled(2)) {
      await OutboxWorkerService.enqueueIdentitySync({
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        nrp: updated.nrp,
        canonicalRole: nextRole,
        divisionCode: nextDiv,
        avatarUrl: updated.avatarUrl,
        isActive: nextActive,
        invalidateSessions: invalidate,
      });
    }

    return updated;
  }
}
