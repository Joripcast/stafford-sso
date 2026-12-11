'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Camera,
  Grid3x3,
  KeyRound,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { AvatarModal } from './AvatarModal';

export interface StaffordUserView {
  id: string;
  email: string;
  fullName: string;
  nrp?: string | null;
  avatarUrl?: string | null;
  canonicalRole: string;
  divisionCode: string | null;
  badgeHex: string;
}

export function StaffordShell({
  user,
  rolloutPhase,
  children,
}: {
  user: StaffordUserView;
  rolloutPhase: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);

  useEffect(() => {
    const saved = localStorage.getItem('stafford_theme');
    if (saved === 'dark') {
      setDark(true);
      document.documentElement.classList.add('dark');
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setSwitcherOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setSwitcherOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('stafford_theme', next ? 'dark' : 'light');
  }

  async function handleLogout(global = false) {
    await fetch(`/api/auth/logout${global ? '?global=1' : ''}`, {
      method: 'POST',
    });
    router.push('/');
    router.refresh();
  }

  async function launchApp(targetApp: 'RAHMA' | 'PRESTON' | 'DERBY') {
    const res = await fetch(`/api/sso/authorize?targetApp=${targetApp}`);
    if (res.ok) {
      const json = (await res.json()) as { data?: { consumeUrl?: string } };
      if (json.data?.consumeUrl) {
        window.location.assign(json.data.consumeUrl);
      }
    }
  }

  const navLinks = [
    { href: '/launcher', label: 'Fleet Launcher', icon: KeyRound },
    { href: '/profile', label: 'Profil & Avatar', icon: UserCog },
    { href: '/directory', label: 'Role Directory', icon: Users },
    { href: '/security', label: 'Sesi & Audit', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#4338CA] text-white font-bold text-sm">
                S
              </span>
              <span className="text-xl font-bold tracking-tight">Stafford</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1.5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 rounded-[12px] px-3 py-1.5 text-sm font-semibold transition ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Cari Cepat</span>
              <kbd className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)]">
                Ctrl+K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] cursor-pointer"
                title="GSI Fleet Switcher (Alt+Shift+G)"
              >
                <Grid3x3 className="h-4 w-4 text-[var(--accent)]" />
                <span className="hidden sm:inline">GSI Fleet</span>
                <kbd className="font-mono-tech text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)]">
                  Alt+Shift+G
                </kbd>
              </button>

              {switcherOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-[16px] border border-[var(--border)] bg-[var(--surface-elevated)] p-2.5 shadow-xl space-y-1.5 z-50">
                  <div className="font-mono-tech text-[10px] font-bold uppercase text-[var(--ink-muted)] px-1">
                    GSI Fleet SSO (Phase {rolloutPhase})
                  </div>
                  {(
                    [
                      { id: 'RAHMA', name: 'Rahma', color: '#0084D1', sub: 'KPI & PICA' },
                      { id: 'PRESTON', name: 'Preston', color: '#0A7B83', sub: 'Rekrutmen & Kanban' },
                      { id: 'DERBY', name: 'Derby', color: '#D9810D', sub: 'Knowledge & Handover' },
                    ] as const
                  ).map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => void launchApp(app.id)}
                      style={{ borderLeftColor: app.color }}
                      className="w-full text-left rounded-[12px] border border-[var(--border)] border-l-4 px-3 py-2 hover:bg-[var(--bg)] cursor-pointer"
                    >
                      <img
                        src={`/images/${app.id.toLowerCase()}-logo.svg`}
                        alt={app.name}
                        className="h-4 w-auto mb-1"
                      />
                      <div className="text-[11px] text-[var(--ink-muted)]">{app.sub}</div>
                    </button>
                  ))}
                  {rolloutPhase >= 3 && (
                    <button
                      type="button"
                      onClick={() => void handleLogout(true)}
                      className="w-full mt-1 rounded-[10px] border border-red-500/30 bg-red-500/10 py-1.5 text-xs font-bold text-red-600 cursor-pointer"
                    >
                      Global Single Logout
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-2 hover:border-[var(--accent)] cursor-pointer"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-[#4338CA]" />}
            </button>

            <button
              type="button"
              onClick={() => void handleLogout(false)}
              title="Keluar"
              className="rounded-[12px] border border-red-500/30 bg-red-500/10 p-2 text-red-600 hover:bg-red-500/20 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Role Context Strip */}
        <section className="no-print bento-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              title="Ubah Foto Avatar (Sinkron ke Semua Sistem)"
              className="relative group inline-flex items-center justify-center rounded-full cursor-pointer"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={user.fullName}
                  className="h-9 w-9 rounded-full object-cover border border-[var(--border)]"
                />
              ) : (
                <span
                  className="h-9 w-9 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: user.badgeHex || '#4338CA' }}
                >
                  {user.fullName
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join('')}
                </span>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center">
                <Camera className="h-2.5 w-2.5 text-[var(--accent)]" />
              </span>
            </button>
            <span className="font-bold">{user.fullName}</span>
            {user.nrp && (
              <span className="font-mono-tech rounded-[8px] border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-xs font-semibold">
                NRP: {user.nrp}
              </span>
            )}
            <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
              {user.email}
            </span>
            <span
              className="font-mono-tech rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
              style={{ backgroundColor: user.badgeHex || '#4338CA' }}
            >
              {user.canonicalRole}
            </span>
            {user.divisionCode && (
              <span className="font-mono-tech rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs">
                {user.divisionCode}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold hover:border-[var(--accent)] cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Ubah Avatar</span>
            </button>
            <div className="font-mono-tech text-xs text-[var(--ink-muted)]">
              STAFFORD_ROLLOUT_PHASE={rolloutPhase}
            </div>
          </div>
        </section>

        {children}
      </main>

      <AvatarModal
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        fullName={user.fullName}
        currentAvatarUrl={avatarUrl}
        badgeHex={user.badgeHex}
        onSaved={(nextUrl) => {
          setAvatarUrl(nextUrl);
          router.refresh();
        }}
      />

      {cmdOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-20 p-4">
          <div className="w-full max-w-lg rounded-[16px] border border-[var(--border)] bg-[var(--surface-elevated)] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
              <span className="font-mono-tech text-xs font-bold text-[var(--accent)]">
                COMMAND PALETTE (CTRL+K)
              </span>
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="p-1 rounded hover:bg-[var(--bg)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 text-sm">
              {navLinks.map((n) => (
                <button
                  key={n.href}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    router.push(n.href);
                  }}
                  className="text-left rounded-[10px] border border-[var(--border)] px-3 py-2 hover:border-[var(--accent)] cursor-pointer"
                >
                  Ke {n.label} ({n.href})
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  toggleTheme();
                }}
                className="text-left rounded-[10px] border border-[var(--border)] px-3 py-2 hover:border-[var(--accent)] cursor-pointer"
              >
                Ganti Tema Light / Night-Comfort Dark
              </button>
              {rolloutPhase >= 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    void handleLogout(true);
                  }}
                  className="text-left rounded-[10px] border border-red-500/30 px-3 py-2 text-red-600 cursor-pointer"
                >
                  Global Single Logout (Semua Aplikasi)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
