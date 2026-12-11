import { NextResponse } from 'next/server';

export function getStaffordRolloutPhase(): number {
  const raw = process.env.STAFFORD_ROLLOUT_PHASE ?? '1';
  const parsed = Number.parseInt(String(raw), 10);
  if (!Number.isFinite(parsed)) return 1;
  return Math.min(3, Math.max(1, parsed));
}

export function isPhaseEnabled(requiredPhase: 1 | 2 | 3): boolean {
  return getStaffordRolloutPhase() >= requiredPhase;
}

export function phaseLockedResponse(requiredPhase: 2 | 3) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'FEATURE_PHASE_LOCKED',
        message: `Fitur ini membutuhkan STAFFORD_ROLLOUT_PHASE >= ${requiredPhase}.`,
        requiredPhase,
      },
    },
    { status: 403 }
  );
}

export function getSessionSecret(): Uint8Array {
  const raw = process.env.STAFFORD_SESSION_SECRET ?? '';
  if (process.env.NODE_ENV === 'production' && raw.length < 64) {
    throw new Error(
      'STAFFORD_SESSION_SECRET wajib diset minimal 64 karakter pada lingkungan produksi.'
    );
  }
  const secret =
    raw.length >= 32
      ? raw
      : 'stafford-gsi-dev-session-secret-64-chars-minimum-for-local-dev-2026';
  return new TextEncoder().encode(secret);
}

export function getBridgeSecret(): string {
  const raw = process.env.GSI_BRIDGE_SECRET ?? '';
  if (process.env.NODE_ENV === 'production' && raw.length < 32) {
    throw new Error(
      'GSI_BRIDGE_SECRET wajib diset minimal 32 karakter pada lingkungan produksi.'
    );
  }
  return raw || 'gsi-fleet-bridge-dev-secret-change-in-production-32chars';
}

export function getFleetBaseUrls() {
  return {
    STAFFORD: (process.env.STAFFORD_BASE_URL || 'http://localhost:3002').replace(/\/+$/, ''),
    RAHMA: (process.env.RAHMA_BASE_URL || 'http://localhost:3456').replace(/\/+$/, ''),
    PRESTON: (process.env.PRESTON_BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    DERBY: (process.env.DERBY_BASE_URL || 'http://localhost:3001').replace(/\/+$/, ''),
  };
}
