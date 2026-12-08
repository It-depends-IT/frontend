import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { readReplayState } from '../services/caseReplay';
import {
  CaseProgressStatus,
  CourseCase,
  CourseModule,
  getModule,
  listModuleCases,
  mapCoursesError,
  readLastOpenedCaseId,
  saveLastOpenedCaseId,
} from '../services/coursesService';

const CASES_PER_PAGE = 6;
const TARGET_INWERKEN_COUNT = 6;
const TARGET_VERDIEPING_COUNT = 3;

type CaseCategory = 'inwerken' | 'verdieping';
type CaseCategoryFilter = 'all' | CaseCategory;

type DisplayCaseItem = {
  id: string;
  title: string;
  estimatedStudyTime: number | null;
  category: CaseCategory;
  status: CaseProgressStatus;
  startedAt: string | null;
  isDraft: boolean;
};

type DraftCaseTemplate = {
  id: string;
  title: string;
  estimatedStudyTime: number;
  category: CaseCategory;
};

const DRAFT_CASES: DraftCaseTemplate[] = [
  {
    id: 'draft-case-observaties',
    title: 'Observaties bij de pasgeborene',
    estimatedStudyTime: 10,
    category: 'inwerken',
  },
  {
    id: 'draft-case-overdracht',
    title: 'Overdracht aan een collega',
    estimatedStudyTime: 10,
    category: 'inwerken',
  },
  {
    id: 'draft-case-zorgen-ouders',
    title: 'Zorgen van ouders bespreken',
    estimatedStudyTime: 10,
    category: 'inwerken',
  },
  {
    id: 'draft-case-controles-sectio',
    title: 'Controles na een sectio',
    estimatedStudyTime: 10,
    category: 'inwerken',
  },
  {
    id: 'draft-case-infectiesignalen',
    title: 'Signalen van infectie herkennen',
    estimatedStudyTime: 10,
    category: 'inwerken',
  },
  {
    id: 'draft-case-voeden',
    title: 'Voeden en begeleiden',
    estimatedStudyTime: 10,
    category: 'verdieping',
  },
  {
    id: 'draft-case-reflecteren',
    title: 'Reflecteren na een dienst',
    estimatedStudyTime: 10,
    category: 'verdieping',
  },
  {
    id: 'draft-case-gesprek-ouders',
    title: 'Gesprek bij onrustige ouders',
    estimatedStudyTime: 10,
    category: 'verdieping',
  },
];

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
    case 'COMPLETED':
      return 'Opnieuw oefenen';
    default:
      return 'Start casus';
  }
}

function isKraamafdelingModule(moduleData: CourseModule | null): boolean {
  return (moduleData?.title ?? '').trim().toLowerCase() === 'inwerken kraamafdeling';
}

function isPrimaryAction(status: CaseProgressStatus): boolean {
  return status === 'DOING' || status === 'EXTENDED' || status === 'FAILED';
}

function toDisplayItem(item: CourseCase, moduleId?: string): DisplayCaseItem {
  const isReplaying =
    Boolean(moduleId) &&
    item.progress.status === 'COMPLETED' &&
    readReplayState(moduleId as string, item.uuid) !== null;

  return {
    id: item.uuid,
    title: item.name?.trim() || 'Naamloze casus',
    estimatedStudyTime: item.estimated_study_time,
    category: 'inwerken',
    status: isReplaying ? 'DOING' : item.progress.status,
    startedAt: item.progress.started_at,
    isDraft: false,
  };
}

