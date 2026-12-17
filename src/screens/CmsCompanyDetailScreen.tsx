import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsCompanyAccountsTab } from '../components/CmsCompanyAccountsTab';
import { CmsCompanyDepartmentsTab } from '../components/CmsCompanyDepartmentsTab';
import { CmsCompanySettingsTab } from '../components/CmsCompanySettingsTab';
import { CmsRolesList } from '../components/CmsRolesList';
import { useAuth } from '../context/AuthContext';
import {
  hasCompanyBrandingReadAccess,
  hasCourseRemindersReadAccess,
  hasDepartmentsReadAccess,
  hasRolesReadAccess,
  hasUserDepartmentsReadAccess,
  hasUsersReadAccess,
  isGeneralAdmin,
} from '../services/authService';
import { isNotFoundError } from '../services/cmsCasesService';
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
import { CmsDepartmentDto, getDepartments, isForbiddenError } from '../services/moduleService';
import {
  CompanyDetailTab,
  findCompanyBranding,
  findCompanyReminderSetting,
  getCompanyDisplayName,
  parseCompanyDetailTabParam,
} from '../utils/cmsCompanies';
import { formatDutchDate } from '../utils/cmsFormatting';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import { groupDepartmentNamesByUser } from '../utils/cmsUsers';

type CompanyLoadState = 'loading' | 'ready' | 'not_found' | 'forbidden' | 'error';

const TAB_LABELS: Record<CompanyDetailTab, string> = {
  afdelingen: 'Afdelingen',
  accounts: 'Accounts',
  rollen: 'Rollen',
  instellingen: 'Huisstijl & herinneringen',
};

