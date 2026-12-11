import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/guard';
import { getFleetBaseUrls, getStaffordRolloutPhase } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { StaffordShell } from '@/components/StaffordShell';
import { ProfileClient } from '@/components/ProfileClient';

export default async function ProfilePage() {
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
      <ProfileClient user={user} fleetUrls={getFleetBaseUrls()} />
    </StaffordShell>
  );
}
