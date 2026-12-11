'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Printer, Trash2 } from 'lucide-react';

interface SessionRow {
  id: string;
  jti: string;
  device_label: string;
  ip_address: string;
  issued_apps: string[];
  expires_at: string;
  created_at: string;
}

interface AuditRow {
  id: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
  ip_address: string | null;
  created_at: string;
  actor_email: string | null;
}

export function SecurityClient({ rolloutPhase }: { rolloutPhase: number }) {
  const [currentJti, setCurrentJti] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (rolloutPhase < 3) return;
    const res = await fetch('/api/v1/security/sessions');
    const json = (await res.json()) as {
      success?: boolean;
      data?: {
        currentJti: string;
        sessions: SessionRow[];
        auditEvents: AuditRow[];
      };
      error?: { message?: string };
    };
    if (!res.ok || !json.success) {
      setError(json.error?.message ?? 'Gagal memuat sesi.');
      return;
    }
    setCurrentJti(json.data?.currentJti ?? '');
    setSessions(json.data?.sessions ?? []);
    setAudits(json.data?.auditEvents ?? []);
  }, [rolloutPhase]);

  useEffect(() => {
    void load();
  }, [load]);

  async function revokeSession(jti: string) {
    const res = await fetch(`/api/v1/security/sessions/${jti}`, {
      method: 'DELETE',
    });
    if (res.ok) await load();
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Keamanan Sesi &amp; Audit Trail</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Manajemen perangkat aktif, Remote Session Revoke, dan laporan cetak A4 Landscape.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/v1/security/backup"
            className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor .JSON</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#4338CA] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Audit (A4)</span>
          </button>
        </div>
      </div>

      {rolloutPhase < 3 ? (
        <div className="bento-card p-6 text-sm text-[var(--ink-muted)]">
          Fitur manajemen sesi jarak jauh dan audit trail aktif pada{' '}
          <code className="font-mono-tech">STAFFORD_ROLLOUT_PHASE=3</code>.
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-[12px] bg-red-600 px-4 py-2 text-xs font-semibold text-white">
              {error}
            </div>
          )}

          <section className="bento-card p-6 space-y-3">
            <h2 className="text-base font-bold">Sesi Perangkat Aktif ({sessions.length})</h2>
            <div className="divide-y divide-[var(--border)] text-xs">
              {sessions.map((s) => (
                <div
                  key={s.jti}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 print-avoid-break"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold">
                      {s.device_label}{' '}
                      {s.jti === currentJti && (
                        <span className="font-mono-tech ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                          Sesi Ini
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech text-[var(--ink-muted)]">
                      jti: {s.jti.slice(0, 12)}… · IP: {s.ip_address}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void revokeSession(s.jti)}
                    className="no-print inline-flex items-center gap-1 rounded-[10px] border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-semibold text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Cabut Sesi</span>
                  </button>
                </div>
              ))}
            </div>
          </section>

          {audits.length > 0 && (
            <section className="bento-card print-page-break p-6 space-y-3">
              <h2 className="text-base font-bold">Audit Events Keamanan Terbaru</h2>
              <div className="divide-y divide-[var(--border)] font-mono-tech text-xs">
                {audits.map((a) => (
                  <div
                    key={a.id}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 print-avoid-break"
                  >
                    <div>
                      <strong className="text-[var(--accent)]">{a.event_type}</strong> ·{' '}
                      {a.entity_type} ({a.actor_email ?? 'system'})
                    </div>
                    <span className="text-[var(--ink-muted)]">{a.created_at.slice(0, 19)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
