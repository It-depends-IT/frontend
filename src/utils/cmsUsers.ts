import { UserStatus } from '../services/authService';
import {
  CmsUserCaseProgressDto,
  CmsUserDepartmentDto,
  CmsUserDto,
} from '../services/cmsUsersService';
import { CaseProgressStatus } from '../services/coursesService';
import { formatCaseCategory } from './cmsCases';

export type AccountStatusTab = 'active' | 'inactive';
export type AccountStatusTone = 'active' | 'onboarding' | 'inactive';

// Parse optional ?status= query param into the 2 Figma account filter pills, defaulting to active (spec 24)
export function parseAccountStatusTabParam(value: string | null): AccountStatusTab {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'inactief' || normalized === 'inactive') {
    return 'inactive';
  }
  return 'active';
}

// Spec 24: keep ACTIVE, ONBOARDING, and ONBOARDING_EXTENDED visible under the Actief pill so onboarding nurses are never hidden
export function isAccountInActiveTab(status: UserStatus): boolean {
  return status !== 'INACTIVE';
}

// Return the user's trimmed full name, falling back to their email address when both name fields are blank (spec 24, 25)
export function getUserDisplayName(
  user: Pick<CmsUserDto, 'name_first' | 'name_last' | 'email'>,
): string {
  const fullName = [user.name_first?.trim(), user.name_last?.trim()].filter(Boolean).join(' ');
  return fullName.length > 0 ? fullName : user.email;
}

// Map backend UserStatus enum values to literal Dutch labels (spec 24, 25)
export function getUserStatusLabel(status: UserStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'Actief';
    case 'ONBOARDING':
      return 'Inwerken';
    case 'ONBOARDING_EXTENDED':
      return 'Verlengd';
    case 'INACTIVE':
      return 'Inactief';
  }
}

// Map backend UserStatus enum values to visual status icon/text tones (spec 24)
export function getUserStatusTone(status: UserStatus): AccountStatusTone {
  if (status === 'INACTIVE') {
    return 'inactive';
  }
  if (status === 'ACTIVE') {
    return 'active';
  }
  return 'onboarding';
}

// Build a user_uuid -> deduplicated department names map once so card rendering stays O(1) per row (spec 24)
export function groupDepartmentNamesByUser(
  memberships: CmsUserDepartmentDto[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();

  for (const membership of memberships) {
    const departmentName = membership.department?.name?.trim();
    if (!departmentName) {
      continue;
    }

    const existing = map.get(membership.user_uuid);
    if (!existing) {
      map.set(membership.user_uuid, [departmentName]);
      continue;
    }

    if (!existing.includes(departmentName)) {
      existing.push(departmentName);
    }
  }

  return map;
}

// Show organization metadata on account cards only when loaded accounts span multiple companies (spec 24)
export function hasMultipleCompanies(users: Pick<CmsUserDto, 'company_uuid'>[]): boolean {
  const uniqueIds = new Set<string>();
  for (const user of users) {
    const id = user.company_uuid.trim();
    if (id.length > 0) {
      uniqueIds.add(id);
    }
  }
  return uniqueIds.size > 1;
}

// Match a single account against a normalized lowercase query across name, email, department, and optional company
export function matchesCmsUserQuery(
  account: CmsUserDto,
  normalizedQuery: string,
  departmentNamesByUser: Map<string, string[]>,
  includeCompanyName: boolean,
): boolean {
  if (normalizedQuery.length === 0) {
    return true;
  }

  if (getUserDisplayName(account).toLowerCase().includes(normalizedQuery)) {
    return true;
  }
  if (account.email.toLowerCase().includes(normalizedQuery)) {
    return true;
  }

  const departments = departmentNamesByUser.get(account.uuid) ?? [];
  if (departments.some((name) => name.toLowerCase().includes(normalizedQuery))) {
    return true;
  }

  if (includeCompanyName) {
    const companyName = account.company?.name?.trim().toLowerCase() ?? '';
    if (companyName.includes(normalizedQuery)) {
      return true;
    }
  }

  return false;
}

// Filter accounts client-side by Actief/Inactief pill and search query (spec 24)
export function filterCmsUsers(
  users: CmsUserDto[],
  statusTab: AccountStatusTab,
  query: string,
  departmentNamesByUser: Map<string, string[]>,
  includeCompanyName: boolean,
): CmsUserDto[] {
  const normalizedQuery = query.trim().toLowerCase();

  return users.filter((account) => {
    const inActiveTab = isAccountInActiveTab(account.status);
    if (statusTab === 'active' && !inActiveTab) {
      return false;
    }
    if (statusTab === 'inactive' && inActiveTab) {
      return false;
    }
    return matchesCmsUserQuery(account, normalizedQuery, departmentNamesByUser, includeCompanyName);
  });
}

// Filter accounts client-side by search query without status-tab filtering (spec 27)
export function searchCmsUsers(
  users: CmsUserDto[],
  query: string,
  departmentNamesByUser: Map<string, string[]>,
): CmsUserDto[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length === 0) {
    return users;
  }
  return users.filter((account) =>
    matchesCmsUserQuery(account, normalizedQuery, departmentNamesByUser, false),
  );
}

