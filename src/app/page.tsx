import { ShieldCheck } from 'lucide-react';
import { getSessionUser } from '@/lib/guard';
import { getStaffordRolloutPhase } from '@/lib/env';
import { prisma } from '@/lib/prisma';
import { FleetManifestService } from '@/services/fleet-manifest-service';
import { StaffordShell } from '@/components/StaffordShell';
import { ClockGreetingBanner } from '@/components/ClockGreetingBanner';
import { LauncherClient } from '@/components/LauncherClient';
import { SsoAuthCard } from '@/components/SsoAuthCard';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  const session = await getSessionUser();

  if (session) {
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

    if (user) {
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
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#4338CA] text-white font-bold">
              S
            </span>
            <span className="text-xl font-bold tracking-tight">Stafford</span>
            <span className="hidden sm:inline font-mono-tech text-xs text-[var(--ink-muted)]">
              PT Global Service Indonesia
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs font-bold text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" />
            CENTRAL SSO · PORT :3002
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <section className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono-tech text-xs font-bold text-[var(--accent)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              GSI UNIFIED IDENTITY PROVIDER
            </span>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Single Token Access For Fleet Operations &amp; Role Directory
            </h1>

            <p className="max-w-2xl text-sm sm:text-base text-[var(--ink-muted)]">
              Masuk sekali dengan akun korporat PT Global Service Indonesia untuk mengakses
              seluruh ekosistem armada aplikasi dan direktori peran terpadu tanpa login ulang.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="bento-card p-4 border-t-4 border-t-[#0084D1]">
                <img src="/images/rahma-logo.svg" alt="Rahma" className="h-6 w-auto" />
                <div className="text-xs text-[var(--ink-muted)] mt-1.5">
                  KPI Governance &amp; Mitigasi PICA
                </div>
                <div className="font-mono-tech text-[11px] text-[var(--ink-muted)] mt-2">
                  localhost:3456
                </div>
              </div>
              <div className="bento-card p-4 border-t-4 border-t-[#0A7B83]">
                <img src="/images/preston-logo.svg" alt="Preston" className="h-6 w-auto" />
                <div className="text-xs text-[var(--ink-muted)] mt-1.5">
                  Rekrutmen, Kontrak &amp; Kanban
                </div>
                <div className="font-mono-tech text-[11px] text-[var(--ink-muted)] mt-2">
                  localhost:3000
                </div>
              </div>
              <div className="bento-card p-4 border-t-4 border-t-[#D9810D]">
                <img src="/images/derby-logo.svg" alt="Derby" className="h-6 w-auto" />
                <div className="text-xs text-[var(--ink-muted)] mt-1.5">
                  Knowledge &amp; Handover Vault
                </div>
                <div className="font-mono-tech text-[11px] text-[var(--ink-muted)] mt-2">
                  localhost:3001
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5">
            <SsoAuthCard redirectAfterLogin="/" />
          </section>
        </div>
      </main>
    </div>
  );
}
