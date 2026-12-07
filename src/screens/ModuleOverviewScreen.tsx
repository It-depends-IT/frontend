import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { richTextToPlainText } from '../utils/richText';
import {
  CaseProgressStatus,
  CourseCase,
  CourseModule,
  getModule,
  listModuleCases,
  mapCoursesError,
} from '../services/coursesService';

const CASES_PER_PAGE = 6;

type CaseStatusFilter = 'all' | 'not_started' | 'in_progress' | 'completed';

function isInProgressStatus(status: CaseProgressStatus): boolean {
  return status === 'DOING' || status === 'EXTENDED' || status === 'FAILED';
}

function getStatusLabel(status: CaseProgressStatus): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return 'Gestart';
    case 'COMPLETED':
      return 'Afgerond';
    case 'FAILED':
      return 'Opnieuw proberen';
    default:
      return 'Nog niet gestart';
  }
}

function getStatusClassName(status: CaseProgressStatus): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return 'overview-card-status overview-card-status--active';
    case 'COMPLETED':
      return 'overview-card-status overview-card-status--completed';
    case 'FAILED':
      return 'overview-card-status overview-card-status--failed';
    default:
      return 'overview-card-status';
  }
}

function getActionLabel(status: CaseProgressStatus): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return 'Hervatten';
    case 'FAILED':
      return 'Opnieuw oefenen';
    case 'COMPLETED':
      return 'Bekijk afronding';
    default:
      return 'Start casus';
  }
}

function isPrimaryAction(status: CaseProgressStatus): boolean {
  return status === 'DOING' || status === 'EXTENDED' || status === 'FAILED';
}