export type UserProgressFilter = 'all' | 'not_started' | 'in_progress' | 'completed';
export type CaseProgressTone = 'not_started' | 'in_progress' | 'completed';

export type UserProgressFilterOption = {
  key: UserProgressFilter;
  label: string;
  queryValue: string | null;
};

export const USER_PROGRESS_FILTER_OPTIONS: readonly UserProgressFilterOption[] = [
  { key: 'all', label: 'Alle Casussen', queryValue: null },
  { key: 'not_started', label: 'Nog niet gestart', queryValue: 'niet-gestart' },
  { key: 'in_progress', label: 'Gestart', queryValue: 'gestart' },
  { key: 'completed', label: 'Afgerond', queryValue: 'afgerond' },
] as const;

// Privacy-safe summary item: intentionally omits current_question and current_question_uuid (spec 25)
export type UserCaseProgressSummaryItem = {
  caseUuid: string;
  caseTitle: string;
  categoryLabel: string | null;
  status: CaseProgressStatus;
  startedAt: string | null;
  completedAt: string | null;
  deadline: string | null;
};

// Parse optional ?progress= query param into one of the 4 Figma filter buttons (spec 25)
export function parseProgressFilterParam(value: string | null): UserProgressFilter {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'niet-gestart' || normalized === 'not_started') {
    return 'not_started';
  }
  if (normalized === 'gestart' || normalized === 'in_progress') {
    return 'in_progress';
  }
  if (normalized === 'afgerond' || normalized === 'completed') {
    return 'completed';
  }
  return 'all';
}

// Group DOING, EXTENDED, and FAILED under the Gestart filter so no started case is hidden (spec 25)
export function isInProgressCaseStatus(status: CaseProgressStatus): boolean {
  return status === 'DOING' || status === 'EXTENDED' || status === 'FAILED';
}

// Map backend CaseProgressStatus enum values to literal Dutch labels (spec 25)
export function getCaseProgressLabel(status: CaseProgressStatus): string {
  switch (status) {
    case 'NOT_STARTED':
      return 'Nog niet gestart';
    case 'DOING':
      return 'Gestart';
    case 'EXTENDED':
      return 'Verlengd';
    case 'FAILED':
      return 'Opnieuw proberen';
    case 'COMPLETED':
      return 'Afgerond';
  }
}

// Map backend CaseProgressStatus values to Figma color-coded tones (grey, amber, green)
export function getCaseProgressTone(status: CaseProgressStatus): CaseProgressTone {
  if (status === 'COMPLETED') {
    return 'completed';
  }
  if (status === 'NOT_STARTED') {
    return 'not_started';
  }
  return 'in_progress';
}

// Map API UserCaseProgress DTO into a privacy-safe view model stripping question/answer fields (spec 25)
export function mapUserCaseProgressToSummary(
  entry: CmsUserCaseProgressDto,
): UserCaseProgressSummaryItem {
  const trimmedName = entry.case?.name?.trim() ?? '';
  return {
    caseUuid: entry.case_uuid,
    caseTitle: trimmedName.length > 0 ? trimmedName : 'Naamloze casus',
    categoryLabel: formatCaseCategory(entry.case?.category),
    status: entry.status,
    startedAt: entry.started_at,
    completedAt: entry.completed_at,
    deadline: entry.deadline,
  };
}

// Filter privacy-safe progress summary items by the active Figma progress filter button (spec 25)
export function filterCaseProgress(
  items: UserCaseProgressSummaryItem[],
  filter: UserProgressFilter,
): UserCaseProgressSummaryItem[] {
  if (filter === 'all') {
    return items;
  }
  if (filter === 'not_started') {
    return items.filter((item) => item.status === 'NOT_STARTED');
  }
  if (filter === 'completed') {
    return items.filter((item) => item.status === 'COMPLETED');
  }
  return items.filter((item) => isInProgressCaseStatus(item.status));
}

export type UserStatusCounts = {
  total: number;
  active: number;
  onboarding: number;
  extended: number;
  inactive: number;
};

// Compute account status counts for the Company View Accounts tab summary strip (spec 27)
export function countUsersByStatus(users: Pick<CmsUserDto, 'status'>[]): UserStatusCounts {
  const counts: UserStatusCounts = {
    total: users.length,
    active: 0,
    onboarding: 0,
    extended: 0,
    inactive: 0,
  };

  for (const user of users) {
    if (user.status === 'ACTIVE') {
      counts.active += 1;
    } else if (user.status === 'ONBOARDING') {
      counts.onboarding += 1;
    } else if (user.status === 'ONBOARDING_EXTENDED') {
      counts.extended += 1;
    } else {
      counts.inactive += 1;
    }
  }

  return counts;
}
