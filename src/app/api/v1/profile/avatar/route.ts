import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/guard';
import { isPhaseEnabled } from '@/lib/env';
import { OutboxWorkerService } from '@/adapters/outbox-worker';

const avatarSchema = z.object({
  avatarUrl: z.string().max(600_000).nullable().optional(),
  fullName: z.string().trim().min(2).max(255).optional(),
  nrp: z.string().trim().max(64).nullable().optional(),
});

function isValidAvatarValue(val: string | null): boolean {
  if (val === null || val === '') return true;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return true;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req);
  if ('response' in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = avatarSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Format avatar tidak valid atau terlalu besar.' } },
      { status: 400 }
    );
  }

  const normalized =
    parsed.data.avatarUrl !== undefined
      ? parsed.data.avatarUrl?.trim() || null
      : undefined;
  if (normalized !== undefined && !isValidAvatarValue(normalized)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Avatar harus berupa gambar PNG/JPEG/WebP atau URL http(s) yang valid.',
        },
      },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(normalized !== undefined ? { avatarUrl: normalized } : {}),
      ...(parsed.data.fullName ? { fullName: parsed.data.fullName } : {}),
      ...(parsed.data.nrp !== undefined ? { nrp: parsed.data.nrp || null } : {}),
    },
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

  await prisma.auditEvent.create({
    data: {
      actorId: auth.user.id,
      eventType: 'PROFILE_AVATAR_UPDATED',
      entityType: 'USER',
      entityId: updated.id,
      metadata: {
        hasAvatar: Boolean(updated.avatarUrl),
      },
    },
  });

  let syncResult: { processed: number; succeeded: number; failed: number } | null = null;
  if (isPhaseEnabled(2)) {
    await OutboxWorkerService.enqueueIdentitySync({
      id: updated.id,
      email: updated.email,
      fullName: updated.fullName,
      nrp: updated.nrp,
      canonicalRole: updated.canonicalRole,
      divisionCode: updated.divisionCode,
      avatarUrl: updated.avatarUrl,
      isActive: updated.isActive,
      invalidateSessions: false,
    });
    syncResult = await OutboxWorkerService.processPending(10).catch(() => null);
  }

  return NextResponse.json({
    success: true,
    data: {
      fullName: updated.fullName,
      nrp: updated.nrp,
      avatarUrl: updated.avatarUrl,
      sync: syncResult,
    },
  });
}
