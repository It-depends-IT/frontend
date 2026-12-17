import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  AuthUser,
  hasCompanyBrandingReadAccess,
  hasCourseRemindersReadAccess,
  hasDepartmentsReadAccess,
  hasRolesReadAccess,
  hasUserDepartmentsReadAccess,
  hasUsersReadAccess,
  isGeneralAdmin,
} from '../services/authService';
import {
  CmsCompanyBrandingDto,
  CmsCompanyDto,
  CmsCourseReminderSettingDto,
  getCmsCompanyBrandings,
  getCmsCompanyById,
  getCmsCourseReminderSettings,
} from '../services/cmsCompaniesService';
import { CmsRoleDto, getCmsCompanyRoles } from '../services/cmsRolesService';
import {
  CmsUserDepartmentDto,
  CmsUserDto,
  getCmsUserDepartments,
  getCmsUsers,
} from '../services/cmsUsersService';
import { CmsDepartmentDto, getDepartments } from '../services/moduleService';
import {
  CompanyDetailTab,
  findCompanyBranding,
  findCompanyReminderSetting,
} from '../utils/cmsCompanies';
import { groupDepartmentNamesByUser } from '../utils/cmsUsers';
import {
  deriveDetailLoadState,
  formatSectionError,
  useAsyncResource,
} from './useAsyncResource';

type AccountsTabData = {
  users: CmsUserDto[];
  memberships: CmsUserDepartmentDto[];
};

const EMPTY_ACCOUNTS_DATA: AccountsTabData = { users: [], memberships: [] };
const EMPTY_DEPARTMENTS: CmsDepartmentDto[] = [];
const EMPTY_ROLES: CmsRoleDto[] = [];

// Derive the ordered list of Company View tabs visible for the current user's permissions (spec 27)
export function getAllowedCompanyTabs(user: AuthUser | null): CompanyDetailTab[] {
  const tabs: CompanyDetailTab[] = [];
  if (hasDepartmentsReadAccess(user)) {
    tabs.push('afdelingen');
  }
  if (hasUsersReadAccess(user)) {
    tabs.push('accounts');
  }
  if (hasRolesReadAccess(user)) {
    tabs.push('rollen');
  }
  if (hasCompanyBrandingReadAccess(user) || hasCourseRemindersReadAccess(user)) {
    tabs.push('instellingen');
  }
  return tabs;
}

