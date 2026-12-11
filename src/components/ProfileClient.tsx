'use client';

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, CheckCircle2, RotateCcw, Save, Upload } from 'lucide-react';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function compressToSquareDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const minDim = Math.min(img.width, img.height);
        const sx = Math.round((img.width - minDim) / 2);
        const sy = Math.round((img.height - minDim) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        resolve(canvas.toDataURL('image/webp', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileClient({
  user,
  fleetUrls,
}: {
  user: {
    email: string;
    fullName: string;
    nrp: string | null;
    avatarUrl: string | null;
    canonicalRole: string;
    divisionCode: string | null;
    badgeHex: string;
  };
  fleetUrls: { RAHMA: string; PRESTON: string; DERBY: string };
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [fullName, setFullName] = useState(user.fullName);
  const [nrp, setNrp] = useState(user.nrp ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl);
  const [urlInput, setUrlInput] = useState(
    user.avatarUrl && !user.avatarUrl.startsWith('data:') ? user.avatarUrl : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await compressToSquareDataUrl(file, 256);
      setAvatarUrl(dataUrl);
      setUrlInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      e.target.value = '';
    }
  }

  async function saveProfile(nextAvatar: string | null) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/profile/avatar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          nrp: nrp.trim() || null,
          avatarUrl: nextAvatar,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: {
          fullName?: string;
          nrp?: string | null;
          avatarUrl?: string | null;
          sync?: { succeeded: number; processed: number } | null;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Gagal menyimpan profil.');
        return;
      }
      setAvatarUrl(json.data?.avatarUrl ?? null);
      const syncInfo = json.data?.sync
        ? ` (${json.data.sync.succeeded}/${json.data.sync.processed} target tersinkron langsung)`
        : '';
      setNotice(
        `Profil & avatar berhasil disimpan dan disinkronkan ke STAFFORD, RAHMA, PRESTON, dan DERBY${syncInfo}.`
      );
      router.refresh();
    } catch {
      setError('Gagal menghubungi server STAFFORD.');
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void saveProfile(avatarUrl);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kelola Profil &amp; Avatar Terpusat</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Satu perubahan di STAFFORD otomatis berlaku dan tersinkron ke RAHMA, PRESTON, dan DERBY.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-8 bento-card p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-5 pb-5 border-b border-[var(--border)]">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName}
                className="h-24 w-24 rounded-full object-cover border-2 border-[var(--accent)] shrink-0"
              />
            ) : (
              <div
                className="h-24 w-24 rounded-full flex items-center justify-center text-white text-2xl font-bold shrink-0"
                style={{ backgroundColor: user.badgeHex || '#4338CA' }}
              >
                {getInitials(fullName || user.email)}
              </div>
            )}

            <div className="space-y-2.5 flex-1 min-w-[220px]">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Camera className="h-4 w-4 text-[var(--accent)]" />
                <span>Foto Avatar Akun</span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold hover:border-[var(--accent)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Unggah Foto (PNG / JPG / WebP)</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setAvatarUrl(null);
                    setUrlInput('');
                    void saveProfile(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--border)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset ke Inisial</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">NRP / ID Karyawan</label>
              <input
                type="text"
                value={nrp}
                onChange={(e) => setNrp(e.target.value)}
                placeholder="GSI-0001"
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-mono-tech"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">URL Gambar Avatar (Opsional)</label>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  if (e.target.value.trim()) setAvatarUrl(e.target.value.trim());
                }}
                placeholder="https://..."
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-[12px] bg-red-600 px-4 py-2.5 text-xs font-semibold text-white">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-[12px] bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white">
              {notice}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-[12px] bg-[#4338CA] px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan & Menyinkronkan...' : 'Simpan & Sinkronkan ke 3 Aplikasi'}</span>
            </button>
          </div>
        </form>

        <aside className="lg:col-span-4 bento-card p-6 space-y-4">
          <h2 className="text-base font-bold">Cakupan Sinkronisasi Identitas</h2>
          <p className="text-xs text-[var(--ink-muted)]">
            Profil ini terhubung langsung ke keempat sistem PT Global Service Indonesia:
          </p>
          <ul className="space-y-2.5 text-xs">
            {[
              { name: 'Stafford (IdP)', url: '/', color: '#4338CA', port: ':3002' },
              { name: 'Rahma (KPI & PICA)', url: fleetUrls.RAHMA, color: '#0084D1', port: ':3456' },
              { name: 'Preston (Rekrutmen & Kanban)', url: fleetUrls.PRESTON, color: '#0A7B83', port: ':3000' },
              { name: 'Derby (Knowledge & Handover)', url: fleetUrls.DERBY, color: '#D9810D', port: ':3001' },
            ].map((item) => (
              <li
                key={item.name}
                style={{ borderLeftColor: item.color }}
                className="flex items-center justify-between rounded-[12px] border border-[var(--border)] border-l-4 bg-[var(--bg)] px-3 py-2.5"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: item.color }} />
                  <span>{item.name}</span>
                </div>
                <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{item.port}</span>
              </li>
            ))}
          </ul>
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3 text-xs space-y-1">
            <div className="font-bold">Identitas Sesi</div>
            <div className="font-mono-tech text-[11px] text-[var(--ink-muted)]">{user.email}</div>
            <div className="font-mono-tech text-[11px]">
              {user.canonicalRole}
              {user.divisionCode ? ` · ${user.divisionCode}` : ''}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
