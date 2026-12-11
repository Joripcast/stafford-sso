import { NextResponse, type NextRequest } from 'next/server';
import { CanonicalRole, DivisionCode } from '@prisma/client';
import { z } from 'zod';
import { requireAuth } from '@/lib/guard';
import { DirectoryService } from '@/services/directory-service';

const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(255),
  nrp: z.string().max(64).nullable().optional(),
  avatarUrl: z.string().max(2000).nullable().optional(),
  password: z.string().min(8).max(128),
  canonicalRole: z.nativeEnum(CanonicalRole),
  divisionCode: z.nativeEnum(DivisionCode).nullable().optional(),
  badgeHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, [
    'SYSTEM_ADMIN',
    'HC_OFFICER',
    'EXECUTIVE_BOD',
  ]);
  if ('response' in auth) return auth.response;

  const users = await DirectoryService.listUsers();
  return NextResponse.json({ success: true, data: users });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['SYSTEM_ADMIN', 'HC_OFFICER']);
  if ('response' in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Data pengguna tidak valid.' },
      },
      { status: 400 }
    );
  }

  try {
    const user = await DirectoryService.createUser(auth.user, parsed.data);
    return NextResponse.json({ success: true, data: user }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'FORBIDDEN_HIERARCHY') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Tidak berhak menetapkan peran di atas wewenang Anda.',
          },
        },
        { status: 403 }
      );
    }
    if (msg === 'DUPLICATE_EMAIL') {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'CONFLICT', message: 'Email sudah terdaftar.' },
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: 'INTERNAL_ERROR', message: 'Gagal membuat akun.' } },
      { status: 500 }
    );
  }
}
