import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { AppLanguage, translate } from '../i18n/translations';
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
import { richTextToPlainText } from '../utils/richText';

const CASES_PER_PAGE = 6;

type CaseCategory = 'inwerken' | 'verdieping';
type CaseCategoryFilter = 'all' | CaseCategory;

type DisplayCaseItem = {
  id: string;
  title: string;
  description: string;
  estimatedStudyTime: number | null;
  category: CaseCategory;
  status: CaseProgressStatus;
  startedAt: string | null;
};

function getStatusLabel(status: CaseProgressStatus, language: AppLanguage): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return translate(language, 'moduleOverview.statusStarted');
    case 'COMPLETED':
      return translate(language, 'moduleOverview.statusCompleted');
    case 'FAILED':
      return translate(language, 'moduleOverview.statusRetry');
    default:
      return translate(language, 'moduleOverview.statusNotStarted');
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

function getActionLabel(status: CaseProgressStatus, language: AppLanguage): string {
  switch (status) {
    case 'DOING':
    case 'EXTENDED':
      return translate(language, 'moduleOverview.actionResume');
    case 'FAILED':
    case 'COMPLETED':
      return translate(language, 'moduleOverview.actionPracticeAgain');
    default:
      return translate(language, 'moduleOverview.actionStart');
  }
}

function isPrimaryAction(status: CaseProgressStatus): boolean {
  return status === 'DOING' || status === 'EXTENDED' || status === 'FAILED';
}

function toDisplayItem(item: CourseCase, language: AppLanguage): DisplayCaseItem {
  return {
    id: item.uuid,
    title: item.name?.trim() || translate(language, 'moduleOverview.fallbackCaseTitle'),
    description: richTextToPlainText(item.description),
    estimatedStudyTime: item.estimated_study_time,
    category: 'inwerken',
    status: item.progress.status,
    startedAt: item.progress.started_at,
  };
}

