import { useCallback, useEffect, useRef, useState } from 'react';

import {
  AuthUser,
  hasDepartmentsReadAccess,
  hasUserDepartmentsReadAccess,
  isGeneralAdmin,
} from '../services/authService';
import { CmsCompanyDto, getCmsCompanies } from '../services/cmsCompaniesService';
import {
  CmsUserDepartmentDto,
  CmsUserDto,
  getCmsUserDepartments,
  getCmsUsers,
} from '../services/cmsUsersService';
import { CmsDepartmentDto, getDepartments } from '../services/moduleService';

export type UsersLoadState = 'loading' | 'ready' | 'error';

// Load CMS accounts with server-side filters and optional filter metadata without failing on optional 403s (spec 24)
export function useCmsUsersData(
  user: AuthUser | null,
  selectedCompanyUuid: string,
  selectedDepartmentUuid: string,
) {
  const canListCompanies = isGeneralAdmin(user);
  const canReadDepartments = hasDepartmentsReadAccess(user);
  const canReadUserDepartments = hasUserDepartmentsReadAccess(user);

  const [loadState, setLoadState] = useState<UsersLoadState>('loading');
  const [isRefetching, setIsRefetching] = useState(false);
  const [users, setUsers] = useState<CmsUserDto[]>([]);
  const [memberships, setMemberships] = useState<CmsUserDepartmentDto[]>([]);
  const [departments, setDepartments] = useState<CmsDepartmentDto[]>([]);
  const [companies, setCompanies] = useState<CmsCompanyDto[]>([]);
  const [retryTick, setRetryTick] = useState(0);
  const hasLoadedOnceRef = useRef(false);

  const retry = useCallback(() => {
    setRetryTick((tick) => tick + 1);
  }, []);

  // Load optional filter dropdown and card department metadata once per permission scope
  useEffect(() => {
    let cancelled = false;

    async function loadMetadata() {
      const [fetchedMemberships, fetchedDepartments, fetchedCompanies] = await Promise.all([
        canReadUserDepartments ? getCmsUserDepartments().catch(() => []) : Promise.resolve([]),
        canReadDepartments ? getDepartments().catch(() => []) : Promise.resolve([]),
        canListCompanies ? getCmsCompanies().catch(() => []) : Promise.resolve([]),
      ]);

      if (cancelled) {
        return;
      }
      setMemberships(fetchedMemberships);
      setDepartments(fetchedDepartments);
      setCompanies(fetchedCompanies);
    }

    void loadMetadata();
    return () => {
      cancelled = true;
    };
  }, [canListCompanies, canReadDepartments, canReadUserDepartments]);

  // Fetch accounts whenever server filters or manual retry change with race-safe cancellation
  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      if (hasLoadedOnceRef.current) {
        setIsRefetching(true);
      } else {
        setLoadState('loading');
      }

      try {
        const fetchedUsers = await getCmsUsers({
          companyUuid: selectedCompanyUuid || undefined,
          departmentUuid: selectedDepartmentUuid || undefined,
        });
        if (cancelled) {
          return;
        }
        hasLoadedOnceRef.current = true;
        setUsers(fetchedUsers);
        setLoadState('ready');
      } catch {
        if (cancelled) {
          return;
        }
        hasLoadedOnceRef.current = false;
        setLoadState('error');
      } finally {
        if (!cancelled) {
          setIsRefetching(false);
        }
      }
    }

    void loadUsers();
    return () => {
      cancelled = true;
    };
  }, [selectedCompanyUuid, selectedDepartmentUuid, retryTick]);

  return {
    loadState,
    isRefetching,
    users,
    memberships,
    departments,
    companies,
    retry,
  };
}
