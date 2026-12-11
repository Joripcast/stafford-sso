'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { role: 'SYSTEM_ADMIN', email: 'admin@gsi.co.id', label: 'IT Admin' },
  { role: 'EXECUTIVE_BOD', email: 'darmawan.bod@gsi.co.id', label: 'BOD (scrypt)' },
  { role: 'HC_OFFICER', email: 'staff.hc@gsi.co.id', label: 'Staff HC' },
  { role: 'DIVISION_MENTOR', email: 'mentor.digital@gsi.co.id', label: 'Tech Mentor' },
  { role: 'DIV_STAFF', email: 'employee.ops@gsi.co.id', label: 'Staff Ops' },
  { role: 'INTERN', email: 'aulia.rahmawati@itb.ac.id', label: 'Pemagang' },
];

export function SsoAuthCard({ redirectAfterLogin = '/' }: { redirectAfterLogin?: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<'login' | 'otp'>('login');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // OTP activation / reset state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  async function doLogin(targetEmail: string, targetPassword: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const json = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? 'Email atau kata sandi tidak valid.');
        setLoading(false);
        return;
      }
      const nextParam = new URLSearchParams(window.location.search).get('next');
      if (nextParam && nextParam.startsWith('/')) {
        window.location.assign(nextParam);
        return;
      }
      router.push(redirectAfterLogin);
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server autentikasi Stafford.');
      setLoading(false);
    }
  }

  function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    void doLogin(email, password);
  }

  async function handleRequestOtp() {
    setOtpLoading(true);
    setOtpError(null);
    setOtpMessage(null);
    setOtpPreview(null);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: otpEmail, purpose: 'ACCOUNT_ACTIVATION' }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: { devOtpPreview?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setOtpError(json.error?.message ?? 'Gagal mengirim kode OTP.');
      } else {
        setOtpMessage('Kode OTP 6-digit telah diterbitkan (berlaku 10 menit).');
        if (json.data?.devOtpPreview) {
          setOtpPreview(json.data.devOtpPreview);
        }
      }
    } catch {
      setOtpError('Gagal menghubungi layanan OTP.');
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setOtpLoading(true);
    setOtpError(null);
    setOtpMessage(null);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: otpEmail,
          otpCode,
          newPassword,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        setOtpError(json.error?.message ?? 'Verifikasi OTP gagal.');
      } else {
        setOtpMessage('Kata sandi berhasil diperbarui. Silakan masuk dengan SSO.');
        setEmail(otpEmail);
        setPassword('');
        setTab('login');
      }
    } catch {
      setOtpError('Gagal memverifikasi OTP.');
    } finally {
      setOtpLoading(false);
    }
  }

  return (
    <div className="w-full bento-card p-6 sm:p-7 space-y-5 shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-[12px] border border-[var(--border)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`rounded-[9px] px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'login'
                ? 'bg-[#4338CA] text-white'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Masuk SSO
          </button>
          <button
            type="button"
            onClick={() => setTab('otp')}
            className={`rounded-[9px] px-3 py-1.5 text-xs font-bold cursor-pointer ${
              tab === 'otp'
                ? 'bg-[#4338CA] text-white'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Aktivasi / Reset OTP
          </button>
        </div>

        <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] font-semibold text-[var(--accent)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Dual-Hash SSO
        </span>
      </div>

      {tab === 'login' ? (
        <>
          <div>
            <h2 className="text-xl font-bold">Masuk ke Portal Identitas GSI</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Satu akun untuk Rahma, Preston, dan Derby.
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold mb-1">Email Korporat</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@gsi.co.id"
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm"
              />
            </div>

            {error && (
              <div className="rounded-[12px] bg-red-600 px-3.5 py-2 text-xs font-semibold text-white">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#4338CA] py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk SSO'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {process.env.NODE_ENV !== 'production' && (
            <div className="pt-4 border-t border-[var(--border)] space-y-2">
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[var(--ink-muted)]">
                Akun Demo Development (Stafford@2026!)
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('Stafford@2026!');
                      void doLogin(acc.email, 'Stafford@2026!');
                    }}
                    className="text-left rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 hover:border-[#4338CA] cursor-pointer"
                  >
                    <div className="font-mono-tech text-[10px] font-bold text-[var(--accent)] truncate">
                      {acc.role}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">
                      {acc.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <div>
            <h2 className="text-xl font-bold">Aktivasi Akun &amp; Reset Sandi OTP</h2>
            <p className="text-xs text-[var(--ink-muted)] mt-1">
              Masukkan email terdaftar untuk menerima kode OTP 6-digit.
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="email"
              value={otpEmail}
              onChange={(e) => setOtpEmail(e.target.value)}
              placeholder="nama@gsi.co.id"
              className="flex-1 rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              disabled={otpLoading || !otpEmail}
              onClick={() => void handleRequestOtp()}
              className="rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold hover:border-[#4338CA] cursor-pointer disabled:opacity-50"
            >
              Kirim OTP
            </button>
          </div>

          {otpPreview && (
            <div className="rounded-[12px] border border-[#4338CA]/40 bg-[var(--accent-soft)] px-3.5 py-2 font-mono-tech text-xs font-bold text-[var(--accent)]">
              Preview OTP Development: {otpPreview}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <div>
              <label className="block text-xs font-bold mb-1">Kode OTP (6 Digit)</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm font-mono-tech"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Kata Sandi Baru (min. 8 karakter)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm"
              />
            </div>

            {otpError && (
              <div className="rounded-[12px] bg-red-600 px-3.5 py-2 text-xs font-semibold text-white">
                {otpError}
              </div>
            )}
            {otpMessage && (
              <div className="rounded-[12px] bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white">
                {otpMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={otpLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-[12px] bg-[#4338CA] py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
            >
              <MailCheck className="h-4 w-4" />
              <span>{otpLoading ? 'Memproses...' : 'Verifikasi OTP & Simpan Sandi'}</span>
            </button>
          </form>
        </>
      )}
    </div>
  );
}
