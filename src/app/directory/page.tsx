import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/guard';
import { getStaffordRolloutPhase } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { StaffordShell } from '@/components/StaffordShell';
import { DirectoryClient } from '@/components/DirectoryClient';

export default async function DirectoryPage() {
  const session = await getSessionUser();
  if (!session) redirect('/login');

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      nrp: true,
      avatarUrl: true,
      canonicalRole: true,
      divisionCode: true,
      badgeHex: true,
    },
  });
  if (!user) redirect('/login');

  return (
    <StaffordShell user={user} rolloutPhase={getStaffordRolloutPhase()}>
      <DirectoryClient
        actorRole={user.canonicalRole}
        rolloutPhase={getStaffordRolloutPhase()}
      />
    </StaffordShell>
  );
}
