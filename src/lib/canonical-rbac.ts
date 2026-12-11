import type { CanonicalRole, DivisionCode, FleetApp } from '@prisma/client';

export const CANONICAL_ROLES: readonly CanonicalRole[] = [
  'SYSTEM_ADMIN',
  'EXECUTIVE_BOD',
  'HC_OFFICER',
  'DIVISION_MENTOR',
  'DIV_STAFF',
  'INTERN',
] as const;

export const DIVISION_CODES: readonly DivisionCode[] = [
  'DS',
  'FAT',
  'HCGA',
  'MKT',
  'MS',
  'PS',
  'SCS',
] as const;

export const LEGACY_DIVISION_CODES: readonly DivisionCode[] = [
  'OPS',
  'COM',
  'FIN',
  'ITDT',
] as const;

export interface FleetRoleMapping {
  RAHMA: string;
  PRESTON: string;
  DERBY: string;
  STAFFORD: CanonicalRole;
}

const ROLE_MATRIX: Record<CanonicalRole, Omit<FleetRoleMapping, 'STAFFORD'>> = {
  SYSTEM_ADMIN: {
    RAHMA: 'SUPER_ADMIN',
    PRESTON: 'ADMIN',
    DERBY: 'SUPER_ADMIN',
  },
  EXECUTIVE_BOD: {
    RAHMA: 'EXECUTIVE',
    PRESTON: 'BOD',
    DERBY: 'BOD',
  },
  HC_OFFICER: {
    RAHMA: 'DIV_LEADER',
    PRESTON: 'HR_MANAGER',
    DERBY: 'HC_ADMIN',
  },
  DIVISION_MENTOR: {
    RAHMA: 'MENTOR',
    PRESTON: 'MENTOR',
    DERBY: 'MENTOR',
  },
  DIV_STAFF: {
    RAHMA: 'DIV_STAFF',
    PRESTON: 'EMPLOYEE',
    DERBY: 'DIV_STAFF',
  },
  INTERN: {
    RAHMA: 'INTERN_READONLY',
    PRESTON: 'INTERN',
    DERBY: 'INTERN',
  },
};

export function mapCanonicalToNativeRole(
  canonicalRole: CanonicalRole,
  targetApp: FleetApp,
  divisionCode?: DivisionCode | null
): string {
  if (targetApp === 'STAFFORD') return canonicalRole;
  const base = ROLE_MATRIX[canonicalRole][targetApp];
  if (
    targetApp === 'RAHMA' &&
    canonicalRole === 'HC_OFFICER' &&
    divisionCode
  ) {
    return `DIV_LEADER (${divisionCode})`;
  }
  return base;
}

export function getAllNativeRoles(
  canonicalRole: CanonicalRole,
  divisionCode?: DivisionCode | null
): FleetRoleMapping {
  return {
    STAFFORD: canonicalRole,
    RAHMA: mapCanonicalToNativeRole(canonicalRole, 'RAHMA', divisionCode),
    PRESTON: mapCanonicalToNativeRole(canonicalRole, 'PRESTON', divisionCode),
    DERBY: mapCanonicalToNativeRole(canonicalRole, 'DERBY', divisionCode),
  };
}

export function normalizeDivisionCode(
  input?: string | null
): DivisionCode | null {
  if (!input) return null;
  const upper = String(input).trim().toUpperCase();
  if ((DIVISION_CODES as readonly string[]).includes(upper)) {
    return upper as DivisionCode;
  }
  if ((LEGACY_DIVISION_CODES as readonly string[]).includes(upper)) {
    return upper as DivisionCode;
  }
  return null;
}

export function canAssignRole(
  actorRole: CanonicalRole,
  targetRole: CanonicalRole
): boolean {
  if (actorRole === 'SYSTEM_ADMIN') return true;
  if (actorRole === 'HC_OFFICER') {
    return targetRole !== 'SYSTEM_ADMIN' && targetRole !== 'EXECUTIVE_BOD';
  }
  return false;
}
