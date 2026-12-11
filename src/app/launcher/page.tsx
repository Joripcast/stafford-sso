import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/guard';
import { getStaffordRolloutPhase } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { StaffordShell } from '@/components/StaffordShell';
import { FleetManifestService } from '@/services/fleet-manifest-service';
import { ClockGreetingBanner } from '@/components/ClockGreetingBanner';
import { LauncherClient } from '@/components/LauncherClient';

export default async function LauncherPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  const session = await getSessionUser();
  if (!session) redirect('/');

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
  if (!user) redirect('/');

  const manifest = await FleetManifestService.getManifest(user);
  const sp = await searchParams;

  return (
    <StaffordShell user={user} rolloutPhase={getStaffordRolloutPhase()}>
      <div className="space-y-6">
        <ClockGreetingBanner user={user} />
        <LauncherClient
          initialManifest={manifest}
          showTutorialDefault={sp.reset === '1'}
        />
      </div>
    </StaffordShell>
  );
}
