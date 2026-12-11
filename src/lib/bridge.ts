import crypto from 'node:crypto';
import type { CanonicalRole, DivisionCode, FleetApp } from '@prisma/client';
import { getBridgeSecret } from './env';
import { timingSafeCompare } from './security';

export const SSO_TTL_SECONDS = 60;
const MAX_BRIDGE_SKEW_SECONDS = 300;

export interface SsoTokenClaims {
  jti: string;
  user_id: string;
  email: string;
  full_name: string;
  nrp: string | null;
  avatar_url: string | null;
  canonical_role: CanonicalRole;
  division_code: DivisionCode | null;
  target_app: FleetApp;
  iat: number;
  exp: number;
}

export function signSsoToken(
  input: Omit<SsoTokenClaims, 'jti' | 'iat' | 'exp' | 'nrp'> & {
    jti?: string;
    nrp?: string | null;
  },
  ttlSeconds = SSO_TTL_SECONDS,
  secret = getBridgeSecret()
): { token: string; claims: SsoTokenClaims } {
  const iat = Math.floor(Date.now() / 1000);
  const claims: SsoTokenClaims = {
    jti: input.jti ?? crypto.randomUUID(),
    user_id: input.user_id,
    email: input.email.toLowerCase(),
    full_name: input.full_name,
    nrp: input.nrp ?? null,
    avatar_url: input.avatar_url ?? null,
    canonical_role: input.canonical_role,
    division_code: input.division_code ?? null,
    target_app: input.target_app,
    iat,
    exp: iat + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64, 'utf8')
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, claims };
}

export function verifySsoToken(
  token: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  secret = getBridgeSecret()
): { ok: true; claims: SsoTokenClaims } | { ok: false; reason: string } {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, reason: 'Format token SSO tidak valid.' };
  }
  const [payloadB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payloadB64, 'utf8')
    .digest('base64url');

  if (!timingSafeCompare(sig, expectedSig)) {
    return { ok: false, reason: 'Tanda tangan HMAC-SHA256 token SSO tidak valid.' };
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Partial<SsoTokenClaims>;
    if (!parsed.jti || !parsed.email || !parsed.target_app || typeof parsed.exp !== 'number') {
      return { ok: false, reason: 'Klaim token SSO tidak lengkap.' };
    }
    if (nowSeconds > parsed.exp) {
      return { ok: false, reason: 'Token SSO sudah kedaluwarsa (> 60 detik).' };
    }
    return { ok: true, claims: parsed as SsoTokenClaims };
  } catch {
    return { ok: false, reason: 'Payload token SSO rusak.' };
  }
}

export function computeBridgeSignature(
  timestamp: string,
  eventId: string,
  rawBody: string,
  secret = getBridgeSecret()
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${eventId}.${rawBody}`, 'utf8')
    .digest('hex');
}

export function verifyBridgeRequestHeaders(
  headers: Headers,
  rawBody: string,
  secret = getBridgeSecret()
): { ok: true; source: string; eventId: string } | { ok: false; reason: string } {
  const source = (headers.get('x-gsi-source') ?? '').trim().toUpperCase();
  const timestamp = (headers.get('x-gsi-timestamp') ?? '').trim();
  const eventId = (headers.get('x-gsi-event-id') ?? '').trim();
  const sig = (headers.get('x-gsi-signature') ?? '').trim().toLowerCase();

  if (!source || !timestamp || !eventId || !sig) {
    return { ok: false, reason: 'Header X-GSI-* tidak lengkap.' };
  }
  const tsNum = Number(timestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > MAX_BRIDGE_SKEW_SECONDS) {
    return { ok: false, reason: 'Timestamp bridge kedaluwarsa (> 5 menit).' };
  }
  const expected = computeBridgeSignature(timestamp, eventId, rawBody, secret).toLowerCase();
  if (!timingSafeCompare(sig, expected)) {
    return { ok: false, reason: 'Tanda tangan bridge tidak valid.' };
  }
  return { ok: true, source, eventId };
}
