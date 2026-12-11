'use client';

import { useCallback, useEffect, useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import { CANONICAL_ROLES, DIVISION_CODES } from '@/lib/canonical-rbac';
import { HexRolePicker } from './HexRolePicker';

const ROLE_LABELS: Record<string, string> = {
  SYSTEM_ADMIN: 'Super Admin',
  EXECUTIVE_BOD: 'BOD',
  HC_OFFICER: 'Head Dept',
  DIVISION_MENTOR: 'Mentor',
  DIV_STAFF: 'Karyawan Reguler',
  INTERN: 'Intern',
};

const DEPT_LABELS: Record<string, string> = {
  DS: 'DS — Digital Solution',
  FAT: 'FAT — Finance, Accounting & Tax',
  HCGA: 'HCGA — Human Capital & GA',
  MKT: 'MKT — Marketing',
  MS: 'MS — Manpower Solution',
  PS: 'PS — Process Solution',
  SCS: 'SCS — Sales & Commercial Solution',
};

interface DirectoryUser {
  id: string;
  email: string;
  fullName: string;
  nrp: string | null;
  avatarUrl: string | null;
  canonicalRole: string;
  divisionCode: string | null;
  badgeHex: string;
  isActive: boolean;
  fleetRoles: {
    STAFFORD: string;
    RAHMA: string;
    PRESTON: string;
    DERBY: string;
  };
}

export function DirectoryClient({
  actorRole,
  rolloutPhase,
}: {
  actorRole: string;
  rolloutPhase: number;
}) {
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingHex, setEditingHex] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/directory/users');
      const json = (await res.json()) as {
        success?: boolean;
        data?: DirectoryUser[];
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message ?? 'Tidak diizinkan melihat direktori.');
      }
      setUsers(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat direktori');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateUser(
    id: string,
    patch: Record<string, unknown>
  ) {
    const res = await fetch(`/api/v1/directory/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await load();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      setError(j.error?.message ?? 'Gagal memperbarui user.');
    }
  }

  const canEdit = actorRole === 'SUPER_ADMIN' || actorRole === 'DEPT_HEAD';

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Canonical RBAC Role Directory</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Pemetaan peran terpadu lintas STAFFORD, RAHMA, PRESTON, dan DERBY.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Muat Ulang</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-[12px] bg-[#4338CA] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Matriks (A4)</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] bg-red-600 px-4 py-2.5 text-xs font-semibold text-white">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bento-card p-8 text-center text-sm text-[var(--ink-muted)]">
          Memuat direktori peran...
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => (
            <article key={u.id} className="bento-card print-avoid-break p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{u.fullName}</span>
                    <span
                      className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.isActive
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-500/15 text-red-600'
                      }`}
                    >
                      {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
                    {u.email}
                    {u.nrp ? ` · NRP: ${u.nrp}` : ''}
                  </div>
                </div>

                {canEdit && (
                  <div className="no-print flex flex-wrap items-center gap-2 text-xs">
                    <select
                      value={u.canonicalRole}
                      onChange={(e) =>
                        void updateUser(u.id, { canonicalRole: e.target.value })
                      }
                      className="font-mono-tech rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 font-bold"
                    >
                      {CANONICAL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r] ?? r}
                        </option>
                      ))}
                    </select>

                    <select
                      value={u.divisionCode ?? ''}
                      onChange={(e) =>
                        void updateUser(u.id, {
                          divisionCode: e.target.value || null,
                        })
                      }
                      className="font-mono-tech rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5"
                    >
                      <option value="">Tanpa Dept</option>
                      {DIVISION_CODES.map((d) => (
                        <option key={d} value={d}>
                          {DEPT_LABELS[d] ?? d}
                        </option>
                      ))}
                    </select>

                    {rolloutPhase >= 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingHex(editingHex === u.id ? null : u.id)
                        }
                        className="rounded-[10px] border border-[var(--border)] px-2.5 py-1.5 font-semibold cursor-pointer"
                      >
                        Warna HEX
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        void updateUser(u.id, { isActive: !u.isActive })
                      }
                      className="rounded-[10px] border border-[var(--border)] px-2.5 py-1.5 font-semibold cursor-pointer"
                    >
                      {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                )}
              </div>

              {editingHex === u.id && rolloutPhase >= 2 && (
                <div className="no-print">
                  <HexRolePicker
                    value={u.badgeHex}
                    label={u.canonicalRole}
                    onChange={(hex) => void updateUser(u.id, { badgeHex: hex })}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border)] font-mono-tech text-xs">
                <div>
                  <span className="text-[var(--ink-muted)]">STAFFORD:</span>{' '}
                  <strong>{u.fleetRoles.STAFFORD}</strong>
                </div>
                <div>
                  <span className="text-[#0084D1]">RAHMA:</span>{' '}
                  <strong>{u.fleetRoles.RAHMA}</strong>
                </div>
                <div>
                  <span className="text-[#0A7B83]">PRESTON:</span>{' '}
                  <strong>{u.fleetRoles.PRESTON}</strong>
                </div>
                <div>
                  <span className="text-[#D9810D]">DERBY:</span>{' '}
                  <strong>{u.fleetRoles.DERBY}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
