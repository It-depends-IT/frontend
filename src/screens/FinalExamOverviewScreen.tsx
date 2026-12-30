import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { hasCmsAccess } from '../services/authService';
import {
  CourseCase,
  CourseModule,
  getModule,
  listModuleCases,
  mapCoursesError,
} from '../services/coursesService';
import {
  DisplayExamItem,
  EXAMS_PER_PAGE,
  ExamProgressFilter,
  filterExams,
  findActiveExamToResume,
  formatExamCountLabel,
  getExamActionLabel,
  getExamFilterCounts,
  getExamStatusClassName,
  getExamStatusLabel,
  getPracticeCasePrerequisite,
  isPrimaryExamAction,
  sortExams,
  toDisplayExamItem,
} from '../utils/exams';

export function FinalExamOverviewScreen() {
  const { moduleId } = useParams<{ moduleId: string }>();
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const canPreviewAsCms = hasCmsAccess(user);
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [allCases, setAllCases] = useState<CourseCase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const [activeFilter, setActiveFilter] = useState<ExamProgressFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const requestIdRef = useRef(0);

  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;

  const loadExamOverview = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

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
      if (requestIdRef.current !== requestId) {
        return;
      }
      setModuleData(fetchedModule);
      setAllCases(fetchedCases);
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
    setActiveFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
    void loadExamOverview();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadExamOverview]);

  const exams = useMemo(
    () => sortExams(allCases.filter((item) => item.type === 'TEST')),
    [allCases],
  );

  const prerequisite = useMemo(
    () => getPracticeCasePrerequisite(allCases, canPreviewAsCms),
    [allCases, canPreviewAsCms],
  );

  const displayExams = useMemo(
    () => exams.map((item) => toDisplayExamItem(item, language)),
    [exams, language],
  );

  const resumeExam = useMemo(
    () => findActiveExamToResume(displayExams),
    [displayExams],
  );

  const counts = useMemo(
    () => getExamFilterCounts(displayExams),
    [displayExams],
  );

  const filteredExams = useMemo(
    () => filterExams(displayExams, activeFilter, searchQuery),
    [displayExams, activeFilter, searchQuery],
  );

  const totalPages = Math.max(1, Math.ceil(filteredExams.length / EXAMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleExams = filteredExams.slice(
    (safePage - 1) * EXAMS_PER_PAGE,
    safePage * EXAMS_PER_PAGE,
  );

  function handleFilterChange(nextFilter: ExamProgressFilter) {
    setActiveFilter(nextFilter);
    setCurrentPage(1);
  }

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setCurrentPage(1);
  }

  function handleClearFilters() {
    setActiveFilter('all');
    setSearchQuery('');
    setCurrentPage(1);
  }

  function handleOpenExam(examId: string) {
    if (!moduleId || !prerequisite.isUnlocked) {
      return;
    }
    navigate(`/modules/${moduleId}/eindtoets/${examId}`);
  }

  function handleGoToCases() {
    if (!moduleId) {
      return;
    }
    navigate(`/modules/${moduleId}`);
  }

  function renderExamCard(examItem: DisplayExamItem) {
    const primary = isPrimaryExamAction(examItem.status);
    const isLocked = !prerequisite.isUnlocked;
    return (
      <article
        key={examItem.id}
        data-testid={`exam-card-${examItem.id}`}
        className="overview-card"
      >
        <div className="overview-card-content">
          <div className="overview-card-meta">
            <span className="overview-badge overview-badge--default">{t('exam.badge')}</span>
            <span
              className={
                isLocked
                  ? 'overview-card-status overview-card-status--locked'
                  : getExamStatusClassName(examItem.status)
              }
            >
              {isLocked ? t('exam.statusLocked') : getExamStatusLabel(examItem.status, language)}
            </span>
          </div>

          <h2 className="overview-card-title theory-card-title">
            {examItem.title}
          </h2>

          {examItem.descriptionPreview ? (
            <p className="overview-card-description theory-card-description">
              {examItem.descriptionPreview}
            </p>
          ) : null}

          {examItem.estimatedStudyTime !== null ? (
            <p className="overview-card-time">
              {t('common.estimatedTime', { minutes: examItem.estimatedStudyTime })}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          data-testid={`exam-action-${examItem.id}`}
          disabled={isLocked}
          onClick={() => handleOpenExam(examItem.id)}
          className={
            primary && !isLocked
              ? 'overview-card-action overview-card-action--primary'
              : 'overview-card-action'
          }
        >
          {isLocked ? t('exam.actionLocked') : getExamActionLabel(examItem.status, language)}
        </button>
      </article>
    );
  }

  const isSingleExam = displayExams.length === 1;
  const showPrerequisiteCard = prerequisite.totalPracticeCount > 0;
  const showCertificateNote = Boolean(moduleData?.certificate_enabled);

  function handleHelpClick() {
    setShowHelpInfo(true);
  }

  function handleSettingsClick() {
    navigate('/instellingen');
  }

  const headerTitle = moduleData?.title?.trim() || t('exam.overviewHeading');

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
          onClick={() => navigate('/eindtoets')}
          className="menu-back-button"
        >
          {t('common.backToModules')}
        </button>

        <div className="overview-heading">
          <h1 data-testid="exam-overview-heading" className="overview-title">
            {t('exam.overviewHeading')}
          </h1>
          <p className="overview-subtitle">{t('exam.overviewSubtitle')}</p>
        </div>

        {showHelpInfo ? (
          <div data-testid="exam-overview-info" role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid="exam-overview-loading"
            className="overview-empty"
            role="status"
            aria-label={t('exam.loading')}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{t('exam.loadingText')}</p>
          </div>
        ) : errorMessage ? (
          <div data-testid="exam-overview-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage}
            </div>
            <div className="case-error-actions">
              <button
                type="button"
                data-testid="exam-overview-retry-button"
                onClick={() => void loadExamOverview()}
                className="case-secondary-button"
              >
                {t('common.retry')}
              </button>
              <button
                type="button"
                data-testid="exam-overview-error-back-button"
                onClick={() => navigate('/eindtoets')}
                className="case-primary-button"
              >
                {t('common.backToModulesPlain')}
              </button>
            </div>
          </div>
        ) : displayExams.length === 0 ? (
          <div data-testid="exam-overview-empty" className="overview-empty">
            <p className="overview-empty-text">{t('exam.empty')}</p>
          </div>
        ) : (
          <>
            {showPrerequisiteCard ? (
              <section
                data-testid="exam-prerequisite-card"
                className="exam-prerequisite-card"
                aria-label={t('exam.prerequisiteAriaLabel')}
              >
                <div className="exam-prerequisite-header">
                  <p className="exam-prerequisite-title">
                    {t('exam.prerequisiteTitle', {
                      completed: prerequisite.completedPracticeCount,
                      total: prerequisite.totalPracticeCount,
                    })}
                  </p>
                  <span
                    className={
                      prerequisite.allPracticeCompleted
                        ? 'exam-prerequisite-status exam-prerequisite-status--complete'
                        : 'exam-prerequisite-status'
                    }
                  >
                    {prerequisite.allPracticeCompleted
                      ? t('exam.prerequisiteComplete')
                      : t('exam.prerequisiteRemaining', {
                          remaining: prerequisite.remainingPracticeCount,
                        })}
                  </span>
                </div>

                {!prerequisite.isUnlocked ? (
                  <>
                    <p className="exam-prerequisite-text">{t('exam.prerequisiteLockedText')}</p>
                    <button
                      type="button"
                      data-testid="exam-go-to-cases-button"
                      onClick={handleGoToCases}
                      className="case-primary-button exam-prerequisite-action"
                    >
                      {t('exam.prerequisiteGoToCases')}
                    </button>
                  </>
                ) : prerequisite.isCmsBypass ? (
                  <p className="exam-prerequisite-text">
                    {t('exam.prerequisiteAdminPreview', {
                      completed: prerequisite.completedPracticeCount,
                      total: prerequisite.totalPracticeCount,
                    })}
                  </p>
                ) : (
                  <p className="exam-prerequisite-text">{t('exam.prerequisiteUnlockedText')}</p>
                )}
              </section>
            ) : null}

            {isSingleExam ? (
              <section className="overview-catalogue" aria-label={t('exam.singleAriaLabel')}>
                <div data-testid="exams-grid" className="exam-single-grid">
                  {renderExamCard(displayExams[0])}
                </div>
              </section>
            ) : (
              <>
                {prerequisite.isUnlocked && resumeExam ? (
                  <section
                    data-testid="resume-banner"
                    className="overview-resume-banner"
                    aria-label={t('exam.resumeBannerAriaLabel')}
                  >
                    <p className="overview-resume-text">
                      {t('exam.resumePrefix', { title: resumeExam.title })}
                    </p>
                    <button
                      type="button"
                      data-testid="resume-banner-button"
                      onClick={() => handleOpenExam(resumeExam.id)}
                      className="overview-resume-button"
                    >
                      {t('exam.actionResume')}
                    </button>
                  </section>
                ) : null}

                <section className="overview-catalogue" aria-label={t('exam.listAriaLabel')}>
                  <div className="overview-toolbar">
                    <div
                      className="overview-filters"
                      role="group"
                      aria-label={t('exam.filtersAriaLabel')}
                    >
                      <button
                        type="button"
                        data-testid="exam-filter-all-button"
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
                        data-testid="exam-filter-not-started-button"
                        aria-pressed={activeFilter === 'not_started'}
                        onClick={() => handleFilterChange('not_started')}
                        className={
                          activeFilter === 'not_started'
                            ? 'overview-filter-button overview-filter-button--active'
                            : 'overview-filter-button'
                        }
                      >
                        {t('exam.filterNotStartedCount', { count: counts.notStarted })}
                      </button>
                      <button
                        type="button"
                        data-testid="exam-filter-in-progress-button"
                        aria-pressed={activeFilter === 'in_progress'}
                        onClick={() => handleFilterChange('in_progress')}
                        className={
                          activeFilter === 'in_progress'
                            ? 'overview-filter-button overview-filter-button--active'
                            : 'overview-filter-button'
                        }
                      >
                        {t('exam.filterInProgressCount', { count: counts.inProgress })}
                      </button>
                      <button
                        type="button"
                        data-testid="exam-filter-completed-button"
                        aria-pressed={activeFilter === 'completed'}
                        onClick={() => handleFilterChange('completed')}
                        className={
                          activeFilter === 'completed'
                            ? 'overview-filter-button overview-filter-button--active'
                            : 'overview-filter-button'
                        }
                      >
                        {t('exam.filterCompletedCount', { count: counts.completed })}
                      </button>
                      <span data-testid="exams-count" className="overview-count">
                        {formatExamCountLabel(visibleExams.length, filteredExams.length, language)}
                      </span>
                    </div>

                    <div className="overview-search">
                      <input
                        type="search"
                        data-testid="exams-search-input"
                        aria-label={t('exam.searchLabel')}
                        placeholder={t('exam.searchPlaceholder')}
                        value={searchQuery}
                        onChange={(event) => handleSearchChange(event.target.value)}
                        className="overview-search-input"
                      />
                    </div>
                  </div>

                  {visibleExams.length > 0 ? (
                    <div data-testid="exams-grid" className="overview-grid">
                      {visibleExams.map((examItem) => renderExamCard(examItem))}
                    </div>
                  ) : (
                    <div data-testid="exams-search-empty" className="overview-empty">
                      <p className="overview-empty-text">{t('exam.searchEmpty')}</p>
                      <button
                        type="button"
                        data-testid="clear-exams-filter-button"
                        onClick={handleClearFilters}
                        className="overview-filter-button"
                      >
                        {t('common.clearFilters')}
                      </button>
                    </div>
                  )}

                  {totalPages > 1 ? (
                    <nav
                      className="overview-pagination"
                      aria-label={t('exam.paginationAriaLabel')}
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

            {showCertificateNote ? (
              <p data-testid="exam-certificate-note" className="exam-certificate-note">
                {t('exam.certificateNote')}
              </p>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
