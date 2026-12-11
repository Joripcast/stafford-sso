import { NextResponse, type NextRequest } from 'next/server';
import { isPhaseEnabled, phaseLockedResponse } from '@/lib/env';
import { requireAuth } from '@/lib/guard';
import { SessionAnalyticsService } from '@/services/session-analytics-service';

export async function GET(req: NextRequest) {
  if (!isPhaseEnabled(3)) return phaseLockedResponse(3);

  const auth = await requireAuth(req);
  if ('response' in auth) return auth.response;

  const [sessions, auditEvents] = await Promise.all([
    SessionAnalyticsService.listActiveSessions(auth.user.id),
    auth.user.canonicalRole === 'SYSTEM_ADMIN'
      ? SessionAnalyticsService.listRecentAuditEvents(50)
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    success: true,
    data: {
      currentJti: auth.user.jti,
      sessions,
      auditEvents,
    },
  });
}
