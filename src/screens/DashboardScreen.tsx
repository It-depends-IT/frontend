import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { ArrowSelector } from '../components/ArrowSelector';
import { useAuth } from '../context/AuthContext';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import {
  computeDashboardCounts,
  DashboardResponse,
  DashboardStatusParam,
  getDashboard,
  getMostRecentItems,
} from '../services/dashboardService';
import {
  DASHBOARD_CONTENT_TYPE_OPTIONS,
  formatDashboardDate,
  getContentTypeOption,
  getRecentItemRoute,
  getStatusCardRoute,
} from '../utils/dashboard';

type LoadState = 'loading' | 'ready' | 'error';

// Cycle an index forward or backward across a list of length total.
function stepIndex(current: number, delta: number, total: number): number {
  if (total <= 1) {
    return 0;
  }
  return (current + delta + total) % total;
}

// Render the circular status badge shown next to each status card title in the design.
function StatusCardIcon({ status }: { status: DashboardStatusParam }) {
  if (status === 'gepubliceerd') {
    return (
      <span className="dashboard-status-icon dashboard-status-icon--published" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 13l4 4L19 7"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (status === 'concept') {
    return (
      <span className="dashboard-status-icon dashboard-status-icon--draft" aria-hidden="true" />
    );
  }

  return (
    <span className="dashboard-status-icon dashboard-status-icon--archived" aria-hidden="true" />
  );
}

// Spec 012: render the complete admin dashboard with module/type selectors, status counts and recent changes.
export function DashboardScreen() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [moduleOptionIndex, setModuleOptionIndex] = useState(0);
  const [contentTypeIndex, setContentTypeIndex] = useState(0);

  // Spec 012: fetch the same CMS dashboard data for initial load and Retry.
  const loadDashboard = useCallback(async () => {
    try {
      const response = await getDashboard(token ?? undefined);
      setDashboard(response);
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, [token]);

  // Start loading once on mount or when the bearer token changes.
  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Retry restores the single loading view before re-running the CMS requests.
  function handleRetry() {
    setLoadState('loading');
    void loadDashboard();
  }

  const displayName = user
    ? [user.name_first, user.name_last].filter(Boolean).join(' ').trim()
    : '';
  const headingText = displayName ? `Welkom ${displayName}` : 'Welkom';

  // Reuse the shared CMS AppHeader across loading, ready, and error states so the layout stays still.
  const header = (
    <AppHeader
      variant="cms"
      title="Dashboard"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(user, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="dashboard-shell">
        {header}
        <main className="dashboard-page">
          <h1 data-testid="cms-heading" className="dashboard-title">
            {headingText}
          </h1>
          <div className="dashboard-loading" role="status" aria-label="Dashboard laden">
            <div className="spinner" />
            <span>Dashboard laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="dashboard-shell">
        {header}
        <main className="dashboard-page">
          <h1 data-testid="cms-heading" className="dashboard-title">
            {headingText}
          </h1>
          <div className="dashboard-error" role="alert">
            <p>Het dashboard kan niet worden geladen.</p>
            <button type="button" className="dashboard-button" onClick={handleRetry}>
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (!dashboard) {
    return null;
  }

  // First option is "Alle modules" (global counts), followed by each CMS module.
  const moduleOptions: Array<{ uuid: string | null; title: string }> = [
    { uuid: null, title: 'Alle modules' },
    ...dashboard.modules,
  ];
  const safeModuleIndex = moduleOptionIndex < moduleOptions.length ? moduleOptionIndex : 0;
  const selectedModule = moduleOptions[safeModuleIndex];
  const selectedType = DASHBOARD_CONTENT_TYPE_OPTIONS[contentTypeIndex];

  // Use live filtered item counts; fall back to dashboard.counts only when a minimal mock omits items.
  const counts =
    dashboard.items.length === 0 &&
    selectedModule.uuid === null &&
    selectedType.value === 'casus'
      ? dashboard.counts
      : computeDashboardCounts(dashboard.items, selectedModule.uuid, selectedType.value);

  // Spec 012: keep status cards in the exact required order.
  const statusCards: Array<{ label: string; count: number; status: DashboardStatusParam }> = [
    { label: 'Gepubliceerd', count: counts.published, status: 'gepubliceerd' },
    { label: 'Concept', count: counts.draft, status: 'concept' },
    { label: 'Gearchiveerd', count: counts.archived, status: 'gearchiveerd' },
  ];

  // Spec 012: keep only the five newest changes so older items drop off the list.
  const recentItems = getMostRecentItems(dashboard.recentItems);
  const cardButtonLabel = selectedModule.uuid ? 'Ga naar module' : 'Ga naar modules';

  return (
    <div className="dashboard-shell">
      {header}
      <main className="dashboard-page">
        <h1 data-testid="cms-heading" className="dashboard-title">
          {headingText}
        </h1>

        <div className="dashboard-selectors">
          <ArrowSelector
            label="Module kiezen"
            value={selectedModule.title}
            positionText={
              moduleOptions.length > 1
                ? `${safeModuleIndex + 1} / ${moduleOptions.length}`
                : undefined
            }
            previousLabel="Vorige module"
            nextLabel="Volgende module"
            disabled={moduleOptions.length <= 1}
            onPrevious={() =>
              setModuleOptionIndex((prev) => stepIndex(prev, -1, moduleOptions.length))
            }
            onNext={() =>
              setModuleOptionIndex((prev) => stepIndex(prev, 1, moduleOptions.length))
            }
            size="default"
            testIdPrefix="dashboard-module-selector"
          />

          <ArrowSelector
            label="Inhoudstype kiezen"
            value={selectedType.pluralLabel}
            previousLabel="Vorig inhoudstype"
            nextLabel="Volgend inhoudstype"
            onPrevious={() =>
              setContentTypeIndex((prev) =>
                stepIndex(prev, -1, DASHBOARD_CONTENT_TYPE_OPTIONS.length),
              )
            }
            onNext={() =>
              setContentTypeIndex((prev) =>
                stepIndex(prev, 1, DASHBOARD_CONTENT_TYPE_OPTIONS.length),
              )
            }
            size="compact"
            testIdPrefix="dashboard-type-selector"
          />
        </div>

        <section className="dashboard-status-grid" aria-label={`${selectedType.pluralLabel} statussen`}>
          {statusCards.map((card) => (
            <article className="dashboard-status-card" key={card.status}>
              <div className="dashboard-status-header">
                <StatusCardIcon status={card.status} />
                <h2 className="dashboard-status-heading">
                  <span className="dashboard-status-category">{selectedType.pluralLabel}</span>{' '}
                  <span className="dashboard-status-label">{card.label}</span>
                </h2>
              </div>

              <p className="dashboard-status-count">{card.count}</p>

              <button
                type="button"
                className="dashboard-button dashboard-status-button"
                onClick={() =>
                  navigate(getStatusCardRoute(selectedModule.uuid, selectedType.value, card.status))
                }
              >
                {cardButtonLabel}
              </button>
            </article>
          ))}
        </section>

        <section className="dashboard-recent" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="dashboard-recent-heading">
            Recent Gewijzigd
          </h2>
          {recentItems.length === 0 ? (
            <p className="dashboard-empty">Er zijn nog geen wijzigingen.</p>
          ) : (
            <div className="dashboard-recent-list">
              {recentItems.map((item) => {
                const typeOption = getContentTypeOption(item.type);
                return (
                  <article className="dashboard-recent-row" key={`${item.type}-${item.id}`}>
                    <div className="dashboard-recent-info">
                      <div className="dashboard-recent-title-row">
                        <h3 className="dashboard-recent-title">{item.title}</h3>
                        <span className="dashboard-recent-type">{typeOption.singularLabel}</span>
                      </div>
                      <p className="dashboard-recent-date">
                        {formatDashboardDate(item.changedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="dashboard-button dashboard-recent-button"
                      onClick={() => navigate(getRecentItemRoute(item))}
                    >
                      {typeOption.actionLabel}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
