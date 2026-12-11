import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/guard';
import { getAllNativeRoles } from '@/lib/canonical-rbac';
import { getStorageAdapter } from '@/adapters/storage';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if ('response' in auth) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      canonicalRole: true,
      divisionCode: true,
      badgeHex: true,
      isActive: true,
      createdAt: true,
    },
  });
  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'User tidak ditemukan.' } },
      { status: 404 }
    );
  }

  const backup = {
    exportedAt: new Date().toISOString(),
    app: 'STAFFORD',
    user,
    fleetRoles: getAllNativeRoles(user.canonicalRole, user.divisionCode),
  };

  await getStorageAdapter().writeReport(
    `stafford-backup-${user.id}.json`,
    JSON.stringify(backup, null, 2)
  );

  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="stafford-profile-backup.json"',
    },
  });
}