// Load a company record and lazily fetch each permitted tab only once visited (spec 27)
export function useCmsCompanyDetail(
  companyId: string | undefined,
  user: AuthUser | null,
  activeTab: CompanyDetailTab | null,
) {
  const generalAdmin = isGeneralAdmin(user);
  const canReadDepartments = hasDepartmentsReadAccess(user);
  const canReadUsers = hasUsersReadAccess(user);
  const canReadUserDepartments = hasUserDepartmentsReadAccess(user);
  const canReadRoles = hasRolesReadAccess(user);
  const canReadBranding = hasCompanyBrandingReadAccess(user);
  const canReadReminders = hasCourseRemindersReadAccess(user);

  const fetchCompany = useCallback(
    () => getCmsCompanyById(companyId ?? ''),
    [companyId],
  );
  const companyResource = useAsyncResource<CmsCompanyDto | null>(
    fetchCompany,
    null,
    Boolean(companyId),
  );

  const company = companyResource.data;
  const loadedCompanyId = company?.uuid ?? null;
  const loadState = deriveDetailLoadState(companyId, companyResource);

  // Remember visited tabs per loaded company so tab fetches run lazily once and stay cached
  const [visited, setVisited] = useState<{
    companyId: string | null;
    tabs: Set<CompanyDetailTab>;
  }>({ companyId: null, tabs: new Set() });

  useEffect(() => {
    if (!loadedCompanyId || !activeTab) {
      return;
    }
    setVisited((prev) => {
      if (prev.companyId === loadedCompanyId && prev.tabs.has(activeTab)) {
        return prev;
      }
      const nextTabs =
        prev.companyId === loadedCompanyId ? new Set(prev.tabs) : new Set<CompanyDetailTab>();
      nextTabs.add(activeTab);
      return { companyId: loadedCompanyId, tabs: nextTabs };
    });
  }, [loadedCompanyId, activeTab]);

  const isTabLoaded = (tab: CompanyDetailTab): boolean =>
    Boolean(
      loadedCompanyId &&
        (activeTab === tab || (visited.companyId === loadedCompanyId && visited.tabs.has(tab))),
    );

  const fetchDepartments = useCallback(
    () => getDepartments(loadedCompanyId ?? ''),
    [loadedCompanyId],
  );
  const departmentsResource = useAsyncResource(
    fetchDepartments,
    EMPTY_DEPARTMENTS,
    canReadDepartments && isTabLoaded('afdelingen'),
  );

  const fetchAccounts = useCallback(async (): Promise<AccountsTabData> => {
    const id = loadedCompanyId ?? '';
    const [users, memberships] = await Promise.all([
      getCmsUsers({ companyUuid: id }),
      canReadUserDepartments ? getCmsUserDepartments().catch(() => []) : Promise.resolve([]),
    ]);
    return { users, memberships };
  }, [loadedCompanyId, canReadUserDepartments]);
  const accountsResource = useAsyncResource(
    fetchAccounts,
    EMPTY_ACCOUNTS_DATA,
    canReadUsers && isTabLoaded('accounts'),
  );

  const fetchRoles = useCallback(async (): Promise<CmsRoleDto[]> => {
    const fetched = await getCmsCompanyRoles(loadedCompanyId ?? '');
    // Hide GENERAL_ADMIN from non-general_admin viewers since it is a platform-wide role
    return generalAdmin ? fetched : fetched.filter((role) => role.type !== 'GENERAL_ADMIN');
  }, [loadedCompanyId, generalAdmin]);
  const rolesResource = useAsyncResource(
    fetchRoles,
    EMPTY_ROLES,
    canReadRoles && isTabLoaded('rollen'),
  );

  const fetchBranding = useCallback(async (): Promise<CmsCompanyBrandingDto | null> => {
    const allBrandings = await getCmsCompanyBrandings();
    return findCompanyBranding(allBrandings, loadedCompanyId ?? '');
  }, [loadedCompanyId]);
  const brandingResource = useAsyncResource(
    fetchBranding,
    null,
    canReadBranding && isTabLoaded('instellingen'),
  );

  const fetchReminders = useCallback(async (): Promise<CmsCourseReminderSettingDto | null> => {
    const allSettings = await getCmsCourseReminderSettings();
    return findCompanyReminderSetting(allSettings, loadedCompanyId ?? '');
  }, [loadedCompanyId]);
  const remindersResource = useAsyncResource(
    fetchReminders,
    null,
    canReadReminders && isTabLoaded('instellingen'),
  );

  const departmentNamesByUser = useMemo(
    () => groupDepartmentNamesByUser(accountsResource.data.memberships),
    [accountsResource.data.memberships],
  );

  return {
    generalAdmin,
    canReadUsers,
    canReadBranding,
    canReadReminders,
    loadState,
    company,
    retryCompany: companyResource.retry,
    departments: {
      items: departmentsResource.data,
      isLoading: departmentsResource.isLoading,
      error: formatSectionError(
        departmentsResource.error,
        'Je hebt geen rechten om afdelingen te bekijken.',
        'De afdelingen kunnen niet worden geladen.',
      ),
      retry: departmentsResource.retry,
    },
    accounts: {
      users: accountsResource.data.users,
      departmentNamesByUser,
      isLoading: accountsResource.isLoading,
      error: formatSectionError(
        accountsResource.error,
        'Je hebt geen rechten om accounts te bekijken.',
        'De accounts kunnen niet worden geladen.',
      ),
      retry: accountsResource.retry,
    },
    roles: {
      items: rolesResource.data,
      isLoading: rolesResource.isLoading,
      error: formatSectionError(
        rolesResource.error,
        'Je hebt geen rechten om rollen te bekijken.',
        'De rollen kunnen niet worden geladen.',
      ),
      retry: rolesResource.retry,
    },
    branding: {
      data: brandingResource.data,
      isLoading: brandingResource.isLoading,
      error: formatSectionError(
        brandingResource.error,
        'Je hebt geen rechten om de huisstijl te bekijken.',
        'De huisstijl kan niet worden geladen.',
      ),
      retry: brandingResource.retry,
    },
    reminders: {
      data: remindersResource.data,
      isLoading: remindersResource.isLoading,
      error: formatSectionError(
        remindersResource.error,
        'Je hebt geen rechten om herinneringen te bekijken.',
        'De herinneringsinstellingen kunnen niet worden geladen.',
      ),
      retry: remindersResource.retry,
    },
  };
}
