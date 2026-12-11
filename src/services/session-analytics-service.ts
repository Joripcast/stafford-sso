import { queryParameterized } from '@/lib/pg';

export interface ActiveSessionRow {
  id: string;
  jti: string;
  device_label: string;
  ip_address: string;
  issued_apps: string[];
  expires_at: string;
  created_at: string;
}

export interface AuditEventRow {
  id: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
  ip_address: string | null;
  created_at: string;
  actor_email: string | null;
}

export class SessionAnalyticsService {
  static async listActiveSessions(userId: string): Promise<ActiveSessionRow[]> {
    const res = await queryParameterized<ActiveSessionRow>(
      `SELECT id, jti, device_label, ip_address, issued_apps, expires_at::text, created_at::text
       FROM active_sessions
       WHERE user_id = $1::uuid AND revoked_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [userId]
    );
    return res.rows;
  }

  static async listRecentAuditEvents(limit = 50): Promise<AuditEventRow[]> {
    const bounded = Math.min(Math.max(1, limit), 200);
    const res = await queryParameterized<AuditEventRow>(
      `SELECT a.id, a.event_type, a.entity_type, a.entity_id, a.ip_address, a.created_at::text,
              u.email AS actor_email
       FROM audit_events a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT $1`,
      [bounded]
    );
    return res.rows;
  }
}
