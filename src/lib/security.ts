import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { NextRequest } from 'next/server';

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (rateBuckets.get(key) ?? []).filter((t) => t > cutoff);

  if (hits.length >= maxRequests) {
    const oldest = hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, hits);
    return { allowed: false, retryAfterSec };
  }

  hits.push(now);
  rateBuckets.set(key, hits);
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export function verifyCsrfOrigin(req: Request | NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const host = req.headers.get('host');
  const origin = req.headers.get('origin');
  if (!origin || !host) {
    return Boolean(
      req.headers.get('x-gsi-signature') || req.headers.get('authorization')
    );
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function computePwdSig(passwordHash: string): string {
  return crypto
    .createHash('sha256')
    .update(String(passwordHash || ''))
    .digest('hex')
    .slice(0, 16);
}

export async function hashPassword(password: string): Promise<{
  passwordHash: string;
  pwdSig: string;
}> {
  const passwordHash = await bcrypt.hash(password, 10);
  return { passwordHash, pwdSig: computePwdSig(passwordHash) };
}

export function hashScryptPassword(password: string): {
  passwordHash: string;
  pwdSig: string;
} {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const passwordHash = `scrypt:${salt}:${derived}`;
  return { passwordHash, pwdSig: computePwdSig(passwordHash) };
}

export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (/^\$2[aby]\$\d{2}\$/.test(storedHash)) {
    return bcrypt.compare(password, storedHash);
  }
  const normalized = storedHash.startsWith('scrypt:')
    ? storedHash.slice(7)
    : storedHash;
  const [salt, expectedHex] = normalized.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
