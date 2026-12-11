import { describe, expect, it } from 'vitest';
import { signSsoToken, verifySsoToken } from '@/lib/bridge';

describe('STAFFORD Tier-3 Stress Benchmark: 10,000 SSO Token Validations', () => {
  it('validates 10,000 HMAC-SHA256 SSO tokens within latency budget', () => {
    const secret = 'stafford-stress-benchmark-secret-32chars';
    const { token, claims } = signSsoToken(
      {
        user_id: 'stress-user-1',
        email: 'admin@gsi.co.id',
        full_name: 'Stress Benchmark User',
        avatar_url: null,
        canonical_role: 'SYSTEM_ADMIN',
        division_code: 'ITDT',
        target_app: 'DERBY',
      },
      60,
      secret
    );

    const start = performance.now();
    for (let i = 0; i < 10_000; i += 1) {
      const res = verifySsoToken(token, claims.iat + 10, secret);
      if (!res.ok) throw new Error('Unexpected verification failure');
    }
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(2000);
  });
});
