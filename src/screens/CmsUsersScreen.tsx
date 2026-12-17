import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsUserCard } from '../components/CmsUserCard';
import { useAuth } from '../context/AuthContext';
import {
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
import {
  CmsDepartmentDto,
  getDepartmentDisplayName,
  getDepartments,
  isForbiddenError,
} from '../services/moduleService';
import { getCompanyDisplayName } from '../utils/cmsCompanies';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import {
  AccountStatusTab,
  filterCmsUsers,
  groupDepartmentNamesByUser,
  hasMultipleCompanies,
  parseAccountStatusTabParam,
} from '../utils/cmsUsers';

type LoadState = 'loading' | 'ready' | 'error';

// CMS accounts overview screen at /cms/users matching Figma 489:4073 and 493:5035 (spec 24)
export function CmsUsersScreen() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [isRefetching, setIsRefetching] = useState(false);
  const [users, setUsers] = useState<CmsUserDto[]>([]);
  const [memberships, setMemberships] = useState<CmsUserDepartmentDto[]>([]);
  const [departments, setDepartments] = useState<CmsDepartmentDto[]>([]);
  const [companies, setCompanies] = useState<CmsCompanyDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  const canListCompanies = isGeneralAdmin(user);
  const canReadDepartments = hasDepartmentsReadAccess(user);
  const canReadUserDepartments = hasUserDepartmentsReadAccess(user);

  const statusTab = parseAccountStatusTabParam(searchParams.get('status'));
  const selectedCompanyUuid = canListCompanies ? (searchParams.get('company')?.trim() ?? '') : '';
  const selectedDepartmentUuid = searchParams.get('department')?.trim() ?? '';

  // Load optional filter and card metadata once per token/role without failing the screen on 403
  useEffect(() => {
    let cancelled = false;

    async function loadMetadata() {
      const [fetchedMemberships, fetchedDepartments, fetchedCompanies] = await Promise.all([
        canReadUserDepartments
          ? getCmsUserDepartments(undefined, token ?? undefined).catch((err) => {
              if (isForbiddenError(err)) {
                return [];
              }
              return [];
            })
          : Promise.resolve([]),
        canReadDepartments
          ? getDepartments(token ?? undefined).catch((err) => {
              if (isForbiddenError(err)) {
                return [];
              }
              return [];
            })
          : Promise.resolve([]),
        canListCompanies
          ? getCmsCompanies(token ?? undefined).catch((err) => {
              if (isForbiddenError(err)) {
                return [];
              }
              return [];
            })
          : Promise.resolve([]),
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
  }, [token, canListCompanies, canReadDepartments, canReadUserDepartments]);

  // Fetch accounts whenever token, server filters, or manual retry change with race-safe cancellation
  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      if (loadState === 'ready') {
        setIsRefetching(true);
      } else {
        setLoadState('loading');
      }

      try {
        const fetchedUsers = await getCmsUsers(
          {
            companyUuid: selectedCompanyUuid || undefined,
            departmentUuid: selectedDepartmentUuid || undefined,
          },
          token ?? undefined,
        );
        if (cancelled) {
          return;
        }
        setUsers(fetchedUsers);
        setLoadState('ready');
      } catch {
        if (cancelled) {
          return;
        }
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
    // Intentionally exclude loadState so setting it inside loadUsers does not re-trigger the fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, selectedCompanyUuid, selectedDepartmentUuid, retryTick]);

  // Build updated URL search params in place without pushing redundant history entries
  function updateFilterParams(updates: {
    status?: AccountStatusTab;
    company?: string;
    department?: string;
  }) {
    const next = new URLSearchParams(searchParams);

    if (updates.status !== undefined) {
      if (updates.status === 'inactive') {
        next.set('status', 'inactief');
      } else {
        next.delete('status');
      }
    }

    if (updates.company !== undefined) {
      if (updates.company) {
        next.set('company', updates.company);
      } else {
        next.delete('company');
      }
    }

    if (updates.department !== undefined) {
      if (updates.department) {
        next.set('department', updates.department);
      } else {
        next.delete('department');
      }
    }

    setSearchParams(next, { replace: true });
  }

  // Clear an incompatible department selection when switching organizations (spec 24)
  function handleCompanyChange(nextCompanyUuid: string) {
    let nextDepartmentUuid = selectedDepartmentUuid;
    if (nextCompanyUuid && selectedDepartmentUuid) {
      const matchesCompany = departments.some(
        (dept) => dept.uuid === selectedDepartmentUuid && dept.company_uuid === nextCompanyUuid,
      );
      if (!matchesCompany) {
        nextDepartmentUuid = '';
      }
    }
    updateFilterParams({ company: nextCompanyUuid, department: nextDepartmentUuid });
  }

  // Reset search input and dropdown filters while keeping the page calm and still
  function handleResetFilters() {
    setSearchQuery('');
    updateFilterParams({ status: 'active', company: '', department: '' });
  }

  const departmentNamesByUser = useMemo(
    () => groupDepartmentNamesByUser(memberships),
    [memberships],
  );

  const availableDepartments = useMemo(() => {
    if (!selectedCompanyUuid) {
      return departments;
    }
    return departments.filter((dept) => dept.company_uuid === selectedCompanyUuid);
  }, [departments, selectedCompanyUuid]);

  const showCompanyOnCards = useMemo(
    () => canListCompanies && hasMultipleCompanies(users),
    [canListCompanies, users],
  );

  const visibleUsers = useMemo(
    () =>
      filterCmsUsers(users, statusTab, searchQuery, departmentNamesByUser, showCompanyOnCards),
    [users, statusTab, searchQuery, departmentNamesByUser, showCompanyOnCards],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCompanyUuid.length > 0 ||
    selectedDepartmentUuid.length > 0;

  const header = (
    <AppHeader
      variant="cms"
      title="Accounts"
      activeSection="accounts"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(user, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="accounts-heading" className="modules-title">
            Accounts
          </h1>
          <div className="modules-loading" role="status" aria-label="Accounts laden">
            <div className="spinner" />
            <span>Accounts laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="accounts-heading" className="modules-title">
            Accounts
          </h1>
          <div className="modules-error" role="alert">
            <p>De accounts kunnen niet worden geladen.</p>
            <button
              type="button"
              data-testid="accounts-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => setRetryTick((tick) => tick + 1)}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="modules-shell">
      {header}
      <main className="modules-page">
        <h1 data-testid="accounts-heading" className="modules-title">
          Accounts
        </h1>

        <div className="cms-accounts-toolbar">
          <div className="cms-accounts-filters">
            <div
              className="cms-account-pill-group"
              role="group"
              aria-label="Filter op accountstatus"
            >
              <button
                type="button"
                data-testid="accounts-filter-active"
                aria-pressed={statusTab === 'active'}
                onClick={() => updateFilterParams({ status: 'active' })}
                className={
                  statusTab === 'active'
                    ? 'cms-account-pill cms-account-pill--active'
                    : 'cms-account-pill'
                }
              >
                Actief
              </button>
              <button
                type="button"
                data-testid="accounts-filter-inactive"
                aria-pressed={statusTab === 'inactive'}
                onClick={() => updateFilterParams({ status: 'inactive' })}
                className={
                  statusTab === 'inactive'
                    ? 'cms-account-pill cms-account-pill--active'
                    : 'cms-account-pill'
                }
              >
                Inactief
              </button>
            </div>

            {canListCompanies && companies.length > 1 ? (
              <select
                data-testid="accounts-company-filter"
                aria-label="Filter op organisatie"
                value={selectedCompanyUuid}
                onChange={(event) => handleCompanyChange(event.target.value)}
                className="cms-filter-select"
              >
                <option value="">Alle organisaties</option>
                {companies.map((company) => (
                  <option key={company.uuid} value={company.uuid}>
                    {getCompanyDisplayName(company)}
                  </option>
                ))}
              </select>
            ) : null}

            {availableDepartments.length > 1 ? (
              <select
                data-testid="accounts-department-filter"
                aria-label="Filter op afdeling"
                value={selectedDepartmentUuid}
                onChange={(event) => updateFilterParams({ department: event.target.value })}
                className="cms-filter-select"
              >
                <option value="">Alle afdelingen</option>
                {availableDepartments.map((department) => (
                  <option key={department.uuid} value={department.uuid}>
                    {getDepartmentDisplayName(department)}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <input
            type="search"
            data-testid="accounts-search-input"
            aria-label="Zoek account"
            placeholder="Zoek Account..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="modules-search-input cms-accounts-search"
          />
        </div>

        {isRefetching ? (
          <p className="cms-inline-loading" role="status">
            Accounts bijwerken...
          </p>
        ) : null}

        <section aria-label="Accounts overzicht" data-testid="accounts-list">
          {users.length === 0 && !hasActiveFilters ? (
            <div className="cms-empty-card">
              <p className="modules-empty">Er zijn nog geen accounts.</p>
            </div>
          ) : visibleUsers.length === 0 ? (
            <div className="cms-empty-card">
              <p className="modules-empty">Geen accounts gevonden.</p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  data-testid="accounts-clear-filters-button"
                  className="modules-action-button modules-action-button--outline"
                  onClick={handleResetFilters}
                >
                  Filters wissen
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="cms-card-list">
              {visibleUsers.map((account) => (
                <CmsUserCard
                  key={account.uuid}
                  user={account}
                  departmentNames={departmentNamesByUser.get(account.uuid) ?? []}
                  showCompany={showCompanyOnCards}
                />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
