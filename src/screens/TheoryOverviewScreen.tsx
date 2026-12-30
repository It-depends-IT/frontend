import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import {
  CourseModule,
  CourseTheory,
  getModule,
  listModuleTheories,
  mapCoursesError,
} from '../services/coursesService';
import {
  THEORIES_PER_PAGE,
  filterTheories,
  formatTheoryCountLabel,
  sortTheories,
  toDisplayTheoryItem,
} from '../utils/theory';

export function TheoryOverviewScreen() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [theories, setTheories] = useState<CourseTheory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const requestIdRef = useRef(0);

  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;

  const loadTheoryOverview = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!userId || !moduleId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const [fetchedModule, fetchedTheories] = await Promise.all([
        getModule(moduleId),
        listModuleTheories(moduleId),
      ]);
      if (requestIdRef.current !== requestId) {
        return;
      }
      setModuleData(fetchedModule);
      setTheories(sortTheories(fetchedTheories));
    } catch (err) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setLoadError(err);
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, [userId, moduleId]);

  useEffect(() => {
    setSearchQuery('');
    setCurrentPage(1);
    void loadTheoryOverview();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadTheoryOverview]);

  const displayTheories = useMemo(
    () => theories.map((item) => toDisplayTheoryItem(item, language)),
    [theories, language],
  );

  const filteredTheories = useMemo(
    () => filterTheories(displayTheories, searchQuery),
    [displayTheories, searchQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filteredTheories.length / THEORIES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleTheories = filteredTheories.slice(
    (safePage - 1) * THEORIES_PER_PAGE,
    safePage * THEORIES_PER_PAGE,
  );

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setCurrentPage(1);
  }

  function handleClearSearch() {
    setSearchQuery('');
    setCurrentPage(1);
  }

  function handleHelpClick() {
    setShowHelpInfo(true);
  }

  function handleSettingsClick() {
    navigate('/instellingen');
  }

  const headerTitle = moduleData?.title?.trim() || t('theory.headerTitle');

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
          onClick={() => navigate('/theorie')}
          className="menu-back-button"
        >
          {t('common.backToModules')}
        </button>

        <div className="overview-heading">
          <h1 data-testid="theory-overview-heading" className="overview-title">
            {t('theory.overviewHeading')}
          </h1>
          <p className="overview-subtitle">{t('theory.overviewSubtitle')}</p>
        </div>

        {showHelpInfo ? (
          <div data-testid="theory-overview-info" role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid="theory-overview-loading"
            className="overview-empty"
            role="status"
            aria-label={t('theory.loading')}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{t('theory.loadingText')}</p>
          </div>
        ) : errorMessage ? (
          <div data-testid="theory-overview-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage}
            </div>
            <div className="case-error-actions">
              <button
                type="button"
                data-testid="theory-overview-retry-button"
                onClick={() => void loadTheoryOverview()}
                className="case-secondary-button"
              >
                {t('common.retry')}
              </button>
              <button
                type="button"
                data-testid="theory-overview-error-back-button"
                onClick={() => navigate('/theorie')}
                className="case-primary-button"
              >
                {t('common.backToModulesPlain')}
              </button>
            </div>
          </div>
        ) : displayTheories.length === 0 ? (
          <div data-testid="theory-overview-empty" className="overview-empty">
            <p className="overview-empty-text">{t('theory.empty')}</p>
          </div>
        ) : (
          <section className="overview-catalogue" aria-label={t('theory.catalogueAriaLabel')}>
            <div className="overview-toolbar">
              <span data-testid="theory-count" className="overview-count">
                {formatTheoryCountLabel(visibleTheories.length, filteredTheories.length, language)}
              </span>

              <div className="overview-search">
                <input
                  type="search"
                  data-testid="theory-search-input"
                  aria-label={t('theory.searchLabel')}
                  placeholder={t('theory.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="overview-search-input"
                />
              </div>
            </div>

            {visibleTheories.length > 0 ? (
              <div data-testid="theory-grid" className="overview-grid">
                {visibleTheories.map((theoryItem) => (
                  <article
                    key={theoryItem.id}
                    data-testid={`theory-card-${theoryItem.id}`}
                    className="overview-card"
                  >
                    <div className="overview-card-content">
                      <div className="overview-card-meta">
                        <span className="overview-badge overview-badge--default">
                          {t('theory.badge')}
                        </span>
                      </div>

                      <h2 className="overview-card-title theory-card-title">{theoryItem.title}</h2>

                      {theoryItem.descriptionPreview ? (
                        <p className="overview-card-description theory-card-description">
                          {theoryItem.descriptionPreview}
                        </p>
                      ) : null}

                      {theoryItem.estimatedStudyTime !== null ? (
                        <p className="overview-card-time">
                          {t('common.estimatedTime', { minutes: theoryItem.estimatedStudyTime })}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      data-testid={`theory-action-${theoryItem.id}`}
                      onClick={() => navigate(`/modules/${moduleId}/theories/${theoryItem.id}`)}
                      className="overview-card-action"
                    >
                      {t('theory.readAction')}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div data-testid="theory-search-empty" className="overview-empty">
                <p className="overview-empty-text">{t('theory.searchEmpty')}</p>
                <button
                  type="button"
                  data-testid="clear-theory-search-button"
                  onClick={handleClearSearch}
                  className="overview-filter-button"
                >
                  {t('common.clearSearch')}
                </button>
              </div>
            )}

            {totalPages > 1 ? (
              <nav className="overview-pagination" aria-label={t('theory.paginationAriaLabel')}>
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
        )}
      </main>
    </div>
  );
}
