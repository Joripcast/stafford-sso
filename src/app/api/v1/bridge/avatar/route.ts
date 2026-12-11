import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyBridgeRequestHeaders } from '@/lib/bridge';

export async function GET(req: NextRequest) {
  const verified = verifyBridgeRequestHeaders(req.headers, '');
  if (!verified.ok) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: verified.reason },
      { status: 401 }
    );
  }

  const email = (req.nextUrl.searchParams.get('email') ?? '').trim().toLowerCase();
  if (!email) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'Parameter email wajib diisi.' },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      email: true,
      fullName: true,
      nrp: true,
      avatarUrl: true,
    },
  });

  if (!user) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json({
    email: user.email,
    fullName: user.fullName,
    nrp: user.nrp,
    avatarUrl: user.avatarUrl,
  });
}
