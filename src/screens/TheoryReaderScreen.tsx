import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { RichTextContent } from '../components/RichTextContent';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import {
  CourseModule,
  CourseTheory,
  getModule,
  getModuleTheory,
  listModuleTheories,
  mapCoursesError,
} from '../services/coursesService';
import { isRichTextEmpty, normalizeInitialHtml } from '../utils/richText';
import {
  getTheoryNeighbors,
  normalizeEstimatedStudyTime,
  sortTheories,
} from '../utils/theory';

export function TheoryReaderScreen() {
  const { moduleId, theoryId } = useParams<{ moduleId: string; theoryId: string }>();
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const navigate = useNavigate();

  const [moduleData, setModuleData] = useState<CourseModule | null>(null);
  const [theoryData, setTheoryData] = useState<CourseTheory | null>(null);
  const [theories, setTheories] = useState<CourseTheory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const requestIdRef = useRef(0);

  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;

  const loadTheory = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!userId || !moduleId || !theoryId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    const [theoryResult, moduleResult, listResult] = await Promise.allSettled([
      getModuleTheory(moduleId, theoryId),
      getModule(moduleId),
      listModuleTheories(moduleId),
    ]);

    if (requestIdRef.current !== requestId) {
      return;
    }

    if (theoryResult.status === 'rejected') {
      setTheoryData(null);
      setModuleData(moduleResult.status === 'fulfilled' ? moduleResult.value : null);
      setTheories(listResult.status === 'fulfilled' ? sortTheories(listResult.value) : []);
      setLoadError(theoryResult.reason);
      setIsLoading(false);
      return;
    }

    setTheoryData(theoryResult.value);
    setModuleData(moduleResult.status === 'fulfilled' ? moduleResult.value : null);
    setTheories(listResult.status === 'fulfilled' ? sortTheories(listResult.value) : []);
    setIsLoading(false);
  }, [userId, moduleId, theoryId]);

  useEffect(() => {
    void loadTheory();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadTheory]);

  const neighbors = useMemo(
    () => getTheoryNeighbors(theories, theoryId ?? ''),
    [theories, theoryId],
  );

  function handleHelpClick() {
    setShowHelpInfo(true);
  }

  function handleSettingsClick() {
    navigate('/instellingen');
  }

  const overviewPath = moduleId ? `/modules/${moduleId}/theories` : '/theorie';
  const rawTheoryName = theoryData?.name?.trim() ?? '';
  const headerTitle = rawTheoryName || t('theory.headerTitle');
  const displayTitle = rawTheoryName || t('theory.untitled');
  const moduleTitle = moduleData?.title?.trim() ?? '';
  const studyTime = normalizeEstimatedStudyTime(theoryData?.estimated_study_time);
  const normalizedHtml = theoryData ? normalizeInitialHtml(theoryData.description) : '';
  const hasContent = !isRichTextEmpty(normalizedHtml);

  return (
    <div className="overview-page">
      <AppHeader
        variant="nurse"
        title={headerTitle}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="case-main theory-reader-main">
        {showHelpInfo ? (
          <div data-testid="theory-reader-info" role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid="theory-reader-loading"
            className="overview-empty"
            role="status"
            aria-label={t('theory.loading')}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{t('theory.loadingText')}</p>
          </div>
        ) : errorMessage || !theoryData ? (
          <div data-testid="theory-reader-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage || t('theory.readerErrorFallback')}
            </div>
            <div className="case-error-actions">
              <button
                type="button"
                data-testid="theory-reader-retry-button"
                onClick={() => void loadTheory()}
                className="case-secondary-button"
              >
                {t('common.retry')}
              </button>
              <button
                type="button"
                data-testid="theory-reader-error-overview-button"
                onClick={() => navigate(overviewPath)}
                className="case-primary-button"
              >
                {t('common.toOverview')}
              </button>
            </div>
          </div>
        ) : (
          <article className="case-step theory-reader-step">
            <button
              type="button"
              data-testid="back-to-theory-overview-button"
              onClick={() => navigate(overviewPath)}
              className="menu-back-button"
            >
              {t('common.backToOverview')}
            </button>

            <div className="case-heading">
              <span data-testid="theory-eyebrow" className="case-eyebrow">
                {moduleTitle
                  ? t('theory.eyebrowWithModule', { module: moduleTitle.toUpperCase() })
                  : t('theory.eyebrow')}
              </span>
              <h1 data-testid="theory-title" className="overview-title theory-reader-title">
                {displayTitle}
              </h1>
              {studyTime !== null ? (
                <p data-testid="theory-study-time" className="overview-card-time">
                  {t('common.estimatedTime', { minutes: studyTime })}
                </p>
              ) : null}
            </div>

            <div className="case-surface-card theory-reader-card">
              {hasContent ? (
                <RichTextContent
                  testId="theory-content"
                  className="case-body-text theory-reader-content"
                  html={theoryData.description ?? ''}
                />
              ) : (
                <p data-testid="theory-empty-content" className="overview-empty-text">
                  {t('theory.emptyContent')}
                </p>
              )}
            </div>

            <div className="case-footer theory-footer">
              <button
                type="button"
                data-testid="theory-prev-button"
                disabled={!neighbors.previous}
                onClick={() => {
                  if (moduleId && neighbors.previous) {
                    navigate(`/modules/${moduleId}/theories/${neighbors.previous.uuid}`);
                  }
                }}
                className="case-secondary-button"
              >
                {t('theory.previousTopic')}
              </button>

              {neighbors.currentIndex >= 0 && neighbors.totalCount > 0 ? (
                <span data-testid="theory-position-label" className="theory-position">
                  {t('theory.position', {
                    current: neighbors.currentIndex + 1,
                    total: neighbors.totalCount,
                  })}
                </span>
              ) : null}

              {neighbors.next ? (
                <button
                  type="button"
                  data-testid="theory-next-button"
                  onClick={() => {
                    if (moduleId && neighbors.next) {
                      navigate(`/modules/${moduleId}/theories/${neighbors.next.uuid}`);
                    }
                  }}
                  className="case-primary-button"
                >
                  {t('theory.nextTopic')}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="theory-overview-button"
                  onClick={() => navigate(overviewPath)}
                  className="case-primary-button"
                >
                  {t('common.toOverview')}
                </button>
              )}
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