export function ModuleOverviewScreen() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [cases, setCases] = useState<CourseCase[]>([]);
  const [lastOpenedCaseId, setLastOpenedCaseId] = useState<string | null>(() =>
    moduleId ? readLastOpenedCaseId(moduleId) : null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<CaseCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setLastOpenedCaseId(moduleId ? readLastOpenedCaseId(moduleId) : null);
  }, [moduleId]);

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

  const allDisplayCases = useMemo<DisplayCaseItem[]>(() => {
    const realItems = cases.map((item) => toDisplayItem(item, moduleId));

    if (!isKraamafdelingModule(moduleData)) {
      return realItems;
    }

    const existingTitles = new Set(realItems.map((item) => item.title.toLowerCase()));
    const realInwerkenCount = realItems.filter((item) => item.category === 'inwerken').length;
    const realVerdiepingCount = realItems.filter((item) => item.category === 'verdieping').length;

    const neededInwerken = Math.max(0, TARGET_INWERKEN_COUNT - realInwerkenCount);
    const neededVerdieping = Math.max(0, TARGET_VERDIEPING_COUNT - realVerdiepingCount);

    const draftInwerken = DRAFT_CASES.filter(
      (item) => item.category === 'inwerken' && !existingTitles.has(item.title.toLowerCase()),
    )
      .slice(0, neededInwerken)
      .map<DisplayCaseItem>((draft) => ({
        id: draft.id,
        title: draft.title,
        estimatedStudyTime: draft.estimatedStudyTime,
        category: draft.category,
        status: 'NOT_STARTED',
        startedAt: null,
        isDraft: true,
      }));

    const draftVerdieping = DRAFT_CASES.filter(
      (item) => item.category === 'verdieping' && !existingTitles.has(item.title.toLowerCase()),
    )
      .slice(0, neededVerdieping)
      .map<DisplayCaseItem>((draft) => ({
        id: draft.id,
        title: draft.title,
        estimatedStudyTime: draft.estimatedStudyTime,
        category: draft.category,
        status: 'NOT_STARTED',
        startedAt: null,
        isDraft: true,
      }));

    return [...realItems, ...draftInwerken, ...draftVerdieping];
  }, [cases, moduleData, moduleId]);

  const shortcutBanner = useMemo(() => {
    if (allDisplayCases.length === 0) {
      return null;
    }

    const realItems = allDisplayCases.filter((item) => !item.isDraft);

    if (lastOpenedCaseId) {
      const lastOpened = realItems.find(
        (item) => item.id === lastOpenedCaseId && item.status !== 'COMPLETED',
      );
      if (lastOpened) {
        return {
          mode: 'resume' as const,
          item: lastOpened,
          prefix: 'Verder met:',
          buttonLabel: lastOpened.status === 'FAILED' ? 'Opnieuw oefenen' : 'Hervatten',
        };
      }
    }

    const activeCases = realItems.filter(
      (item) => item.status === 'DOING' || item.status === 'EXTENDED',
    );
    if (activeCases.length > 0) {
      const mostRecentActive = [...activeCases].sort((a, b) =>
        (b.startedAt ?? '').localeCompare(a.startedAt ?? ''),
      )[0];
      return {
        mode: 'resume' as const,
        item: mostRecentActive,
        prefix: 'Verder met:',
        buttonLabel: 'Hervatten',
      };
    }

    const suggested =
      realItems.find((item) => item.status !== 'COMPLETED') ??
      allDisplayCases.find((item) => item.status !== 'COMPLETED');
    if (!suggested) {
      return null;
    }

    return {
      mode: 'suggest' as const,
      item: suggested,
      prefix: 'Starten met:',
      buttonLabel: suggested.status === 'FAILED' ? 'Opnieuw oefenen' : 'Start casus',
    };
  }, [allDisplayCases, lastOpenedCaseId]);

  const counts = useMemo(() => {
    let inwerken = 0;
    let verdieping = 0;

    for (const item of allDisplayCases) {
      if (item.category === 'verdieping') {
        verdieping += 1;
      } else {
        inwerken += 1;
      }
    }

    return { all: allDisplayCases.length, inwerken, verdieping };
  }, [allDisplayCases]);

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allDisplayCases.filter((item) => {
      if (activeFilter !== 'all' && item.category !== activeFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      return item.title.toLowerCase().includes(query);
    });
  }, [allDisplayCases, activeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / CASES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleCases = filteredCases.slice(
    (safePage - 1) * CASES_PER_PAGE,
    safePage * CASES_PER_PAGE,
  );

  function handleFilterChange(nextFilter: CaseCategoryFilter) {
    setActiveFilter(nextFilter);
    setCurrentPage(1);
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setCurrentPage(1);
  }

  function handleOpenCase(item: DisplayCaseItem) {
    if (item.isDraft || !moduleId) {
      return;
    }
    saveLastOpenedCaseId(moduleId, item.id);
    setLastOpenedCaseId(item.id);
    navigate(`/modules/${moduleId}/cases/${item.id}`);
  }

  function handleHelpClick() {
    setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.');
  }

  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  const headerTitle = moduleData?.title?.trim() || 'Mijn casussen';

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
            Jouw oefencasussen
          </h1>
          <p className="overview-subtitle">
            Oefen in je eigen tempo. De tijden zijn een schatting.
          </p>
          <div className="overview-category-legend">
            <p className="overview-legend-line">
              <strong className="overview-legend-label">Inwerken:</strong> onderdeel van je
              inwerkprogramma.
            </p>
            <p className="overview-legend-line">
              <strong className="overview-legend-label">Verdieping:</strong> extra casussen, naar
              eigen keuze.
            </p>
          </div>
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
            {shortcutBanner ? (
              <section
                data-testid="resume-banner"
                className="overview-resume-banner"
                aria-label="Snelkoppeling casus"
              >
                <p className="overview-resume-text">
                  {shortcutBanner.prefix} {shortcutBanner.item.title}
                </p>
                <button
                  type="button"
                  data-testid="resume-banner-button"
                  onClick={() => handleOpenCase(shortcutBanner.item)}
                  className="overview-resume-button"
                >
                  {shortcutBanner.buttonLabel}
                </button>
              </section>
            ) : null}

            <section className="overview-catalogue" aria-label="Oefencasussen">
              <div className="overview-toolbar">
                <div className="overview-filters" role="group" aria-label="Filter op categorie">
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
                    data-testid="filter-inwerken-button"
                    aria-pressed={activeFilter === 'inwerken'}
                    onClick={() => handleFilterChange('inwerken')}
                    className={
                      activeFilter === 'inwerken'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Inwerken ({counts.inwerken})
                  </button>
                  <button
                    type="button"
                    data-testid="filter-verdieping-button"
                    aria-pressed={activeFilter === 'verdieping'}
                    onClick={() => handleFilterChange('verdieping')}
                    className={
                      activeFilter === 'verdieping'
                        ? 'overview-filter-button overview-filter-button--active'
                        : 'overview-filter-button'
                    }
                  >
                    Verdieping ({counts.verdieping})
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
                    const primary = isPrimaryAction(caseItem.status);
                    return (
                      <article
                        key={caseItem.id}
                        data-testid={`case-card-${caseItem.id}`}
                        className="overview-card"
                      >
                        <div className="overview-card-content">
                          <div className="overview-card-meta">
                            <span
                              className={
                                caseItem.category === 'verdieping'
                                  ? 'overview-badge overview-badge--verdieping'
                                  : 'overview-badge overview-badge--default'
                              }
                            >
                              {caseItem.category === 'verdieping' ? 'Verdieping' : 'Inwerken'}
                            </span>
                            <span className={getStatusClassName(caseItem.status)}>
                              {getStatusLabel(caseItem.status)}
                            </span>
                          </div>

                          <h2 className="overview-card-title">{caseItem.title}</h2>

                          {caseItem.estimatedStudyTime !== null ? (
                            <p className="overview-card-time">
                              Geschatte tijd: {caseItem.estimatedStudyTime} min
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          data-testid={`case-action-${caseItem.id}`}
                          onClick={caseItem.isDraft ? undefined : () => handleOpenCase(caseItem)}
                          className={
                            primary
                              ? 'overview-card-action overview-card-action--primary'
                              : 'overview-card-action'
                          }
                        >
                          {getActionLabel(caseItem.status)}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div data-testid="cases-empty" className="overview-empty">
                  <p className="overview-empty-text">
                    Geen casussen gevonden voor deze filter of zoekopdracht.
                  </p>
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
