import { NextResponse, type NextRequest } from 'next/server';
import { CanonicalRole, DivisionCode } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/guard';
import { DirectoryService } from '@/services/directory-service';

const patchUserSchema = z.object({
  fullName: z.string().min(2).max(255).optional(),
  nrp: z.string().max(64).nullable().optional(),
  avatarUrl: z.string().max(2000).nullable().optional(),
  canonicalRole: z.nativeEnum(CanonicalRole).optional(),
  divisionCode: z.nativeEnum(DivisionCode).nullable().optional(),
  badgeHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, ['SYSTEM_ADMIN', 'HC_OFFICER']);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: 'Input tidak valid.' } },
      { status: 400 }
    );
  }

  try {
    const updated = await DirectoryService.updateUser(auth.user, id, parsed.data);
    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'FORBIDDEN_HIERARCHY') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Tidak berhak menaikkan peran ke tingkat ini.',
          },
        },
        { status: 403 }
      );
    }
    if (msg === 'NOT_FOUND') {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan.' } },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Gagal memperbarui akun.' } },
      { status: 500 }
    );
  }
}
