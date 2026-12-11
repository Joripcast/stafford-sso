'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import { Camera, RotateCcw, Upload, X } from 'lucide-react';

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

export function AvatarModal({
  open,
  onClose,
  fullName,
  currentAvatarUrl,
  badgeHex,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  fullName: string;
  currentAvatarUrl: string | null;
  badgeHex: string;
  onSaved: (nextAvatarUrl: string | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [nameInput, setNameInput] = useState<string>(fullName);
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentAvatarUrl);
  const [urlInput, setUrlInput] = useState<string>(
    currentAvatarUrl && !currentAvatarUrl.startsWith('data:') ? currentAvatarUrl : ''
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await compressToSquareDataUrl(file, 256);
      setPreviewUrl(dataUrl);
      setUrlInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  }

  async function saveAvatar(targetUrl: string | null) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/profile/avatar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatarUrl: targetUrl,
          fullName: nameInput.trim() || fullName,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: { avatarUrl: string | null; sync?: { succeeded: number; processed: number } | null };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Gagal menyimpan avatar.');
      } else {
        setPreviewUrl(json.data?.avatarUrl ?? null);
        setNotice(
          'Avatar disimpan dan disinkronkan ke STAFFORD, RAHMA, PRESTON, dan DERBY.'
        );
        onSaved(json.data?.avatarUrl ?? null);
      }
    } catch {
      setError('Gagal menghubungi server STAFFORD.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md bento-card p-6 space-y-4 shadow-2xl bg-[var(--surface-elevated)]">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-base font-bold">Foto Avatar Ekosistem GSI</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--bg)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={fullName}
              className="h-20 w-20 rounded-full object-cover border-2 border-[var(--accent)] shrink-0"
            />
          ) : (
            <div
              className="h-20 w-20 rounded-full flex items-center justify-center text-white text-xl font-bold shrink-0"
              style={{ backgroundColor: badgeHex || '#4338CA' }}
            >
              {getInitials(fullName)}
            </div>
          )}

          <div className="space-y-2 flex-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold hover:border-[var(--accent)] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Pilih Foto (PNG / JPG / WebP)</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setPreviewUrl(null);
                setUrlInput('');
                void saveAvatar(null);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset ke Inisial</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold">Nama Lengkap</label>
          <input
            type="text"
            minLength={2}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold">Atau URL Gambar (opsional)</label>
          <input
            type="url"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              if (e.target.value.trim()) setPreviewUrl(e.target.value.trim());
            }}
            placeholder="https://..."
            className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
          />
        </div>

        {error && (
          <div className="rounded-[10px] bg-red-600 px-3 py-2 text-xs font-semibold text-white">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-[10px] bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">
            {notice}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[10px] border border-[var(--border)] px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAvatar(previewUrl)}
            className="rounded-[10px] bg-[#4338CA] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan & Sinkronkan'}
          </button>
        </div>
      </div>
    </div>
  );
}
