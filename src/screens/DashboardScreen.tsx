import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import {
  DashboardResponse,
  getDashboard,
  getMostRecentItems,
} from '../services/dashboardService';

type LoadState = 'loading' | 'ready' | 'error';
type StatusCardKey = 'gepubliceerd' | 'concept' | 'gearchiveerd';

// Spec 012: format calendar dates as Vandaag, Gisteren, dd-mm-yyyy, or Datum onbekend when omitted by the CMS API.
function formatChangedDate(changedAt: string | null): string {
  if (!changedAt) {
    return 'Datum onbekend';
  }

  const changedDate = new Date(changedAt);
  if (Number.isNaN(changedDate.getTime())) {
    return changedAt;
  }

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const changedStart = new Date(
    changedDate.getFullYear(),
    changedDate.getMonth(),
    changedDate.getDate(),
  );
  const differenceInDays = Math.round(
    (todayStart.getTime() - changedStart.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (differenceInDays === 0) {
    return 'Vandaag';
  }
  if (differenceInDays === 1) {
    return 'Gisteren';
  }

  const day = String(changedDate.getDate()).padStart(2, '0');
  const month = String(changedDate.getMonth() + 1).padStart(2, '0');
  return `${day}-${month}-${changedDate.getFullYear()}`;
}

// Render the circular status badge shown next to each status card title in the design.
function StatusCardIcon({ status }: { status: StatusCardKey }) {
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

// Spec 012: render the complete admin dashboard with shared CMS header, status counts and recent changes.
export function DashboardScreen() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');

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
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="dashboard-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="dashboard-page">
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
        <main id="main-content" tabIndex={-1} className="dashboard-page">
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

  // Spec 012: keep status cards in the exact required order.
  const statusCards: Array<{ label: string; count: number; status: StatusCardKey }> = [
    { label: 'Gepubliceerd', count: dashboard.counts.published, status: 'gepubliceerd' },
    { label: 'Concept', count: dashboard.counts.draft, status: 'concept' },
    { label: 'Gearchiveerd', count: dashboard.counts.archived, status: 'gearchiveerd' },
  ];

  // Spec 012: keep only the five newest changes so older items drop off the list.
  const recentItems = getMostRecentItems(dashboard.recentItems);

  return (
    <div className="dashboard-shell">
      {header}
      <main id="main-content" tabIndex={-1} className="dashboard-page">
        <h1 data-testid="cms-heading" className="dashboard-title">
          {headingText}
        </h1>

        <section className="dashboard-status-grid" aria-label="Casusstatussen">
          {statusCards.map((card) => (
            <article className="dashboard-status-card" key={card.status}>
              <div className="dashboard-status-header">
                <StatusCardIcon status={card.status} />
                <h2 className="dashboard-status-heading">
                  <span className="dashboard-status-category">Casussen</span>{' '}
                  <span className="dashboard-status-label">{card.label}</span>
                </h2>
              </div>

              <p className="dashboard-status-count">{card.count}</p>

              <button
                type="button"
                className="dashboard-button dashboard-status-button"
                onClick={() => navigate(`/modules?status=${card.status}`)}
              >
                Ga naar modules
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
              {recentItems.map((item) => (
                <article className="dashboard-recent-row" key={`${item.type}-${item.id}`}>
                  <div className="dashboard-recent-info">
                    <div className="dashboard-recent-title-row">
                      <h3 className="dashboard-recent-title">{item.title}</h3>
                      <span className="dashboard-recent-type">
                        {item.type === 'casus' ? 'Casus' : 'Theorie'}
                      </span>
                    </div>
                    <p className="dashboard-recent-date">{formatChangedDate(item.changedAt)}</p>
                  </div>
                  <button
                    type="button"
                    className="dashboard-button dashboard-recent-button"
                    onClick={() =>
                      navigate(
                        item.type === 'casus'
                          ? `/modules/casus/${item.id}`
                          : `/modules/theorie/${item.id}`,
                      )
                    }
                  >
                    {item.type === 'casus' ? 'Bekijk Casus' : 'Bekijk Theorie'}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
