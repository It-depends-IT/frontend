import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsCompanyCard } from '../components/CmsCompanyCard';
import { useAuth } from '../context/AuthContext';
import { useAsyncResource } from '../hooks/useAsyncResource';
import { CmsCompanyDto, getCmsCompanies } from '../services/cmsCompaniesService';
import { filterCmsCompanies } from '../utils/cmsCompanies';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';

const EMPTY_COMPANIES: CmsCompanyDto[] = [];

// General-admin organizations overview screen at /cms/companies mirroring Figma Accounts card style (spec 26)
export function CmsCompaniesScreen() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const fetchCompanies = useCallback(() => getCmsCompanies(), []);
  const {
    data: companies,
    isLoading,
    error,
    retry,
  } = useAsyncResource(fetchCompanies, EMPTY_COMPANIES);

  const visibleCompanies = useMemo(
    () => filterCmsCompanies(companies, searchQuery),
    [companies, searchQuery],
  );

  const header = (
    <AppHeader
      variant="cms"
      title="Organisaties"
      activeSection="companies"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(user, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (isLoading) {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="companies-heading" className="modules-title">
            Organisaties
          </h1>
          <div className="modules-loading" role="status" aria-label="Organisaties laden">
            <div className="spinner" />
            <span>Organisaties laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="companies-heading" className="modules-title">
            Organisaties
          </h1>
          <div className="modules-error" role="alert">
            <p>De organisaties kunnen niet worden geladen.</p>
            <button
              type="button"
              data-testid="companies-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={retry}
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
        <div className="modules-header-bar">
          <h1 data-testid="companies-heading" className="modules-title">
            Organisaties
          </h1>

          <input
            type="search"
            data-testid="companies-search-input"
            aria-label="Zoek organisatie"
            placeholder="Zoek organisatie..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="modules-search-input cms-accounts-search"
          />
        </div>

        <section aria-label="Organisaties overzicht" data-testid="companies-list">
          {companies.length === 0 ? (
            <div className="cms-empty-card">
              <p className="modules-empty">Er zijn nog geen organisaties.</p>
            </div>
          ) : visibleCompanies.length === 0 ? (
            <div className="cms-empty-card">
              <p className="modules-empty">Geen organisaties gevonden.</p>
              <button
                type="button"
                data-testid="companies-clear-search-button"
                className="modules-action-button modules-action-button--outline"
                onClick={() => setSearchQuery('')}
              >
                Zoekopdracht wissen
              </button>
            </div>
          ) : (
            <ul className="cms-card-list">
              {visibleCompanies.map((company) => (
                <CmsCompanyCard key={company.uuid} company={company} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
