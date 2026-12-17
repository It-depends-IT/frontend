import { useCallback } from 'react';

import {
  AuthUser,
  hasRolesReadAccess,
  hasUserCaseProgressReadAccess,
  hasUserDepartmentsReadAccess,
} from '../services/authService';
import { CmsRoleDto, getCmsUserRoles } from '../services/cmsRolesService';
import {
  CmsUserDto,
  getCmsUserById,
  getCmsUserCaseProgress,
  getCmsUserDepartments,
} from '../services/cmsUsersService';
import {
  groupDepartmentNamesByUser,
  mapUserCaseProgressToSummary,
  UserCaseProgressSummaryItem,
} from '../utils/cmsUsers';
import {
  deriveDetailLoadState,
  formatSectionError,
  useAsyncResource,
} from './useAsyncResource';

type AccountProfileData = {
  account: CmsUserDto;
  departmentNames: string[] | null;
  roles: CmsRoleDto[] | null;
};

const EMPTY_PROGRESS: UserCaseProgressSummaryItem[] = [];

// Load account header details together to prevent header layout shifts, with independent case progress (spec 25)
export function useCmsUserDetail(userId: string | undefined, currentUser: AuthUser | null) {
  const canReadUserDepartments = hasUserDepartmentsReadAccess(currentUser);
  const canReadProgress = hasUserCaseProgressReadAccess(currentUser);
  const canReadRoles = hasRolesReadAccess(currentUser);

  const fetchProfile = useCallback(async (): Promise<AccountProfileData | null> => {
    const id = userId ?? '';
    const [account, memberships] = await Promise.all([
      getCmsUserById(id),
      canReadUserDepartments ? getCmsUserDepartments(id).catch(() => null) : Promise.resolve(null),
    ]);

    const roles = canReadRoles
      ? await getCmsUserRoles(account.company_uuid, account.uuid).catch(() => null)
      : null;

    const departmentNames =
      memberships !== null ? (groupDepartmentNamesByUser(memberships).get(account.uuid) ?? []) : null;

    return { account, departmentNames, roles };
  }, [userId, canReadUserDepartments, canReadRoles]);

  const profileResource = useAsyncResource<AccountProfileData | null>(
    fetchProfile,
    null,
    Boolean(userId),
  );

  const loadedAccountId = profileResource.data?.account.uuid ?? null;

  const fetchProgress = useCallback(async (): Promise<UserCaseProgressSummaryItem[]> => {
    const entries = await getCmsUserCaseProgress(loadedAccountId ?? '');
    return entries.map(mapUserCaseProgressToSummary);
  }, [loadedAccountId]);

  const progressResource = useAsyncResource(
    fetchProgress,
    EMPTY_PROGRESS,
    Boolean(loadedAccountId && canReadProgress),
  );

  const loadState = deriveDetailLoadState(userId, profileResource);
  const progressError = formatSectionError(
    progressResource.error,
    'Je hebt geen rechten om casusvoortgang te bekijken.',
    'De casusvoortgang kan niet worden geladen.',
  );

  return {
    canReadProgress,
    loadState,
    account: profileResource.data?.account ?? null,
    departmentNames: profileResource.data?.departmentNames ?? null,
    roles: profileResource.data?.roles ?? null,
    retryAccount: profileResource.retry,
    progress: {
      items: progressResource.data,
      isLoading: progressResource.isLoading,
      error: progressError,
      retry: progressResource.retry,
    },
  };
}
