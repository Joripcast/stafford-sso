'use client';

import { Sparkles, X } from 'lucide-react';

export function QuickTutorial({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <section className="no-print bento-card border-[var(--accent)] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--accent)]">
          <Sparkles className="h-4 w-4" />
          Panduan Cepat Stafford (Interactive Tour)
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 hover:bg-[var(--bg)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[var(--ink-muted)]">
        <li className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3">
          <strong className="block text-[var(--ink)] mb-1">1. Fleet Launcher (/launcher)</strong>
          Pantau status kesehatan RAHMA, PRESTON, dan DERBY serta lompat 1-klik lewat SSO 60 detik.
        </li>
        <li className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3">
          <strong className="block text-[var(--ink)] mb-1">2. Role Directory (/directory)</strong>
          Kelola 6 Canonical Roles &amp; 5 Divisi PT GSI dengan sinkronisasi Outbox otomatis.
        </li>
        <li className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-3">
          <strong className="block text-[var(--ink)] mb-1">3. Keamanan &amp; Pintasan</strong>
          Tekan <code className="font-mono-tech">Ctrl+K</code> untuk Command Palette atau{' '}
          <code className="font-mono-tech">Alt+Shift+G</code> untuk App Switcher.
        </li>
      </ol>
    </section>
  );
}