export function ModuleOverviewScreen() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [cases, setCases] = useState<CourseCase[]>([]);
  const [lastOpenedCaseId, setLastOpenedCaseId] = useState<string | null>(() =>
    moduleId ? readLastOpenedCaseId(moduleId) : null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const [activeFilter, setActiveFilter] = useState<CaseCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;

  useEffect(() => {
    setLastOpenedCaseId(moduleId ? readLastOpenedCaseId(moduleId) : null);
  }, [moduleId]);

  const loadModuleOverview = useCallback(async () => {
    if (!userId || !moduleId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const [fetchedModule, fetchedCases] = await Promise.all([
        getModule(moduleId),
        listModuleCases(moduleId),
      ]);
      setModuleData(fetchedModule);
      setCases(fetchedCases.filter((item) => item.type === 'CASE'));
    } catch (err) {
      setLoadError(err);
    } finally {
      setIsLoading(false);
    }
  }, [userId, moduleId]);

  useEffect(() => {
    void loadModuleOverview();
  }, [loadModuleOverview]);

  const allDisplayCases = useMemo<DisplayCaseItem[]>(
    () => cases.map((item) => toDisplayItem(item, language)),
    [cases, language],
  );

  const shortcutBanner = useMemo(() => {
    if (allDisplayCases.length === 0) {
      return null;
    }

    if (lastOpenedCaseId) {
      const lastOpened = allDisplayCases.find(
        (item) => item.id === lastOpenedCaseId && item.status !== 'COMPLETED',
      );
      if (lastOpened) {
        return {
          mode: 'resume' as const,
          item: lastOpened,
          prefix: t('moduleOverview.resumePrefix'),
          buttonLabel:
            lastOpened.status === 'FAILED'
              ? t('moduleOverview.actionPracticeAgain')
              : t('moduleOverview.actionResume'),
        };
      }
    }

    const activeCases = allDisplayCases.filter(
      (item) => item.status === 'DOING' || item.status === 'EXTENDED',
    );
    if (activeCases.length > 0) {
      const mostRecentActive = [...activeCases].sort((a, b) =>
        (b.startedAt ?? '').localeCompare(a.startedAt ?? ''),
      )[0];
      return {
        mode: 'resume' as const,
        item: mostRecentActive,
        prefix: t('moduleOverview.resumePrefix'),
        buttonLabel: t('moduleOverview.actionResume'),
      };
    }

    const suggested = allDisplayCases.find((item) => item.status !== 'COMPLETED');
    if (!suggested) {
      return null;
    }

    return {
      mode: 'suggest' as const,
      item: suggested,
      prefix: t('moduleOverview.startPrefix'),
      buttonLabel:
        suggested.status === 'FAILED'
          ? t('moduleOverview.actionPracticeAgain')
          : t('moduleOverview.actionStart'),
    };
  }, [allDisplayCases, lastOpenedCaseId, t]);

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

      return (
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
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
    if (!moduleId) {
      return;
    }
    saveLastOpenedCaseId(moduleId, item.id);
    setLastOpenedCaseId(item.id);
    navigate(`/modules/${moduleId}/cases/${item.id}`);
  }

  function handleHelpClick() {
    setShowHelpInfo(true);
  }

  function handleSettingsClick() {
    navigate('/instellingen');
  }

  const headerTitle = moduleData?.title?.trim() || t('moduleOverview.defaultHeaderTitle');

  return (
    <div className="overview-page">
      <AppHeader
        variant="nurse"
        title={headerTitle}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="overview-main">
        <button
          type="button"
          data-testid="back-to-modules-button"
          onClick={() => navigate('/modules')}
          className="menu-back-button"
        >
          {t('common.backToModules')}
        </button>

        <div className="overview-heading">
          <h1 data-testid="module-overview-heading" className="overview-title">
            {t('moduleOverview.heading')}
          </h1>
          <p className="overview-subtitle">{t('moduleOverview.subtitle')}</p>
          <div className="overview-category-legend">
            <p className="overview-legend-line">
              <strong className="overview-legend-label">
                {t('moduleOverview.legendOnboardingLabel')}
              </strong>{' '}
              {t('moduleOverview.legendOnboardingText')}
            </p>
            <p className="overview-legend-line">
              <strong className="overview-legend-label">
                {t('moduleOverview.legendInDepthLabel')}
              </strong>{' '}
              {t('moduleOverview.legendInDepthText')}
            </p>
          </div>
        </div>

        {showHelpInfo ? (
          <div data-testid="overview-info" role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid="overview-loading"
            className="overview-empty"
            role="status"
            aria-label={t('moduleOverview.loading')}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{t('moduleOverview.loadingText')}</p>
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
              {t('common.retry')}
            </button>
          </div>
        ) : (
          <>
            {shortcutBanner ? (
              <section
                data-testid="resume-banner"
                className="overview-resume-banner"
                aria-label={t('moduleOverview.resumeBannerAriaLabel')}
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

            <section className="overview-catalogue" aria-label={t('moduleOverview.catalogueAriaLabel')}>
              <div className="overview-toolbar">
                <div
                  className="overview-filters"
                  role="group"
                  aria-label={t('moduleOverview.filtersAriaLabel')}
                >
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
                    {t('common.allCount', { count: counts.all })}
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
                    {t('moduleOverview.onboardingCount', { count: counts.inwerken })}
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
                    {t('moduleOverview.inDepthCount', { count: counts.verdieping })}
                  </button>
                  <span data-testid="cases-count" className="overview-count">
                    {t(
                      filteredCases.length === 1
                        ? 'moduleOverview.countSingular'
                        : 'moduleOverview.countPlural',
                      { visible: visibleCases.length, total: filteredCases.length },
                    )}
                  </span>
                </div>

                <div className="overview-search">
                  <input
                    type="search"
                    data-testid="cases-search-input"
                    aria-label={t('moduleOverview.searchLabel')}
                    placeholder={t('moduleOverview.searchPlaceholder')}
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
                              {caseItem.category === 'verdieping'
                                ? t('moduleOverview.categoryInDepth')
                                : t('moduleOverview.categoryOnboarding')}
                            </span>
                            <span className={getStatusClassName(caseItem.status)}>
                              {getStatusLabel(caseItem.status, language)}
                            </span>
                          </div>

                          <h2 className="overview-card-title">{caseItem.title}</h2>

                          {caseItem.estimatedStudyTime !== null ? (
                            <p className="overview-card-time">
                              {t('common.estimatedTime', { minutes: caseItem.estimatedStudyTime })}
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          data-testid={`case-action-${caseItem.id}`}
                          onClick={() => handleOpenCase(caseItem)}
                          className={
                            primary
                              ? 'overview-card-action overview-card-action--primary'
                              : 'overview-card-action'
                          }
                        >
                          {getActionLabel(caseItem.status, language)}
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div data-testid="cases-empty" className="overview-empty">
                  <p className="overview-empty-text">{t('moduleOverview.empty')}</p>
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
                    {t('common.clearFilters')}
                  </button>
                </div>
              )}

              {totalPages > 1 ? (
                <nav
                  className="overview-pagination"
                  aria-label={t('moduleOverview.paginationAriaLabel')}
                >
                  <button
                    type="button"
                    data-testid="pagination-prev"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                    className="overview-page-button"
                  >
                    {t('common.previous')}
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
                    {t('common.next')}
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
