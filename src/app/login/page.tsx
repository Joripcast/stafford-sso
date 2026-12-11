import Link from 'next/link';
import { SsoAuthCard } from '@/components/SsoAuthCard';

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col items-center justify-center p-4 gap-4">
      <div className="w-full max-w-md flex items-center justify-between px-1">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#4338CA] text-white font-bold">
            S
          </span>
          <span className="text-xl font-bold">Stafford</span>
        </Link>
        <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
          GSI Central SSO
        </span>
      </div>
      <div className="w-full max-w-md">
        <SsoAuthCard redirectAfterLogin="/" />
      </div>
    </main>
  );
}
