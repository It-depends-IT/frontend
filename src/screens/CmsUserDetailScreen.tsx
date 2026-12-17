import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsUserProgressSection } from '../components/CmsUserProgressSection';
import { useAuth } from '../context/AuthContext';
import { useCmsUserDetail } from '../hooks/useCmsUserDetail';
import { canAccessCompany } from '../services/authService';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import {
  getUserDisplayName,
  getUserStatusLabel,
  parseProgressFilterParam,
  USER_PROGRESS_FILTER_OPTIONS,
  UserProgressFilter,
} from '../utils/cmsUsers';

// CMS Account View screen matching Figma 219:2606 open profile header and color-coded case progress (spec 25)
export function CmsUserDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeProgressFilter = parseProgressFilterParam(searchParams.get('progress'));
  const {
    canReadProgress,
    loadState,
    account,
    departmentNames,
    roles,
    retryAccount,
    progress,
  } = useCmsUserDetail(id, currentUser);

  // Sync the active progress filter with ?progress= without pushing extra history entries
  function handleProgressFilterChange(nextFilter: UserProgressFilter) {
    const next = new URLSearchParams(searchParams);
    const matchingOption = USER_PROGRESS_FILTER_OPTIONS.find((opt) => opt.key === nextFilter);
    if (matchingOption?.queryValue) {
      next.set('progress', matchingOption.queryValue);
    } else {
      next.delete('progress');
    }
    setSearchParams(next, { replace: true });
  }

  const displayName = account ? getUserDisplayName(account) : null;
  const header = (
    <AppHeader
      variant="cms"
      title={displayName ? `Account - ${displayName}` : 'Account'}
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
              onClick={retryAccount}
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

  let roleSummaryText: string | null = null;
  if (roles !== null) {
    roleSummaryText = roles.length > 0 ? roles.map((role) => role.name).join(', ') : 'Verpleegkundige';
  }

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

            {roleSummaryText !== null ? (
              <p className="cms-profile-meta-line" data-testid="account-role-line">
                <span>Rol: </span>
                <span>{roleSummaryText}</span>
              </p>
            ) : null}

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
            items={progress.items}
            activeFilter={activeProgressFilter}
            isLoading={progress.isLoading}
            errorMessage={progress.error}
            onFilterChange={handleProgressFilterChange}
            onRetry={progress.retry}
          />
        ) : null}
      </main>
    </div>
  );
}
