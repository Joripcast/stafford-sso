'use client';

import { useEffect, useState } from 'react';
import { Calendar, Clock, Sparkles } from 'lucide-react';

interface ClockUserSummary {
  fullName: string;
  canonicalRole: string;
  divisionCode: string | null;
  badgeHex: string;
}

function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function formatTwo(n: number): string {
  return String(n).padStart(2, '0');
}

export function ClockGreetingBanner({ user }: { user: ClockUserSummary }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hours = now ? now.getHours() : 9;
  const minutes = now ? now.getMinutes() : 0;
  const seconds = now ? now.getSeconds() : 0;

  const greeting = getGreetingByHour(hours);
  const digitalTime = now
    ? `${formatTwo(hours)}:${formatTwo(minutes)}:${formatTwo(seconds)}`
    : '--:--:--';

  const dateLabel = now
    ? new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now)
    : 'Memuat tanggal...';

  // Analog clock angles (decorative)
  const secondDeg = seconds * 6;
  const minuteDeg = minutes * 6 + seconds * 0.1;
  const hourDeg = (hours % 12) * 30 + minutes * 0.5;

  return (
    <section className="bento-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent)]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{greeting}</span>
          <span className="font-mono-tech text-[11px] opacity-80">
            · {user.canonicalRole}
            {user.divisionCode ? ` / ${user.divisionCode}` : ''}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {greeting}, {user.fullName}
        </h1>

        <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[var(--accent)]" />
            <span className="capitalize">{dateLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono-tech font-semibold text-[var(--ink)]">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <span>{digitalTime} WIB</span>
          </span>
        </div>
      </div>

      {/* Decorative Analog Clock + Digital Readout */}
      <div className="flex items-center gap-4 self-start md:self-center rounded-[16px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
        <svg
          width="84"
          height="84"
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="shrink-0"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth="2.5"
          />
          {Array.from({ length: 12 }).map((_, idx) => {
            const angle = (idx * 30 * Math.PI) / 180;
            const x1 = 50 + Math.sin(angle) * 37;
            const y1 = 50 - Math.cos(angle) * 37;
            const x2 = 50 + Math.sin(angle) * 42;
            const y2 = 50 - Math.cos(angle) * 42;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--ink-muted)"
                strokeWidth={idx % 3 === 0 ? '2.2' : '1.2'}
                strokeLinecap="round"
              />
            );
          })}
          {/* Hour hand */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="26"
            stroke="var(--ink)"
            strokeWidth="3.5"
            strokeLinecap="round"
            transform={`rotate(${hourDeg} 50 50)`}
          />
          {/* Minute hand */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="17"
            stroke="var(--ink)"
            strokeWidth="2.4"
            strokeLinecap="round"
            transform={`rotate(${minuteDeg} 50 50)`}
          />
          {/* Second hand */}
          <line
            x1="50"
            y1="56"
            x2="50"
            y2="14"
            stroke="#4338CA"
            strokeWidth="1.5"
            strokeLinecap="round"
            transform={`rotate(${secondDeg} 50 50)`}
          />
          <circle cx="50" cy="50" r="3.2" fill="#4338CA" />
        </svg>

        <div className="space-y-0.5">
          <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Waktu Server Lokal
          </div>
          <div className="font-mono-tech text-2xl font-bold tracking-tight tabular-nums">
            {digitalTime}
          </div>
          <div className="text-xs text-[var(--ink-muted)] capitalize">
            {dateLabel}
          </div>
        </div>
      </div>
    </section>
  );
}
