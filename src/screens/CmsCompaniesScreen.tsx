import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsCompanyCard } from '../components/CmsCompanyCard';
import { useAuth } from '../context/AuthContext';
import { CmsCompanyDto, getCmsCompanies } from '../services/cmsCompaniesService';
import { filterCmsCompanies } from '../utils/cmsCompanies';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';

type LoadState = 'loading' | 'ready' | 'error';

// General-admin organizations overview screen at /cms/companies mirroring Figma Accounts card style (spec 26)
export function CmsCompaniesScreen() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [companies, setCompanies] = useState<CmsCompanyDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [retryTick, setRetryTick] = useState(0);

  // Fetch all organizations on mount and retry with race-safe cancellation
  useEffect(() => {
    let cancelled = false;
    setLoadState('loading');

    async function loadCompanies() {
      try {
        const fetched = await getCmsCompanies(token ?? undefined);
        if (cancelled) {
          return;
        }
        setCompanies(fetched);
        setLoadState('ready');
      } catch {
        if (cancelled) {
          return;
        }
        setLoadState('error');
      }
    }

    void loadCompanies();
    return () => {
      cancelled = true;
    };
  }, [token, retryTick]);

  const visibleCompanies = useMemo(
    () => filterCmsCompanies(companies, searchQuery),
    [companies, searchQuery],
  );

  const companiesNavProps = getCmsCompaniesNavProps(user, navigate);

  const header = (
    <AppHeader
      variant="cms"
      title="Organisaties"
      activeSection="companies"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...companiesNavProps}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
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

  if (loadState === 'error') {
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
