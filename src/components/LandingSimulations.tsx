'use client';

import { useState } from 'react';
import { CheckCircle2, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { CANONICAL_ROLES, getAllNativeRoles } from '@/lib/canonical-rbac';
import type { CanonicalRole } from '@prisma/client';

export function LandingSimulations() {
  const [sim1State, setSim1State] = useState<'IDLE' | 'ISSUED' | 'CONSUMED' | 'REPLAY_BLOCKED'>('IDLE');
  const [sim2Role, setSim2Role] = useState<CanonicalRole>('HC_OFFICER');
  const [sim3Revoked, setSim3Revoked] = useState(false);

  const roles = getAllNativeRoles(sim2Role, sim2Role === 'HC_OFFICER' ? 'HCGA' : 'ITDT');

  return (
    <div className="space-y-6">
      {/* Simulasi 01: SSO 60 Detik & Anti-Replay */}
      <section className="bento-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
              SIMULASI 01 · PROTOKOL SSO 60 DETIK
            </span>
            <h2 className="text-lg font-bold">Penerbitan Token HMAC-SHA256 &amp; Anti-Replay</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSim1State('ISSUED')}
              className="rounded-[10px] bg-[#4338CA] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              1. Authorize (60s)
            </button>
            <button
              type="button"
              disabled={sim1State === 'IDLE'}
              onClick={() =>
                setSim1State(sim1State === 'CONSUMED' || sim1State === 'REPLAY_BLOCKED' ? 'REPLAY_BLOCKED' : 'CONSUMED')
              }
              className="rounded-[10px] border border-[var(--border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              2. Exchange Token
            </button>
            <button
              type="button"
              onClick={() => setSim1State('IDLE')}
              className="rounded-[10px] border border-[var(--border)] p-1.5 cursor-pointer"
              title="Reset"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-4 font-mono-tech text-xs">
          {sim1State === 'IDLE' && 'Status: Siap menerbitkan ephemeral token HMAC-SHA256.'}
          {sim1State === 'ISSUED' && 'Status: Token jti="9f2c...a1" diterbitkan (TTL 60s) untuk target_app=PRESTON.'}
          {sim1State === 'CONSUMED' && (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              HTTP 200 OK — Nonce jti ditandai consumedAt=NOW(), cookie sesi PRESTON diterbitkan!
            </span>
          )}
          {sim1State === 'REPLAY_BLOCKED' && (
            <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400">
              <ShieldAlert className="h-4 w-4" />
              HTTP 401 UNAUTHORIZED — Replay terdeteksi! Nonce jti sudah terpakai dan dicatat ke audit_events.
            </span>
          )}
        </div>
      </section>

      {/* Simulasi 02: Matriks Pemetaan RBAC 4-Aplikasi */}
      <section className="bento-card p-6 space-y-4">
        <div>
          <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
            SIMULASI 02 · CANONICAL RBAC MATRIX
          </span>
          <h2 className="text-lg font-bold">Pemetaan 1 Peran Kanonik ke 4 Aplikasi Armada</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {CANONICAL_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSim2Role(r)}
              className={`font-mono-tech rounded-[10px] px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                sim2Role === r
                  ? 'bg-[#4338CA] text-white border-[#4338CA]'
                  : 'border-[var(--border)] bg-[var(--bg)]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { app: 'STAFFORD', color: '#4338CA', val: roles.STAFFORD },
              { app: 'RAHMA', color: '#0084D1', val: roles.RAHMA },
              { app: 'PRESTON', color: '#0A7B83', val: roles.PRESTON },
              { app: 'DERBY', color: '#D9810D', val: roles.DERBY },
            ] as const
          ).map((item) => (
            <div
              key={item.app}
              style={{ borderTopColor: item.color }}
              className="rounded-[14px] border border-[var(--border)] border-t-4 bg-[var(--bg)] p-3.5"
            >
              <div className="font-mono-tech text-[11px] font-bold" style={{ color: item.color }}>
                {item.app}
              </div>
              <div className="font-mono-tech text-sm font-bold mt-1">{item.val}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Simulasi 03: Global Logout & Outbox Fan-Out */}
      <section className="bento-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
              SIMULASI 03 · GLOBAL LOGOUT &amp; OUTBOX FAN-OUT
            </span>
            <h2 className="text-lg font-bold">Propagasi Penonaktifan Akun &amp; Pencabutan Sesi</h2>
          </div>
          <button
            type="button"
            onClick={() => setSim3Revoked((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-red-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{sim3Revoked ? 'Reset Simulasi' : 'Simulasikan isActive = false'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono-tech">
          {(['RAHMA (:3456)', 'PRESTON (:3000)', 'DERBY (:3001)'] as const).map((target) => (
            <div
              key={target}
              className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 flex items-center justify-between"
            >
              <span>{target}</span>
              <span
                className={`rounded-full px-2 py-0.5 font-bold ${
                  sim3Revoked
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {sim3Revoked ? 'REVOKED' : 'ACTIVE'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
