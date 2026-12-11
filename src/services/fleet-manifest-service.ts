import type { CanonicalRole, DivisionCode } from '@prisma/client';
import { getFleetBaseUrls, getStaffordRolloutPhase } from '@/lib/env';
import { mapCanonicalToNativeRole } from '@/lib/canonical-rbac';

export interface FleetHealthEntry {
  id: 'RAHMA' | 'PRESTON' | 'DERBY';
  name: string;
  tagline: string;
  accentHex: string;
  baseUrl: string;
  health: {
    status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE';
    ok: boolean;
    latencyMs: number;
  };
  userNativeRole?: string;
}

const MANIFEST_CACHE_TTL_MS = 10_000;
let cachedApps: FleetHealthEntry[] | null = null;
let cachedAtMs = 0;

async function probeApp(
  id: 'RAHMA' | 'PRESTON' | 'DERBY',
  name: string,
  tagline: string,
  accentHex: string,
  baseUrl: string
): Promise<FleetHealthEntry> {
  const start = Date.now();
  try {
    const res = await fetch(`${baseUrl}/api/health`, {
      signal: AbortSignal.timeout(1500),
    });
    const latencyMs = Date.now() - start;
    return {
      id,
      name,
      tagline,
      accentHex,
      baseUrl,
      health: {
        status: res.ok ? 'HEALTHY' : 'DEGRADED',
        ok: res.ok,
        latencyMs,
      },
    };
  } catch {
    return {
      id,
      name,
      tagline,
      accentHex,
      baseUrl,
      health: {
        status: 'OFFLINE',
        ok: false,
        latencyMs: Date.now() - start,
      },
    };
  }
}

export class FleetManifestService {
  static async getManifest(user?: {
    canonicalRole: CanonicalRole;
    divisionCode: DivisionCode | null;
  } | null) {
    const urls = getFleetBaseUrls();
    const now = Date.now();

    if (!cachedApps || now - cachedAtMs > MANIFEST_CACHE_TTL_MS) {
      cachedApps = await Promise.all([
        probeApp('RAHMA', 'Rahma', 'KPI Governance & Mitigasi PICA', '#0084D1', urls.RAHMA),
        probeApp('PRESTON', 'Preston', 'Rekrutmen, Kontrak & Kanban', '#0A7B83', urls.PRESTON),
        probeApp('DERBY', 'Derby', 'Knowledge & Handover Vault', '#D9810D', urls.DERBY),
      ]);
      cachedAtMs = now;
    }

    const apps = cachedApps.map((app) => ({
      ...app,
      ...(user
        ? {
            userNativeRole: mapCanonicalToNativeRole(
              user.canonicalRole,
              app.id,
              user.divisionCode
            ),
          }
        : {}),
    }));

    return {
      idp: {
        app: 'STAFFORD',
        name: 'Stafford',
        accentHex: '#4338CA',
        baseUrl: urls.STAFFORD,
        rolloutPhase: getStaffordRolloutPhase(),
      },
      cachedAt: new Date(cachedAtMs).toISOString(),
      apps,
    };
  }
}
