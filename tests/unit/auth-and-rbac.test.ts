import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  hashScryptPassword,
  verifyPassword,
} from '@/lib/security';
import {
  canAssignRole,
  getAllNativeRoles,
  mapCanonicalToNativeRole,
} from '@/lib/canonical-rbac';
import { getContrastRatio, getContrastTextColor } from '@/lib/wcag';
import { signSsoToken, verifySsoToken } from '@/lib/bridge';

describe('STAFFORD Tier-1 Unit: Dual-Hash, Canonical RBAC, WCAG HEX & SSO HMAC', () => {
  it('verifies both bcrypt ($2b$) and scrypt password hashes transparently', async () => {
    const bcryptPair = await hashPassword('Stafford@2026!');
    const scryptPair = hashScryptPassword('Stafford@2026!');

    expect(bcryptPair.passwordHash.startsWith('$2')).toBe(true);
    expect(scryptPair.passwordHash.startsWith('scrypt:')).toBe(true);

    expect(await verifyPassword('Stafford@2026!', bcryptPair.passwordHash)).toBe(true);
    expect(await verifyPassword('Stafford@2026!', scryptPair.passwordHash)).toBe(true);
    expect(await verifyPassword('WrongPass!', scryptPair.passwordHash)).toBe(false);
  });

  it('maps all 6 canonical roles accurately across STAFFORD, RAHMA, PRESTON, DERBY', () => {
    expect(getAllNativeRoles('SYSTEM_ADMIN')).toEqual({
      STAFFORD: 'SYSTEM_ADMIN',
      RAHMA: 'CPMD_ADMIN',
      PRESTON: 'ADMIN',
      DERBY: 'SUPER_ADMIN',
    });
    expect(mapCanonicalToNativeRole('EXECUTIVE_BOD', 'PRESTON')).toBe('HR_MANAGER');
    expect(mapCanonicalToNativeRole('HC_OFFICER', 'RAHMA', 'HCGA')).toBe('DIV_LEADER (HCGA)');
    expect(mapCanonicalToNativeRole('DIV_STAFF', 'DERBY', 'OPS')).toBe('DIV_STAFF');
    expect(mapCanonicalToNativeRole('INTERN', 'RAHMA')).toBe('INTERN_READONLY');

    expect(canAssignRole('SYSTEM_ADMIN', 'SYSTEM_ADMIN')).toBe(true);
    expect(canAssignRole('HC_OFFICER', 'SYSTEM_ADMIN')).toBe(false);
    expect(canAssignRole('DIV_STAFF', 'INTERN')).toBe(false);
  });

  it('computes WCAG contrast ratios accurately for Royal Indigo & Role Badges', () => {
    expect(getContrastTextColor('#4338CA')).toBe('#FFFFFF');
    expect(getContrastTextColor('#FEF08A')).toBe('#0F172A');
    expect(getContrastRatio('#4338CA', '#FFFFFF')).toBeGreaterThanOrEqual(7);
  });

  it('signs and verifies 60s HMAC-SHA256 SSO tokens and rejects expired tokens', () => {
    const secret = 'stafford-test-bridge-secret-32chars-min';
    const { token, claims } = signSsoToken(
      {
        user_id: 'u-1',
        email: 'admin@gsi.co.id',
        full_name: 'IT Admin',
        avatar_url: null,
        canonical_role: 'SYSTEM_ADMIN',
        division_code: 'ITDT',
        target_app: 'PRESTON',
      },
      60,
      secret
    );

    const ok = verifySsoToken(token, claims.iat + 30, secret);
    expect(ok.ok).toBe(true);

    const expired = verifySsoToken(token, claims.iat + 65, secret);
    expect(expired.ok).toBe(false);
  });
});
