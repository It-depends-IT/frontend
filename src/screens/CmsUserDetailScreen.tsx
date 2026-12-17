import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsRolesList } from '../components/CmsRolesList';
import { CmsUserProgressSection } from '../components/CmsUserProgressSection';
import { useAuth } from '../context/AuthContext';
import {
  canAccessCompany,
  hasRolesReadAccess,
  hasUserCaseProgressReadAccess,
  hasUserDepartmentsReadAccess,
} from '../services/authService';
import { isNotFoundError } from '../services/cmsCasesService';
import { CmsRoleDto, getCmsUserRoles } from '../services/cmsRolesService';
import {
  CmsUserDto,
  getCmsUserById,
  getCmsUserCaseProgress,
  getCmsUserDepartments,
} from '../services/cmsUsersService';
import { getDepartmentDisplayName, isForbiddenError } from '../services/moduleService';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import {
  getUserDisplayName,
  getUserStatusLabel,
  mapUserCaseProgressToSummary,
  parseProgressFilterParam,
  USER_PROGRESS_FILTER_OPTIONS,
  UserCaseProgressSummaryItem,
  UserProgressFilter,
} from '../utils/cmsUsers';

type UserLoadState = 'loading' | 'ready' | 'not_found' | 'forbidden' | 'error';

// CMS account detail screen at /cms/users/:id matching Figma 219:2606 with optional Roles section (spec 25)
export function CmsUserDetailScreen() {
  const { id: userId } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser, token } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<UserLoadState>('loading');
  const [account, setAccount] = useState<CmsUserDto | null>(null);
  const [userRetryTick, setUserRetryTick] = useState(0);

  const [departmentNames, setDepartmentNames] = useState<string[] | null>(null);

  const [progressItems, setProgressItems] = useState<UserCaseProgressSummaryItem[]>([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [progressRetryTick, setProgressRetryTick] = useState(0);

  const [roles, setRoles] = useState<CmsRoleDto[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [rolesRetryTick, setRolesRetryTick] = useState(0);

  const canReadDepartments = hasUserDepartmentsReadAccess(currentUser);
  const canReadProgress = hasUserCaseProgressReadAccess(currentUser);
  const canReadRoles = hasRolesReadAccess(currentUser);

  const activeProgressFilter = parseProgressFilterParam(searchParams.get('progress'));

  // Load core account details with race-safe cancellation and dedicated 404/403 states
  useEffect(() => {
    if (!userId) {
      setLoadState('not_found');
      setAccount(null);
      return;
    }

    let cancelled = false;
    setLoadState('loading');

    async function loadUser() {
      try {
        const fetchedUser = await getCmsUserById(userId ?? '', token ?? undefined);
        if (cancelled) {
          return;
        }
        setAccount(fetchedUser);
        setLoadState('ready');
      } catch (err) {
        if (cancelled) {
          return;
        }
        setAccount(null);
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

    void loadUser();
    return () => {
      cancelled = true;
    };
  }, [userId, token, userRetryTick]);

  // Load department names for the profile header; omit gracefully when user lacks access or API returns 403
  useEffect(() => {
    if (!account || !canReadDepartments) {
      setDepartmentNames(null);
      return;
    }

    let cancelled = false;

    async function loadDepartments() {
      try {
        const memberships = await getCmsUserDepartments(account?.uuid, token ?? undefined);
        if (cancelled) {
          return;
        }
        const uniqueNames = Array.from(
          new Set(
            memberships
              .map((item) =>
                item.department ? getDepartmentDisplayName(item.department) : null,
              )
              .filter((name): name is string => Boolean(name)),
          ),
        );
        setDepartmentNames(uniqueNames);
      } catch {
        if (!cancelled) {
          setDepartmentNames(null);
        }
      }
    }

    void loadDepartments();
    return () => {
      cancelled = true;
    };
  }, [account, canReadDepartments, token]);

  // Load nurse case progress independently and strip question/answer fields at the mapping boundary (spec 25)
  useEffect(() => {
    if (!account || !canReadProgress) {
      setProgressItems([]);
      setProgressLoading(false);
      setProgressError(null);
      return;
    }

    let cancelled = false;
    setProgressLoading(true);
    setProgressError(null);

    async function loadProgress() {
      try {
        const rawProgress = await getCmsUserCaseProgress(account?.uuid ?? '', token ?? undefined);
        if (cancelled) {
          return;
        }
        setProgressItems(rawProgress.map(mapUserCaseProgressToSummary));
      } catch (err) {
        if (cancelled) {
          return;
        }
        setProgressError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om de casusvoortgang van dit account te bekijken.'
            : 'De casusvoortgang kan niet worden geladen.',
        );
      } finally {
        if (!cancelled) {
          setProgressLoading(false);
        }
      }
    }

    void loadProgress();
    return () => {
      cancelled = true;
    };
  }, [account, canReadProgress, token, progressRetryTick]);

  // Load optional assigned roles independently when the signed-in admin has ROLES read access (spec 25)
  useEffect(() => {
    if (!account || !canReadRoles) {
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
        const fetchedRoles = await getCmsUserRoles(
          account?.company_uuid ?? '',
          account?.uuid ?? '',
          token ?? undefined,
        );
        if (cancelled) {
          return;
        }
        setRoles(fetchedRoles);
      } catch (err) {
        if (cancelled) {
          return;
        }
        setRolesError(
          isForbiddenError(err)
            ? 'Je hebt geen rechten om de rollen van dit account te bekijken.'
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
  }, [account, canReadRoles, token, rolesRetryTick]);

  // Sync the active Figma progress filter with ?progress= without pushing history entries
  function handleProgressFilterChange(nextFilter: UserProgressFilter) {
    const next = new URLSearchParams(searchParams);
    const option = USER_PROGRESS_FILTER_OPTIONS.find((item) => item.key === nextFilter);
    if (option?.queryValue) {
      next.set('progress', option.queryValue);
    } else {
      next.delete('progress');
    }
    setSearchParams(next, { replace: true });
  }

  const displayName = account ? getUserDisplayName(account) : null;
  const headerTitle = displayName ? `Account - ${displayName}` : 'Account';

  const header = (
    <AppHeader
      variant="cms"
      title={headerTitle}
      activeSection="accounts"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(currentUser, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-loading" role="status" aria-label="Account laden">
            <div className="spinner" />
            <span>Account laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'not_found' || loadState === 'forbidden') {
    const message =
      loadState === 'not_found'
        ? 'Dit account kon niet worden gevonden.'
        : 'Je hebt geen toegang tot dit account.';
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-error" role="alert">
            <p>{message}</p>
            <Link to="/cms/users" className="modules-action-button modules-action-button--primary">
              Terug naar accounts
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error' || !account) {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <div className="modules-error" role="alert">
            <p>Dit account kan niet worden geladen.</p>
            <button
              type="button"
              data-testid="account-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => setUserRetryTick((tick) => tick + 1)}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  const companyName = account.company?.name?.trim() ?? null;
  const showCompanyLink = Boolean(companyName && canAccessCompany(currentUser, account.company_uuid));

  return (
    <div className="modules-shell">
      {header}
      <main className="modules-page">
        <Link to="/cms/users" data-testid="account-back-link" className="cms-detail-back-link">
          ← Terug naar accounts
        </Link>

        <section className="cms-profile-header" aria-labelledby="account-detail-heading">
          <h1 id="account-detail-heading" data-testid="account-detail-heading" className="modules-title">
            {displayName}
          </h1>

          <div className="cms-profile-meta">
            {departmentNames !== null ? (
              <p className="cms-profile-meta-line" data-testid="account-departments-line">
                <span>Afdeling: </span>
                <span>
                  {departmentNames.length > 0
                    ? departmentNames.join(', ')
                    : 'Geen afdeling gekoppeld'}
                </span>
              </p>
            ) : null}

            <p className="cms-profile-meta-line" data-testid="account-email-line">
              <span>Email: </span>
              <span>{account.email}</span>
              {account.email_verified_at === null ? (
                <span className="cms-entity-card-meta-muted"> · Nog niet bevestigd</span>
              ) : null}
            </p>

            <p className="cms-profile-meta-line" data-testid="account-status-line">
              <span>Status: </span>
              <span>{getUserStatusLabel(account.status)}</span>
            </p>

            {showCompanyLink && companyName ? (
              <p className="cms-profile-meta-line" data-testid="account-company-line">
                <span>Organisatie: </span>
                <Link
                  to={`/cms/companies/${encodeURIComponent(account.company_uuid)}`}
                  data-testid="account-company-link"
                  className="cms-inline-link"
                >
                  {companyName}
                </Link>
              </p>
            ) : null}
          </div>
        </section>

        {canReadProgress ? (
          <CmsUserProgressSection
            items={progressItems}
            activeFilter={activeProgressFilter}
            isLoading={progressLoading}
            errorMessage={progressError}
            onFilterChange={handleProgressFilterChange}
            onRetry={() => setProgressRetryTick((tick) => tick + 1)}
          />
        ) : null}

        {canReadRoles ? (
          <section className="cms-roles-section" aria-labelledby="account-roles-heading">
            <h2 id="account-roles-heading" className="cms-section-heading">
              Rollen
            </h2>
            <CmsRolesList
              roles={roles}
              isLoading={rolesLoading}
              errorMessage={rolesError}
              emptyMessage="Dit account heeft geen beheerdersrollen (standaard verpleegkundige)."
              onRetry={() => setRolesRetryTick((tick) => tick + 1)}
              testIdPrefix="account-roles"
            />
          </section>
        ) : null}
      </main>
    </div>
  );
}
