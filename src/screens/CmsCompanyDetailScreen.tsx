import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsCompanyAccountsTab } from '../components/CmsCompanyAccountsTab';
import { CmsCompanyDepartmentsTab } from '../components/CmsCompanyDepartmentsTab';
import { CmsCompanySettingsTab } from '../components/CmsCompanySettingsTab';
import { CmsRolesList } from '../components/CmsRolesList';
import { useAuth } from '../context/AuthContext';
import { getAllowedCompanyTabs, useCmsCompanyDetail } from '../hooks/useCmsCompanyDetail';
import {
  CompanyDetailTab,
  getCompanyDisplayName,
  parseCompanyDetailTabParam,
} from '../utils/cmsCompanies';
import { formatDutchDate } from '../utils/cmsFormatting';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';

const TAB_LABELS: Record<CompanyDetailTab, string> = {
  afdelingen: 'Afdelingen',
  accounts: 'Accounts',
  rollen: 'Rollen',
  instellingen: 'Huisstijl & herinneringen',
};

// Organization detail screen at /cms/companies/:id with permission-gated lazy tabs (spec 27)
export function CmsCompanyDetailScreen() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const allowedTabs = getAllowedCompanyTabs(user);
  const requestedTab = parseCompanyDetailTabParam(searchParams.get('tab'));
  const activeTab: CompanyDetailTab | null =
    requestedTab && allowedTabs.includes(requestedTab) ? requestedTab : (allowedTabs[0] ?? null);

  const {
    generalAdmin,
    canReadUsers,
    canReadBranding,
    canReadReminders,
    loadState,
    company,
    retryCompany,
    departments,
    accounts,
    roles,
    branding,
    reminders,
  } = useCmsCompanyDetail(id, user, activeTab);

  // Sync active tab with ?tab= without pushing extra history entries
  function handleTabChange(nextTab: CompanyDetailTab) {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  }

  const companyName = company ? getCompanyDisplayName(company) : null;
  const header = (
    <AppHeader
      variant="cms"
      title={companyName ? `Organisatie - ${companyName}` : 'Organisatie'}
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
              onClick={retryCompany}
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
                    id={`company-tab-${tab}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`company-tabpanel-${tab}`}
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

            <div
              id={`company-tabpanel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`company-tab-${activeTab}`}
            >
              {activeTab === 'afdelingen' ? (
                <CmsCompanyDepartmentsTab
                  companyId={company.uuid}
                  departments={departments.items}
                  isLoading={departments.isLoading}
                  errorMessage={departments.error}
                  canReadUsers={canReadUsers}
                  onRetry={departments.retry}
                />
              ) : null}

              {activeTab === 'accounts' ? (
                <CmsCompanyAccountsTab
                  companyId={company.uuid}
                  users={accounts.users}
                  departmentNamesByUser={accounts.departmentNamesByUser}
                  isLoading={accounts.isLoading}
                  errorMessage={accounts.error}
                  onRetry={accounts.retry}
                />
              ) : null}

              {activeTab === 'rollen' ? (
                <CmsRolesList
                  roles={roles.items}
                  isLoading={roles.isLoading}
                  errorMessage={roles.error}
                  emptyMessage="Er zijn nog geen rollen gevonden voor deze organisatie."
                  onRetry={roles.retry}
                  testIdPrefix="company-roles"
                />
              ) : null}

              {activeTab === 'instellingen' ? (
                <CmsCompanySettingsTab
                  companyName={companyName}
                  canReadBranding={canReadBranding}
                  branding={branding.data}
                  brandingLoading={branding.isLoading}
                  brandingError={branding.error}
                  onRetryBranding={branding.retry}
                  canReadReminders={canReadReminders}
                  reminderSetting={reminders.data}
                  remindersLoading={reminders.isLoading}
                  remindersError={reminders.error}
                  onRetryReminders={reminders.retry}
                />
              ) : null}
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
