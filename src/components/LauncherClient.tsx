'use client';

import { useState } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import { QuickTutorial } from './QuickTutorial';
import type { FleetHealthEntry } from '@/services/fleet-manifest-service';

export function LauncherClient({
  initialManifest,
  showTutorialDefault = false,
}: {
  initialManifest: {
    idp: { rolloutPhase: number };
    cachedAt: string;
    apps: FleetHealthEntry[];
  };
  showTutorialDefault?: boolean;
}) {
  const [manifest, setManifest] = useState(initialManifest);
  const [showTour, setShowTour] = useState(showTutorialDefault);
  const [refreshing, setRefreshing] = useState(false);

  async function refreshManifest() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/v1/fleet/manifest');
      if (res.ok) {
        const json = (await res.json()) as { data?: typeof initialManifest };
        if (json.data) setManifest(json.data);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function launch(app: FleetHealthEntry) {
    if (manifest.idp.rolloutPhase >= 2) {
      const res = await fetch(`/api/sso/authorize?targetApp=${app.id}`);
      if (res.ok) {
        const json = (await res.json()) as { data?: { consumeUrl?: string } };
        if (json.data?.consumeUrl) {
          window.location.assign(json.data.consumeUrl);
          return;
        }
      }
    }
    window.open(app.baseUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="space-y-6">
      <QuickTutorial open={showTour} onClose={() => setShowTour(false)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">GSI Fleet Launcher</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Status kesehatan aplikasi armada dan peluncuran SSO 1-klik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshManifest()}
          className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Segarkan Healthcheck</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {manifest.apps.map((app) => (
          <article
            key={app.id}
            style={{ borderTopColor: app.accentHex }}
            className="bento-card border-t-4 p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <img
                  src={`/images/${app.id.toLowerCase()}-logo.svg`}
                  alt={app.name}
                  className="h-7 w-auto"
                />
                <span
                  className={`font-mono-tech inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    app.health.status === 'HEALTHY'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : app.health.status === 'DEGRADED'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      app.health.status === 'HEALTHY'
                        ? 'bg-emerald-500'
                        : app.health.status === 'DEGRADED'
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                    }`}
                  />
                  {app.health.status} · {app.health.latencyMs}ms
                </span>
              </div>

              <p className="text-sm text-[var(--ink-muted)]">{app.tagline}</p>

              <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                URL: {app.baseUrl}
              </div>

              {app.userNativeRole && (
                <div className="pt-1">
                  <span className="font-mono-tech rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-bold">
                    Peran Lokal: {app.userNativeRole}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void launch(app)}
              style={{ backgroundColor: app.accentHex }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[12px] py-2.5 text-sm font-bold text-white cursor-pointer hover:opacity-90"
            >
              <span>Buka {app.name}</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