// Multi-tenant CMS organization detail screen at /cms/companies/:id (spec 27)
export function CmsCompanyDetailScreen() {
  const { id: companyId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<CompanyLoadState>('loading');
  const [company, setCompany] = useState<CmsCompanyDto | null>(null);
  const [companyRetryTick, setCompanyRetryTick] = useState(0);

  const [departments, setDepartments] = useState<CmsDepartmentDto[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);
  const [departmentsRetryTick, setDepartmentsRetryTick] = useState(0);

  const [users, setUsers] = useState<CmsUserDto[]>([]);
  const [memberships, setMemberships] = useState<CmsUserDepartmentDto[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountsRetryTick, setAccountsRetryTick] = useState(0);

  const [roles, setRoles] = useState<CmsRoleDto[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [rolesRetryTick, setRolesRetryTick] = useState(0);

  const [branding, setBranding] = useState<CmsCompanyBrandingDto | null>(null);
  const [brandingLoading, setBrandingLoading] = useState(false);
  const [brandingError, setBrandingError] = useState<string | null>(null);
  const [brandingRetryTick, setBrandingRetryTick] = useState(0);

  const [reminderSetting, setReminderSetting] = useState<CmsCourseReminderSettingDto | null>(null);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [remindersError, setRemindersError] = useState<string | null>(null);
  const [remindersRetryTick, setRemindersRetryTick] = useState(0);

  const generalAdmin = isGeneralAdmin(user);
  const canReadDepartments = hasDepartmentsReadAccess(user);
  const canReadUsers = hasUsersReadAccess(user);
  const canReadUserDepartments = hasUserDepartmentsReadAccess(user);
  const canReadRoles = hasRolesReadAccess(user);
  const canReadBranding = hasCompanyBrandingReadAccess(user);
  const canReadReminders = hasCourseRemindersReadAccess(user);

  const allowedTabs = useMemo<CompanyDetailTab[]>(() => {
    const tabs: CompanyDetailTab[] = [];
    if (canReadDepartments) {
      tabs.push('afdelingen');
    }
    if (canReadUsers) {
      tabs.push('accounts');
    }
    if (canReadRoles) {
      tabs.push('rollen');
    }
    if (canReadBranding || canReadReminders) {
      tabs.push('instellingen');
    }
    return tabs;
  }, [canReadDepartments, canReadUsers, canReadRoles, canReadBranding, canReadReminders]);

  const requestedTab = parseCompanyDetailTabParam(searchParams.get('tab'));
  const activeTab: CompanyDetailTab | null =
    requestedTab && allowedTabs.includes(requestedTab) ? requestedTab : (allowedTabs[0] ?? null);

  // Load core organization record with race-safe cancellation and dedicated 404/403 handling
  useEffect(() => {
    if (!companyId) {
      setLoadState('not_found');
      setCompany(null);
      return;
    }

    let cancelled = false;
    setLoadState('loading');

    async function loadCompany() {
      try {
        const fetched = await getCmsCompanyById(companyId ?? '');
        if (cancelled) {
          return;
        }
        setCompany(fetched);
        setLoadState('ready');
      } catch (err) {
        if (cancelled) {
          return;
        }
        setCompany(null);
        if (isNotFoundError(err)) {
          setLoadState('not_found');
          return;
        }
        if (isForbiddenError(err)) {
          setLoadState('forbidden');
          return;
        }
        setLoadState('error');
      }
    }

    void loadCompany();
    return () => {
      cancelled = true;
    };
  }, [companyId, companyRetryTick]);

  // Load company departments independently when permitted
  useEffect(() => {
    if (!company || !canReadDepartments) {
      setDepartments([]);
      setDepartmentsLoading(false);
      setDepartmentsError(null);
      return;
    }

    let cancelled = false;
    setDepartmentsLoading(true);
    setDepartmentsError(null);

    async function loadDepartments() {
      try {
        const fetched = await getDepartments(company?.uuid);
        if (cancelled) {
          return;
        }
        setDepartments(fetched);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setDepartmentsError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om afdelingen te bekijken.'
            : 'De afdelingen kunnen niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setDepartmentsLoading(false);
        }
      }
    }

    void loadDepartments();
    return () => {
      cancelled = true;
    };
  }, [company, canReadDepartments, departmentsRetryTick]);

  // Load company accounts and optional department memberships independently when permitted
  useEffect(() => {
    if (!company || !canReadUsers) {
      setUsers([]);
      setMemberships([]);
      setAccountsLoading(false);
      setAccountsError(null);
      return;
    }

    let cancelled = false;
    setAccountsLoading(true);
    setAccountsError(null);

    async function loadAccounts() {
      try {
        const [fetchedUsers, fetchedMemberships] = await Promise.all([
          getCmsUsers({ companyUuid: company?.uuid }),
          canReadUserDepartments
            ? getCmsUserDepartments().catch(() => [])
            : Promise.resolve([]),
        ]);
        if (cancelled) {
          return;
        }
        setUsers(fetchedUsers);
        setMemberships(fetchedMemberships);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setAccountsError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om accounts te bekijken.'
            : 'De accounts kunnen niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setAccountsLoading(false);
        }
      }
    }

    void loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [company, canReadUsers, canReadUserDepartments, accountsRetryTick]);

  // Load company roles independently when permitted
  useEffect(() => {
    if (!company || !canReadRoles) {
      setRoles([]);
      setRolesLoading(false);
      setRolesError(null);
      return;
    }

    let cancelled = false;
    setRolesLoading(true);
    setRolesError(null);

    async function loadRoles() {
      try {
        const fetched = await getCmsCompanyRoles(company?.uuid ?? '');
        if (cancelled) {
          return;
        }
        // Hide platform-level GENERAL_ADMIN role from non-general admins who cannot assign or manage it
        const visibleRoles = generalAdmin
          ? fetched
          : fetched.filter((role) => role.type !== 'GENERAL_ADMIN');
        setRoles(visibleRoles);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setRolesError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om rollen te bekijken.'
            : 'De rollen kunnen niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setRolesLoading(false);
        }
      }
    }

    void loadRoles();
    return () => {
      cancelled = true;
    };
  }, [company, canReadRoles, generalAdmin, rolesRetryTick]);

  // Load company branding independently and filter client-side by company_uuid (spec 27)
  useEffect(() => {
    if (!company || !canReadBranding) {
      setBranding(null);
      setBrandingLoading(false);
      setBrandingError(null);
      return;
    }

    let cancelled = false;
    setBrandingLoading(true);
    setBrandingError(null);

    async function loadBranding() {
      try {
        const allBrandings = await getCmsCompanyBrandings();
        if (cancelled) {
          return;
        }
        setBranding(findCompanyBranding(allBrandings, company?.uuid ?? ''));
      } catch (err) {
        if (cancelled) {
          return;
        }
        setBrandingError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om de huisstijl te bekijken.'
            : 'De huisstijl kan niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setBrandingLoading(false);
        }
      }
    }

    void loadBranding();
    return () => {
      cancelled = true;
    };
  }, [company, canReadBranding, brandingRetryTick]);

  // Load course reminder settings independently and filter client-side by company_uuid (spec 27)
  useEffect(() => {
    if (!company || !canReadReminders) {
      setReminderSetting(null);
      setRemindersLoading(false);
      setRemindersError(null);
      return;
    }

    let cancelled = false;
    setRemindersLoading(true);
    setRemindersError(null);

    async function loadReminders() {
      try {
        const allSettings = await getCmsCourseReminderSettings();
        if (cancelled) {
          return;
        }
        setReminderSetting(findCompanyReminderSetting(allSettings, company?.uuid ?? ''));
      } catch (err) {
        if (cancelled) {
          return;
        }
        setRemindersError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om herinneringen te bekijken.'
            : 'De herinneringsinstellingen kunnen niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setRemindersLoading(false);
        }
      }
    }

    void loadReminders();
    return () => {
      cancelled = true;
    };
  }, [company, canReadReminders, remindersRetryTick]);

  const departmentNamesByUser = useMemo(
    () => groupDepartmentNamesByUser(memberships),
    [memberships],
  );

  // Sync active tab with ?tab= without pushing extra history entries
  function handleTabChange(nextTab: CompanyDetailTab) {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  }

  const companyName = company ? getCompanyDisplayName(company) : null;
  const headerTitle = companyName ? `Organisatie - ${companyName}` : 'Organisatie';

  const header = (
    <AppHeader
      variant="cms"
      title={headerTitle}
      activeSection="companies"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(user, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  const fallbackPath = generalAdmin ? '/cms/companies' : '/cms';
  const fallbackLabel = generalAdmin ? 'Terug naar organisaties' : 'Terug naar dashboard';

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-loading" role="status" aria-label="Organisatie laden">
            <div className="spinner" />
            <span>Organisatie laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'not_found' || loadState === 'forbidden') {
    const message =
      loadState === 'not_found'
        ? 'Deze organisatie kon niet worden gevonden.'
        : 'Je hebt geen toegang tot deze organisatie.';
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-error" role="alert">
            <p>{message}</p>
            <Link to={fallbackPath} className="modules-action-button modules-action-button--primary">
              {fallbackLabel}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error' || !company || !companyName) {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-error" role="alert">
            <p>Deze organisatie kan niet worden geladen.</p>
            <button
              type="button"
              data-testid="company-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => setCompanyRetryTick((tick) => tick + 1)}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  const trimmedDomain = company.domain?.trim() ?? '';
  const trimmedDescription = company.description?.trim() ?? '';

  return (
    <div className="modules-shell">
      {header}
      <main className="modules-page">
        {generalAdmin ? (
          <Link
            to="/cms/companies"
            data-testid="company-back-link"
            className="cms-detail-back-link"
          >
            ← Terug naar organisaties
          </Link>
        ) : null}

        <section className="cms-profile-header" aria-labelledby="company-detail-heading">
          <h1
            id="company-detail-heading"
            data-testid="company-detail-heading"
            className="modules-title"
          >
            {companyName}
          </h1>

          <div className="cms-profile-meta">
            <p className="cms-profile-meta-line" data-testid="company-domain-line">
              <span>E-maildomein: </span>
              {trimmedDomain ? (
                <span>
                  {trimmedDomain} — nieuwe gebruikers kunnen zich met dit domein registreren
                </span>
              ) : (
                <span>Geen e-maildomein ingesteld</span>
              )}
            </p>

            {trimmedDescription ? (
              <p className="cms-profile-meta-line" data-testid="company-description-line">
                <span>Beschrijving: </span>
                <span>{trimmedDescription}</span>
              </p>
            ) : null}

            <p className="cms-profile-meta-line" data-testid="company-created-line">
              <span>Aangemaakt op: </span>
              <span>{formatDutchDate(company.created_at)}</span>
            </p>
          </div>
        </section>

        {allowedTabs.length > 0 && activeTab ? (
          <>
            <div
              className="cms-account-pill-group"
              role="tablist"
              aria-label="Onderdelen van organisatie"
            >
              {allowedTabs.map((tab) => {
                const isSelected = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`company-tab-${tab}`}
                    onClick={() => handleTabChange(tab)}
                    className={
                      isSelected ? 'cms-account-pill cms-account-pill--active' : 'cms-account-pill'
                    }
                  >
                    {TAB_LABELS[tab]}
                  </button>
                );
              })}
            </div>

            <div role="tabpanel" aria-label={TAB_LABELS[activeTab]}>
              {activeTab === 'afdelingen' ? (
                <CmsCompanyDepartmentsTab
                  companyId={company.uuid}
                  departments={departments}
                  isLoading={departmentsLoading}
                  errorMessage={departmentsError}
                  canReadUsers={canReadUsers}
                  onRetry={() => setDepartmentsRetryTick((tick) => tick + 1)}
                />
              ) : null}

              {activeTab === 'accounts' ? (
                <CmsCompanyAccountsTab
                  companyId={company.uuid}
                  users={users}
                  departmentNamesByUser={departmentNamesByUser}
                  isLoading={accountsLoading}
                  errorMessage={accountsError}
                  onRetry={() => setAccountsRetryTick((tick) => tick + 1)}
                />
              ) : null}

              {activeTab === 'rollen' ? (
                <CmsRolesList
                  roles={roles}
                  isLoading={rolesLoading}
                  errorMessage={rolesError}
                  emptyMessage="Er zijn nog geen rollen gevonden voor deze organisatie."
                  onRetry={() => setRolesRetryTick((tick) => tick + 1)}
                  testIdPrefix="company-roles"
                />
              ) : null}

              {activeTab === 'instellingen' ? (
                <CmsCompanySettingsTab
                  companyName={companyName}
                  canReadBranding={canReadBranding}
                  branding={branding}
                  brandingLoading={brandingLoading}
                  brandingError={brandingError}
                  onRetryBranding={() => setBrandingRetryTick((tick) => tick + 1)}
                  canReadReminders={canReadReminders}
                  reminderSetting={reminderSetting}
                  remindersLoading={remindersLoading}
                  remindersError={remindersError}
                  onRetryReminders={() => setRemindersRetryTick((tick) => tick + 1)}
                />
              ) : null}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
