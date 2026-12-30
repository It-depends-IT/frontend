import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { CourseModule, listModules, mapCoursesError } from '../services/coursesService';
import {
  MODULES_PER_PAGE,
  filterModules,
  formatModuleCountLabel,
  toDisplayModuleItem,
} from '../utils/modules';
import { AppHeader } from './AppHeader';

type LearnerModulePickerProps = {
  headerTitle: string;
  heading: string;
  subtitle?: string;
  actionLabel?: string;
  getModulePath: (moduleId: string) => string;
  backPath?: string;
  backLabel?: string;
  testIdPrefix?: string;
  actionTestIdPrefix?: string;
};

export function LearnerModulePicker({
  headerTitle,
  heading,
  subtitle,
  actionLabel,
  getModulePath,
  backPath = '/menu',
  backLabel,
  testIdPrefix = 'module-picker',
  actionTestIdPrefix,
}: LearnerModulePickerProps) {
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const requestIdRef = useRef(0);

  const resolvedActionLabel = actionLabel ?? t('modules.defaultAction');
  const resolvedBackLabel = backLabel ?? t('common.backToMenu');
  const resolvedActionTestIdPrefix = actionTestIdPrefix ?? `${testIdPrefix}-button`;
  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;

  const fetchModules = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!userId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await listModules();
      if (requestIdRef.current !== requestId) {
        return;
      }
      setModules(data);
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
  }, [userId]);

  useEffect(() => {
    setSearchQuery('');
    setCurrentPage(1);
    void fetchModules();
    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchModules]);

  const displayModules = useMemo(
    () => modules.map((item, index) => toDisplayModuleItem(item, index, language)),
    [modules, language],
  );

  const filteredModules = useMemo(
    () => filterModules(displayModules, searchQuery),
    [displayModules, searchQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filteredModules.length / MODULES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleModules = filteredModules.slice(
    (safePage - 1) * MODULES_PER_PAGE,
    safePage * MODULES_PER_PAGE,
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
          data-testid="back-to-menu-button"
          onClick={() => navigate(backPath)}
          className="menu-back-button"
        >
          {resolvedBackLabel}
        </button>

        <div className="overview-heading">
          <h1 data-testid={`${testIdPrefix}-heading`} className="overview-title">
            {heading}
          </h1>
          {subtitle ? <p className="overview-subtitle">{subtitle}</p> : null}
        </div>

        {showHelpInfo ? (
          <div data-testid={`${testIdPrefix}-info`} role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid={`${testIdPrefix}-loading`}
            className="overview-empty"
            role="status"
            aria-label={t('modules.loading')}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{t('modules.loadingText')}</p>
          </div>
        ) : errorMessage ? (
          <div data-testid={`${testIdPrefix}-error`} className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage}
            </div>
            <button
              type="button"
              data-testid={`${testIdPrefix}-retry-button`}
              onClick={() => void fetchModules()}
              className="overview-filter-button"
            >
              {t('common.retry')}
            </button>
          </div>
        ) : displayModules.length === 0 ? (
          <div data-testid={`${testIdPrefix}-empty`} className="overview-empty">
            <p className="overview-empty-text">{t('modules.empty')}</p>
          </div>
        ) : (
          <section className="overview-catalogue" aria-label={t('modules.listAriaLabel')}>
            <div className="overview-toolbar">
              <span data-testid={`${testIdPrefix}-count`} className="overview-count">
                {formatModuleCountLabel(visibleModules.length, filteredModules.length, language)}
              </span>

              <div className="overview-search">
                <input
                  type="search"
                  data-testid={`${testIdPrefix}-search-input`}
                  aria-label={t('modules.searchLabel')}
                  placeholder={t('modules.searchPlaceholder')}
                  value={searchQuery}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="overview-search-input"
                />
              </div>
            </div>

            {visibleModules.length > 0 ? (
              <div data-testid={`${testIdPrefix}-grid`} className="overview-grid">
                {visibleModules.map((moduleItem) => (
                  <article
                    key={moduleItem.id}
                    data-testid={`${testIdPrefix}-card-${moduleItem.id}`}
                    className="overview-card"
                  >
                    <div className="overview-card-content">
                      <div className="overview-card-meta">
                        <span className="overview-badge overview-badge--default">
                          {t('modules.badge')}
                        </span>
                        {moduleItem.certificateEnabled ? (
                          <span className="overview-card-status">
                            {t('modules.withCertificate')}
                          </span>
                        ) : null}
                      </div>

                      <h2 className="overview-card-title theory-card-title">{moduleItem.title}</h2>

                      {moduleItem.descriptionPreview ? (
                        <p className="overview-card-description theory-card-description">
                          {moduleItem.descriptionPreview}
                        </p>
                      ) : null}

                      {moduleItem.estimatedStudyTime !== null ? (
                        <p className="overview-card-time">
                          {t('common.estimatedTime', { minutes: moduleItem.estimatedStudyTime })}
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      data-testid={`${resolvedActionTestIdPrefix}-${moduleItem.id}`}
                      onClick={() => navigate(getModulePath(moduleItem.id))}
                      className="overview-card-action overview-card-action--primary"
                    >
                      {resolvedActionLabel}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div data-testid={`${testIdPrefix}-search-empty`} className="overview-empty">
                <p className="overview-empty-text">{t('modules.searchEmpty')}</p>
                <button
                  type="button"
                  data-testid={`${testIdPrefix}-clear-search-button`}
                  onClick={handleClearSearch}
                  className="overview-filter-button"
                >
                  {t('common.clearSearch')}
                </button>
              </div>
            )}

            {totalPages > 1 ? (
              <nav className="overview-pagination" aria-label={t('modules.paginationAriaLabel')}>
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
