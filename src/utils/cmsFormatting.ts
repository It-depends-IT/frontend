import { PermissionResource } from '../services/authService';
import { CmsRoleDto, CmsRoleType } from '../services/cmsRolesService';

const RESOURCE_LABELS: Record<PermissionResource, string> = {
  USERS: 'Accounts',
  DEPARTMENTS: 'Afdelingen',
  USER_DEPARTMENTS: 'Afdelingskoppelingen',
  MODULES: 'Modules',
  THEORIES: 'Theorie',
  CASES: 'Casussen',
  TERMS: 'Begrippenlijst',
  QUESTIONS: 'Vragen',
  OPTIONS: 'Antwoordopties',
  USER_CASE_PROGRESS: 'Casusvoortgang',
  ROLES: 'Rollen',
  ASSETS: 'Bestanden',
  COMPANY_BRANDING: 'Huisstijl',
  COURSE_REMINDERS: 'Herinneringen',
};

// Format an ISO date string as dd-mm-yyyy, or return Datum onbekend when missing or invalid (spec 25, 27)
export function formatDutchDate(value?: string | null): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return 'Datum onbekend';
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return 'Datum onbekend';
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  return `${day}-${month}-${parsed.getFullYear()}`;
}

// Map backend Role.type enum values to literal Dutch badges (spec 25, 27)
export function formatRoleTypeLabel(type: CmsRoleType): string {
  switch (type) {
    case 'GENERAL_ADMIN':
      return 'Algemeen beheerder';
    case 'COMPANY_ADMIN':
      return 'Organisatiebeheerder';
    case 'CUSTOM':
      return 'Aangepaste rol';
  }
}

// Convert a role's built-in type or custom permission list into readable Dutch summary chips (spec 25, 27)
export function formatRolePermissionsSummary(
  role: Pick<CmsRoleDto, 'type' | 'permissions'>,
): string[] {
  if (role.type === 'GENERAL_ADMIN') {
    return ['Volledige toegang tot alle organisaties'];
  }
  if (role.type === 'COMPANY_ADMIN') {
    return ['Volledige toegang tot deze organisatie'];
  }
  if (!Array.isArray(role.permissions) || role.permissions.length === 0) {
    return ['Geen specifieke rechten'];
  }

  return role.permissions.map((permission) => {
    const resourceLabel = RESOURCE_LABELS[permission.resource] ?? permission.resource;
    const accessLabel = permission.access === 'WRITE' ? 'Bewerken' : 'Alleen lezen';
    return `${resourceLabel} (${accessLabel})`;
  });
}
