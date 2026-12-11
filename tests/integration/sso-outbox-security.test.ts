import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { getBridgeSecret } from '@/lib/env';
import { computeBridgeSignature } from '@/lib/bridge';
import { issueSessionToken, SESSION_COOKIE_NAME } from '@/lib/guard';
import { GET as ssoAuthorize } from '@/app/api/sso/authorize/route';
import { POST as ssoExchange } from '@/app/api/sso/exchange/route';
import { POST as directoryPost } from '@/app/api/v1/directory/users/route';

const runDbTests = Boolean(process.env.DATABASE_URL);

describe.skipIf(!runDbTests)(
  'STAFFORD Tier-2 PostgreSQL Integration: SSO Anti-Replay, RBAC 403 & Outbox',
  () => {
    let adminCookie = '';
    let staffCookie = '';
    const createdEmail = `stafford.int.${Date.now()}@gsi.co.id`;

    beforeAll(async () => {
      process.env.STAFFORD_ROLLOUT_PHASE = '3';
      const admin = await prisma.user.findUniqueOrThrow({
        where: { email: 'admin@gsi.co.id' },
      });
      const staff = await prisma.user.findUniqueOrThrow({
        where: { email: 'employee.ops@gsi.co.id' },
      });

      const adminSess = await issueSessionToken(admin);
      const staffSess = await issueSessionToken(staff);
      await prisma.activeSession.createMany({
        data: [
          { jti: adminSess.jti, userId: admin.id, expiresAt: adminSess.expiresAt },
          { jti: staffSess.jti, userId: staff.id, expiresAt: staffSess.expiresAt },
        ],
      });
      adminCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(adminSess.token)}`;
      staffCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(staffSess.token)}`;
    });

    afterAll(async () => {
      const u = await prisma.user.findUnique({ where: { email: createdEmail } });
      if (u) {
        await prisma.outboxEvent.deleteMany({ where: { entityId: u.id } });
        await prisma.user.delete({ where: { id: u.id } });
      }
      await prisma.$disconnect();
    });

    it('enforces RBAC 403 on directory creation for DIV_STAFF and creates OutboxEvent for SYSTEM_ADMIN', async () => {
      const denied = await directoryPost(
        new NextRequest('http://localhost:3002/api/v1/directory/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Host: 'localhost:3002',
            Origin: 'http://localhost:3002',
            Cookie: staffCookie,
          },
          body: JSON.stringify({
            email: createdEmail,
            fullName: 'Test User',
            password: 'Password123!',
            canonicalRole: 'SYSTEM_ADMIN',
          }),
        })
      );
      expect(denied.status).toBe(403);

      const allowed = await directoryPost(
        new NextRequest('http://localhost:3002/api/v1/directory/users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Host: 'localhost:3002',
            Origin: 'http://localhost:3002',
            Cookie: adminCookie,
          },
          body: JSON.stringify({
            email: createdEmail,
            fullName: 'Stafford Integration User',
            password: 'Password123!',
            canonicalRole: 'DIVISION_MENTOR',
            divisionCode: 'ITDT',
          }),
        })
      );
      expect(allowed.status).toBe(201);
      const createdJson = (await allowed.json()) as { data: { id: string } };
      const outboxCount = await prisma.outboxEvent.count({
        where: { entityId: createdJson.data.id },
      });
      expect(outboxCount).toBe(3);
    });

    it('issues 60s SSO token via authorize and blocks replay on exchange', async () => {
      const authRes = await ssoAuthorize(
        new NextRequest('http://localhost:3002/api/sso/authorize?targetApp=PRESTON', {
          headers: { Cookie: adminCookie },
        })
      );
      expect(authRes.status).toBe(200);
      const authJson = (await authRes.json()) as {
        data: { token: string; expiresInSeconds: number };
      };
      expect(authJson.data.expiresInSeconds).toBe(60);

      const body = JSON.stringify({
        token: authJson.data.token,
        targetApp: 'PRESTON',
      });
      const ts1 = String(Math.floor(Date.now() / 1000));
      const evt1 = crypto.randomUUID();
      const sig1 = computeBridgeSignature(ts1, evt1, body, getBridgeSecret());

      const ex1 = await ssoExchange(
        new NextRequest('http://localhost:3002/api/sso/exchange', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GSI-Source': 'PRESTON',
            'X-GSI-Timestamp': ts1,
            'X-GSI-Event-Id': evt1,
            'X-GSI-Signature': sig1,
          },
          body,
        })
      );
      expect(ex1.status).toBe(200);

      // Replay attempt with same SSO token must fail 401
      const evt2 = crypto.randomUUID();
      const sig2 = computeBridgeSignature(ts1, evt2, body, getBridgeSecret());
      const exReplay = await ssoExchange(
        new NextRequest('http://localhost:3002/api/sso/exchange', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-GSI-Source': 'PRESTON',
            'X-GSI-Timestamp': ts1,
            'X-GSI-Event-Id': evt2,
            'X-GSI-Signature': sig2,
          },
          body,
        })
      );
      expect(exReplay.status).toBe(401);
    });
  }
);