export function ModuleOverviewScreen() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [cases, setCases] = useState<CourseCase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<CaseStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const loadModuleOverview = useCallback(async () => {
    if (!token || !moduleId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [fetchedModule, fetchedCases] = await Promise.all([
        getModule(token, moduleId),
        listModuleCases(token, moduleId),
      ]);
      setModuleData(fetchedModule);
      setCases(fetchedCases.filter((item) => item.type === 'CASE'));
    } catch (err) {
      setErrorMessage(mapCoursesError(err));
    } finally {
      setIsLoading(false);
    }
  }, [token, moduleId]);

  useEffect(() => {
    void loadModuleOverview();
  }, [loadModuleOverview]);

  const resumeCase = useMemo(
    () =>
      cases.find(
        (item) => item.progress.status === 'DOING' || item.progress.status === 'EXTENDED',
      ) ?? null,
    [cases],
  );

  const counts = useMemo(() => {
    let notStarted = 0;
    let inProgress = 0;
    let completed = 0;

    for (const item of cases) {
      if (item.progress.status === 'COMPLETED') {
        completed += 1;
      } else if (isInProgressStatus(item.progress.status)) {
        inProgress += 1;
      } else {
        notStarted += 1;
      }
    }

    return { all: cases.length, notStarted, inProgress, completed };
  }, [cases]);

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return cases.filter((item) => {
      if (activeFilter === 'not_started' && item.progress.status !== 'NOT_STARTED') {
        return false;
      }
      if (activeFilter === 'in_progress' && !isInProgressStatus(item.progress.status)) {
        return false;
      }
      if (activeFilter === 'completed' && item.progress.status !== 'COMPLETED') {
        return false;
      }

      if (!query) {
        return true;
      }

      const title = (item.name ?? '').toLowerCase();
      const description = richTextToPlainText(item.description).toLowerCase();
      return title.includes(query) || description.includes(query);
    });
  }, [cases, activeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / CASES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleCases = filteredCases.slice(
    (safePage - 1) * CASES_PER_PAGE,
    safePage * CASES_PER_PAGE,
  );

  function handleFilterChange(nextFilter: CaseStatusFilter) {
    setActiveFilter(nextFilter);
    setCurrentPage(1);
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setCurrentPage(1);
  }

  function handleHelpClick() {
    setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.');
  }

  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  const headerTitle = moduleData?.title?.trim() || 'Oefencasussen';

  return (
    <div className="overview-page">
      <AppHeader
        variant="nurse"
        title={headerTitle}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main className="overview-main">
        <button
          type="button"
          data-testid="back-to-modules-button"
          onClick={() => navigate('/modules')}
          className="menu-back-button"
        >
          ← Terug naar modules
        </button>

        <div className="overview-heading">
          <h1 data-testid="module-overview-heading" className="overview-title">
            {moduleData?.title?.trim() || 'Jouw oefencasussen'}
          </h1>
          <p className="overview-subtitle">
            {moduleData?.description?.trim()
              ? `${moduleData.description.trim()} — oefen in je eigen tempo. De tijden zijn een schatting.`
              : 'Oefen in je eigen tempo. De tijden zijn een schatting.'}
          </p>
        </div>

        {infoMessage ? (
          <div data-testid="overview-info" role="status" className="alert-info overview-alert">
            {infoMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div data-testid="overview-loading" className="overview-empty" role="status" aria-label="Casussen laden">
            <div className="spinner" />
            <p className="overview-empty-text">Oefencasussen laden…</p>
          </div>
        ) : errorMessage ? (
          <div data-testid="overview-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage}
            </div>
            <button
              type="button"
              data-testid="overview-retry-button"
              onClick={() => void loadModuleOverview()}
              className="overview-filter-button"
            >
              Opnieuw proberen
            </button>
          </div>
        ) : (
          <>
            {resumeCase && moduleId ? (
              <section data-testid="resume-banner" className="overview-resume-banner" aria-label="Verdergaan met casus">
                <p className="overview-resume-text">
                  Verder met: {resumeCase.name?.trim() || 'Oefencasus'}
                </p>
                <button
                  type="button"
                  data-testid="resume-banner-button"
                  onClick={() => navigate(`/modules/${moduleId}/cases/${resumeCase.uuid}`)}
                  className="overview-resume-button"
                >
                  Hervatten
                </button>
              </section>
            ) : null}

            <section className="overview-catalogue" aria-label="Oefencasussen">
              <div className="overview-toolbar">
                <div className="overview-filters" role="group" aria-label="Filter op voortgang">
                  <button
                    type="button"
                    data-testid="filter-all-button"
                    aria-pressed={activeFilter === 'all'}
                    onClick={() => handleFilterChange('all')}
                    className={
                      activeFilter === 'all'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Alle ({counts.all})
                  </button>
                  <button
                    type="button"
                    data-testid="filter-not-started-button"
                    aria-pressed={activeFilter === 'not_started'}
                    onClick={() => handleFilterChange('not_started')}
                    className={
                      activeFilter === 'not_started'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Nog niet gestart ({counts.notStarted})
                  </button>
                  <button
                    type="button"
                    data-testid="filter-in-progress-button"
                    aria-pressed={activeFilter === 'in_progress'}
                    onClick={() => handleFilterChange('in_progress')}
                    className={
                      activeFilter === 'in_progress'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Gestart ({counts.inProgress})
                  </button>
                  <button
                    type="button"
                    data-testid="filter-completed-button"
                    aria-pressed={activeFilter === 'completed'}
                    onClick={() => handleFilterChange('completed')}
                    className={
                      activeFilter === 'completed'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Afgerond ({counts.completed})
                  </button>
                  <span data-testid="cases-count" className="overview-count">
                    {visibleCases.length} van {filteredCases.length}{' '}
                    {filteredCases.length === 1 ? 'casus' : 'casussen'}
                  </span>
                </div>

                <div className="overview-search">
                  <input
                    type="search"
                    data-testid="cases-search-input"
                    aria-label="Zoek op casusnaam"
                    placeholder="Zoek op casusnaam…"
                    value={searchQuery}
                    onChange={(event) => handleSearchChange(event.target.value)}
                    className="overview-search-input"
                  />
                </div>
              </div>

              {visibleCases.length > 0 ? (
                <div data-testid="cases-grid" className="overview-grid">
                  {visibleCases.map((caseItem) => {
                    const status = caseItem.progress.status;
                    const primary = isPrimaryAction(status);
                    return (
                      <article
                        key={caseItem.uuid}
                        data-testid={`case-card-${caseItem.uuid}`}
                        className="overview-card"
                      >
                        <div className="overview-card-content">
                          <div className="overview-card-meta">
                            <span className="overview-badge overview-badge--default">
                              Oefencasus
                            </span>
                            <span className={getStatusClassName(status)}>
                              {getStatusLabel(status)}
                            </span>
                          </div>

                          <h2 className="overview-card-title">
                            {caseItem.name?.trim() || 'Naamloze casus'}
                          </h2>

                          {richTextToPlainText(caseItem.description) ? (
                            <p className="overview-card-description">
                              {richTextToPlainText(caseItem.description)}
                            </p>
                          ) : null}

                          {caseItem.estimated_study_time !== null ? (
                            <p className="overview-card-time">
                              Geschatte tijd: {caseItem.estimated_study_time} min
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          data-testid={`case-action-${caseItem.uuid}`}
                          onClick={() => navigate(`/modules/${moduleId}/cases/${caseItem.uuid}`)}
                          className={
                            primary
                              ? 'overview-card-action overview-card-action--primary'
                              : 'overview-card-action'
                          }
                        >
                          {getActionLabel(status)}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div data-testid="cases-empty" className="overview-empty">
                  <p className="overview-empty-text">
                    {cases.length === 0
                      ? 'Er zijn nog geen oefencasussen in deze module.'
                      : 'Geen casussen gevonden voor deze filter of zoekopdracht.'}
                  </p>
                  {cases.length > 0 ? (
                    <button
                      type="button"
                      data-testid="clear-cases-filter-button"
                      onClick={() => {
                        setActiveFilter('all');
                        setSearchQuery('');
                        setCurrentPage(1);
                      }}
                      className="overview-filter-button"
                    >
                      Filters wissen
                    </button>
                  ) : null}
                </div>
              )}

              {totalPages > 1 ? (
                <nav className="overview-pagination" aria-label="Paginering casussen">
                  <button
                    type="button"
                    data-testid="pagination-prev"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    className="overview-page-button"
                  >
                    Vorige
                  </button>

                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      data-testid={`pagination-page-${pageNumber}`}
                      aria-current={safePage === pageNumber ? 'page' : undefined}
                      onClick={() => setCurrentPage(pageNumber)}
                      className={
                        safePage === pageNumber
                          ? 'overview-page-button overview-page-button--active'
                          : 'overview-page-button'
                      }
                    >
                      {pageNumber}
                    </button>
                  ))}

                  <button
                    type="button"
                    data-testid="pagination-next"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                    className="overview-page-button"
                  >
                    Volgende
                  </button>
                </nav>
              ) : null}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
