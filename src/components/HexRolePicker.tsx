'use client';

import { useState } from 'react';
import { getContrastRatio, getContrastTextColor, normalizeHex } from '@/lib/wcag';

const PRESET_SWATCHES = [
  '#4338CA',
  '#0084D1',
  '#0A7B83',
  '#D9810D',
  '#0D9488',
  '#0F172A',
];

export function HexRolePicker({
  value,
  label = 'Role Badge',
  onChange,
}: {
  value: string;
  label?: string;
  onChange: (hex: string) => void;
}) {
  const [input, setInput] = useState(value);
  const validHex = normalizeHex(input) ?? '#4338CA';
  const textColor = getContrastTextColor(validHex);
  const ratio = getContrastRatio(validHex, textColor);

  function handleSelect(next: string) {
    setInput(next);
    const norm = normalizeHex(next);
    if (norm) onChange(norm);
  }

  return (
    <div className="space-y-2 rounded-[14px] border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="flex items-center justify-between gap-2">
        <span
          className="font-mono-tech rounded-full px-3 py-1 text-xs font-bold"
          style={{ backgroundColor: validHex, color: textColor }}
        >
          {label}
        </span>
        <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
          WCAG {ratio}:1
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          value={validHex}
          onChange={(e) => handleSelect(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded border border-[var(--border)] bg-transparent p-0"
          aria-label="Pilih warna HEX"
        />
        <input
          type="text"
          value={input}
          onChange={(e) => handleSelect(e.target.value)}
          maxLength={7}
          className="font-mono-tech w-24 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs"
        />
        <div className="flex items-center gap-1.5">
          {PRESET_SWATCHES.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => handleSelect(swatch)}
              style={{ backgroundColor: swatch }}
              title={swatch}
              className="h-5 w-5 rounded-full border border-white/50 shadow cursor-pointer"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
