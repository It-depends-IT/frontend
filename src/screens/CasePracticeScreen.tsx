import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import babyIllustration from '../assets/images/baby-illustration.png';
import { AppHeader } from '../components/AppHeader';
import { PracticeModals } from '../components/PracticeModals';
import { PracticeQuestionStep } from '../components/PracticeQuestionStep';
import { RichTextContent } from '../components/RichTextContent';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../context/PreferencesContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { hasCmsAccess } from '../services/authService';
import {
  CourseCase,
  CourseQuestion,
  CourseTerm,
  getCurrentQuestion,
  getModuleCase,
  listCaseTerms,
  listModuleCases,
  mapCoursesError,
  resetCase,
  saveLastOpenedCaseId,
  startCase,
  submitQuestionAnswer,
} from '../services/coursesService';
import {
  PracticeCasePrerequisite,
  getPracticeCasePrerequisite,
} from '../utils/exams';
import {
  AnsweredStep,
  PracticeFeedback,
  PracticePhase,
  PracticeRouteMode,
  getPracticeCopy,
  hasBackgroundText,
} from '../utils/practiceRunner';

type CasePracticeScreenProps = {
  routeMode?: PracticeRouteMode;
};

export function CasePracticeScreen({ routeMode = 'case' }: CasePracticeScreenProps) {
  const { moduleId, caseId } = useParams<{ moduleId: string; caseId: string }>();
  const { user } = useAuth();
  const { language, t } = useTranslation();
  const userId = user?.uuid ?? null;
  const canPreviewAsCms = hasCmsAccess(user);
  const navigate = useNavigate();

  const [caseData, setCaseData] = useState<CourseCase | null>(null);
  const [terms, setTerms] = useState<CourseTerm[]>([]);
  const [examPrerequisite, setExamPrerequisite] = useState<PracticeCasePrerequisite | null>(null);
  const [phase, setPhase] = useState<PracticePhase>('intro');
  const [currentQuestion, setCurrentQuestion] = useState<CourseQuestion | null>(null);
  const [questionHistory, setQuestionHistory] = useState<AnsweredStep[]>([]);
  const [stepNumber, setStepNumber] = useState(1);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [previousAttemptFailed, setPreviousAttemptFailed] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionErrorSource, setActionErrorSource] = useState<unknown>(null);
  const [showHelpInfo, setShowHelpInfo] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showInterruptModal, setShowInterruptModal] = useState(false);
  const requestIdRef = useRef(0);
  const reviewModalRef = useRef<HTMLDivElement | null>(null);
  const interruptModalRef = useRef<HTMLDivElement | null>(null);

  const errorMessage = loadError !== null ? mapCoursesError(loadError, language) : null;
  const actionError =
    actionErrorSource !== null ? mapCoursesError(actionErrorSource, language) : null;

  const closeReviewModal = useCallback(() => setShowReviewModal(false), []);
  const closeInterruptModal = useCallback(() => setShowInterruptModal(false), []);

  useFocusTrap(reviewModalRef, showReviewModal && caseData !== null, closeReviewModal);
  useFocusTrap(interruptModalRef, showInterruptModal, closeInterruptModal);

  const loadCase = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    if (!userId || !moduleId || !caseId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    setActionErrorSource(null);
    setFeedback(null);
    setSelectedOptionIds([]);
    setCurrentQuestion(null);
    setQuestionHistory([]);
    setExamPrerequisite(null);

    try {
      const baseRequests = Promise.all([
        getModuleCase(moduleId, caseId),
        listCaseTerms(moduleId, caseId),
      ]);
      const moduleCasesRequest =
        routeMode === 'exam' ? listModuleCases(moduleId) : Promise.resolve(null);
      const [[fetchedCase, fetchedTerms], prefetchedModuleCases] = await Promise.all([
        baseRequests,
        moduleCasesRequest,
      ]);
      if (requestIdRef.current !== requestId) {
        return;
      }

      const shouldCheckPrerequisite = routeMode === 'exam' || fetchedCase.type === 'TEST';
      if (shouldCheckPrerequisite) {
        const moduleCases = prefetchedModuleCases ?? (await listModuleCases(moduleId));
        if (requestIdRef.current !== requestId) {
          return;
        }
        const prerequisite = getPracticeCasePrerequisite(moduleCases, canPreviewAsCms);
        setExamPrerequisite(prerequisite);
        setCaseData(fetchedCase);
        setTerms(fetchedTerms);
        if (fetchedCase.type === 'CASE' && prerequisite.isUnlocked) {
          saveLastOpenedCaseId(moduleId, caseId);
        }
        if (!prerequisite.isUnlocked) {
          setPreviousAttemptFailed(false);
          return;
        }
      } else {
        setCaseData(fetchedCase);
        setTerms(fetchedTerms);
        saveLastOpenedCaseId(moduleId, caseId);
      }

      const status = fetchedCase.progress.status;
      if (status === 'COMPLETED') {
        setPreviousAttemptFailed(false);
        setPhase('completed');
      } else if (status === 'DOING' || status === 'EXTENDED') {
        const question = await getCurrentQuestion(moduleId, caseId);
        if (requestIdRef.current !== requestId) {
          return;
        }
        setCurrentQuestion(question);
        setStepNumber(1);
        setPreviousAttemptFailed(false);
        setPhase('question');
      } else {
        setPreviousAttemptFailed(status === 'FAILED');
        setPhase('intro');
      }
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
  }, [userId, moduleId, caseId, routeMode, canPreviewAsCms]);

  useEffect(() => {
    void loadCase();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadCase]);

  const isExam = routeMode === 'exam' || caseData?.type === 'TEST';
  const hasBackground = hasBackgroundText(caseData);
  const showBackgroundStep = !isExam || hasBackground;
  const showReviewButton = !isExam || hasBackground || terms.length > 0;
  const copy = getPracticeCopy(isExam, { hasBackground }, language);
  const backToOverviewPath = isExam
    ? moduleId
      ? `/modules/${moduleId}/eindtoets`
      : '/eindtoets'
    : moduleId
      ? `/modules/${moduleId}`
      : '/modules';
  const caseName = caseData?.name?.trim() || copy.defaultTitle;

  function handleRetryCompletedCase() {
    setActionErrorSource(null);
    setFeedback(null);
    setSelectedOptionIds([]);
    setCurrentQuestion(null);
    setQuestionHistory([]);
    setPreviousAttemptFailed(false);
    setPhase('intro');
  }

  async function handleStartOrRestart() {
    if (!userId || !moduleId || !caseId || isBusy || (isExam && examPrerequisite && !examPrerequisite.isUnlocked)) {
      return;
    }

    if (
      phase === 'background' &&
      currentQuestion &&
      !previousAttemptFailed &&
      feedback?.outcome !== 'failed'
    ) {
      setActionErrorSource(null);
      setPhase('question');
      return;
    }

    setIsBusy(true);
    setActionErrorSource(null);
    try {
      const progress =
        caseData?.progress.status === 'COMPLETED'
          ? await resetCase(moduleId, caseId)
          : await startCase(moduleId, caseId);
      const question = await getCurrentQuestion(moduleId, caseId);
      setCaseData((prev) => (prev ? { ...prev, progress } : prev));
      setCurrentQuestion(question);
      setQuestionHistory([]);
      setStepNumber(1);
      setSelectedOptionIds([]);
      setFeedback(null);
      setPreviousAttemptFailed(false);
      setPhase('question');
    } catch (err) {
      setActionErrorSource(err);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleResetCompletedExam() {
    if (!userId || !moduleId || !caseId || isBusy || (isExam && examPrerequisite && !examPrerequisite.isUnlocked)) {
      return;
    }

    setIsBusy(true);
    setActionErrorSource(null);
    try {
      const progress = await resetCase(moduleId, caseId);
      const question = await getCurrentQuestion(moduleId, caseId);
      setCaseData((prev) => (prev ? { ...prev, progress } : prev));
      setCurrentQuestion(question);
      setQuestionHistory([]);
      setStepNumber(1);
      setSelectedOptionIds([]);
      setFeedback(null);
      setPreviousAttemptFailed(false);
      setPhase('question');
    } catch (err) {
      setActionErrorSource(err);
    } finally {
      setIsBusy(false);
    }
  }

  function handleToggleOption(optionId: string) {
    if (!currentQuestion || feedback !== null || isBusy) {
      return;
    }

    if (currentQuestion.type === 'MULTIPLE_ANSWER') {
      setSelectedOptionIds((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
      return;
    }

    setSelectedOptionIds([optionId]);
  }

  async function handleSubmitAnswer() {
    if (
      !userId ||
      !moduleId ||
      !caseId ||
      !currentQuestion ||
      selectedOptionIds.length === 0 ||
      isBusy
    ) {
      return;
    }

    setIsBusy(true);
    setActionErrorSource(null);
    try {
      const selection =
        currentQuestion.type === 'MULTIPLE_ANSWER' ? selectedOptionIds : selectedOptionIds[0];
      const result = await submitQuestionAnswer(
        moduleId,
        caseId,
        currentQuestion.uuid,
        selection,
      );
      setCaseData((prev) => (prev ? { ...prev, progress: result.progress } : prev));

      if (result.progress.status === 'FAILED' || result.correct === false) {
        setFeedback({ outcome: 'failed', explanation: result.explanation });
      } else if (result.progress.status === 'COMPLETED' || !result.next_question) {
        setFeedback({ outcome: 'completed', explanation: result.explanation });
      } else {
        setFeedback({
          outcome: 'next',
          nextQuestion: result.next_question,
          explanation: result.explanation,
        });
      }
    } catch (err) {
      setActionErrorSource(err);
    } finally {
      setIsBusy(false);
    }
  }

  function handleAdvanceStep() {
    if (!feedback || !currentQuestion) {
      return;
    }

    if (feedback.outcome === 'next') {
      setQuestionHistory((prev) => [
        ...prev,
        {
          question: currentQuestion,
          selectedOptionIds,
          feedback,
        },
      ]);
      setCurrentQuestion(feedback.nextQuestion);
      setStepNumber((prev) => prev + 1);
      setSelectedOptionIds([]);
      setFeedback(null);
      setActionErrorSource(null);
    } else if (feedback.outcome === 'completed') {
      setFeedback(null);
      setSelectedOptionIds([]);
      setPhase('completed');
    }
  }

  function handlePreviousStep() {
    if (isBusy) {
      return;
    }

    setActionErrorSource(null);
    if (questionHistory.length > 0) {
      const previous = questionHistory[questionHistory.length - 1];
      setQuestionHistory((prev) => prev.slice(0, -1));
      setCurrentQuestion(previous.question);
      setSelectedOptionIds(previous.selectedOptionIds);
      setFeedback(previous.feedback);
      setStepNumber((prev) => Math.max(1, prev - 1));
      return;
    }

    setPhase(showBackgroundStep ? 'background' : 'intro');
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
        title={caseName}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="case-main">
        {showHelpInfo ? (
          <div data-testid="case-info" role="status" className="alert-info overview-alert">
            {t('help.comingSoon')}
          </div>
        ) : null}

        {isLoading ? (
          <div
            data-testid="case-loading"
            className="overview-empty"
            role="status"
            aria-label={copy.loadingLabel}
          >
            <div className="spinner" />
            <p className="overview-empty-text">{copy.loadingLabel}…</p>
          </div>
        ) : errorMessage || !caseData ? (
          <div data-testid="case-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage || copy.errorFallback}
            </div>
            <div className="case-error-actions">
              <button
                type="button"
                data-testid="case-retry-load-button"
                onClick={() => void loadCase()}
                className="case-secondary-button"
              >
                {t('common.retry')}
              </button>
              <button
                type="button"
                data-testid="case-back-overview-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-primary-button"
              >
                {t('common.toOverview')}
              </button>
            </div>
          </div>
        ) : isExam && examPrerequisite && !examPrerequisite.isUnlocked ? (
          <section data-testid="exam-locked-state" className="exam-locked-card">
            <h1 className="exam-locked-title">{t('practice.locked.title')}</h1>
            <p className="exam-locked-text">
              {t('practice.locked.text', {
                completed: examPrerequisite.completedPracticeCount,
                total: examPrerequisite.totalPracticeCount,
              })}
            </p>
            <div className="exam-locked-actions">
              <button
                type="button"
                data-testid="exam-locked-overview-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-secondary-button"
              >
                {t('common.toOverview')}
              </button>
              <button
                type="button"
                data-testid="exam-locked-cases-button"
                onClick={() => navigate(moduleId ? `/modules/${moduleId}` : '/modules')}
                className="case-primary-button"
              >
                {t('practice.locked.goToCases')}
              </button>
            </div>
          </section>
        ) : (
          <>
            {isExam && examPrerequisite?.isCmsBypass ? (
              <div
                data-testid="exam-admin-preview-banner"
                role="status"
                className="alert-info overview-alert"
              >
                {t('practice.adminPreviewBanner')}
              </div>
            ) : null}
            {phase === 'intro' ? (
              <section data-testid="case-intro-step" className="case-step">
                <div className="case-heading">
                  <span className="case-eyebrow">{copy.introEyebrow}</span>
                  <h1 data-testid="case-title" className="overview-title">
                    {caseName}
                  </h1>
                  {caseData.description?.trim() ? (
                    <RichTextContent html={caseData.description} className="overview-subtitle" />
                  ) : null}
                </div>

                {previousAttemptFailed ? (
                  <div data-testid="case-failed-notice" role="status" className="alert-info overview-alert">
                    {copy.introFailedNotice}
                  </div>
                ) : null}

                {actionError ? (
                  <div data-testid="case-action-error" role="alert" className="alert-error overview-alert">
                    {actionError}
                  </div>
                ) : null}

                <div className="case-two-col">
                  <div className="case-intro-card">
                    <h2 className="case-card-heading">{copy.introCardHeading}</h2>
                    <ol className="case-step-list">
                      {copy.introSteps.map((stepText) => (
                        <li key={stepText}>{stepText}</li>
                      ))}
                    </ol>
                    <p className="case-privacy-note">{copy.introPrivacyNote}</p>
                  </div>

                  <div className="case-meta-card">
                    <img src={babyIllustration} alt="" aria-hidden="true" className="case-meta-img" />
                    <p className="case-meta-title">
                      {caseData.estimated_study_time !== null
                        ? t('common.estimatedTime', { minutes: caseData.estimated_study_time })
                        : copy.introMetaFallbackTitle}
                    </p>
                    <p className="case-meta-note">{copy.introMetaNote}</p>
                  </div>
                </div>

                <div className="case-footer">
                  <button
                    type="button"
                    data-testid="case-intro-back-button"
                    disabled={isBusy}
                    onClick={() => navigate(backToOverviewPath)}
                    className="case-secondary-button"
                  >
                    {t('common.previous')}
                  </button>
                  <button
                    type="button"
                    data-testid="case-intro-next-button"
                    disabled={isBusy}
                    onClick={() => {
                      if (showBackgroundStep) {
                        setPhase('background');
                      } else {
                        void handleStartOrRestart();
                      }
                    }}
                    className="case-primary-button"
                  >
                    {!showBackgroundStep && isBusy ? t('common.starting') : copy.introNextLabel}
                  </button>
                </div>
              </section>
            ) : phase === 'background' ? (
              <section data-testid="case-background-step" className="case-step">
                <div className="case-heading">
                  <span className="case-eyebrow">{copy.backgroundEyebrow}</span>
                  <h1 className="overview-title">{copy.backgroundHeading}</h1>
                  <p className="overview-subtitle">{copy.backgroundSubtitle}</p>
                </div>

                {actionError ? (
                  <div data-testid="case-action-error" role="alert" className="alert-error overview-alert">
                    {actionError}
                  </div>
                ) : null}

                <div className={terms.length > 0 ? 'case-two-col' : 'case-single-col'}>
                  <div className="case-surface-card">
                    <h2 className="case-card-heading">{caseName}</h2>
                    <RichTextContent
                      testId="case-background-text"
                      className="case-body-text"
                      html={
                        caseData.background_text?.trim() ||
                        caseData.description?.trim() ||
                        t('practice.noBackgroundText')
                      }
                    />
                  </div>

                  {terms.length > 0 ? (
                    <aside
                      data-testid="case-terms-box"
                      className="case-surface-card"
                      aria-label={t('practice.glossary')}
                    >
                      <h2 className="case-card-heading">{t('practice.glossary')}</h2>
                      <dl className="case-terms-list">
                        {terms.map((item) => (
                          <div key={item.uuid} className="case-term-item">
                            <dt className="case-term-name">{item.term}</dt>
                            <dd className="case-term-description">{item.description}</dd>
                          </div>
                        ))}
                      </dl>
                    </aside>
                  ) : null}
                </div>

                <div className="case-footer">
                  <button
                    type="button"
                    data-testid="case-background-back-button"
                    disabled={isBusy}
                    onClick={() => setPhase('intro')}
                    className="case-secondary-button"
                  >
                    {t('common.previous')}
                  </button>
                  <button
                    type="button"
                    data-testid="case-start-button"
                    disabled={isBusy}
                    onClick={() => void handleStartOrRestart()}
                    className="case-primary-button"
                  >
                    {currentQuestion && !previousAttemptFailed
                      ? copy.backgroundResumeLabel
                      : isBusy
                        ? t('common.starting')
                        : copy.backgroundStartLabel}
                  </button>
                </div>
              </section>
            ) : phase === 'question' && currentQuestion ? (
              <PracticeQuestionStep
                copy={copy}
                isExam={isExam}
                stepNumber={stepNumber}
                currentQuestion={currentQuestion}
                selectedOptionIds={selectedOptionIds}
                feedback={feedback}
                actionError={actionError}
                isBusy={isBusy}
                showReviewButton={showReviewButton}
                onOpenReview={() => setShowReviewModal(true)}
                onToggleOption={handleToggleOption}
                onSubmitAnswer={() => void handleSubmitAnswer()}
                onAdvanceStep={handleAdvanceStep}
                onPreviousStep={handlePreviousStep}
                onOpenInterrupt={() => setShowInterruptModal(true)}
                onRestart={() => void handleStartOrRestart()}
                onBackToOverview={() => navigate(backToOverviewPath)}
              />
            ) : (
              <section data-testid="case-completed-step" className="case-step">
                <div className="case-heading">
                  <span className="case-eyebrow">{t('practice.completedEyebrow')}</span>
                  <h1 data-testid="case-completed-heading" className="overview-title">
                    {copy.completedHeading}
                  </h1>
                  <p className="overview-subtitle">{copy.completedSubtitle}</p>
                </div>

                {actionError ? (
                  <div data-testid="case-action-error" role="alert" className="alert-error overview-alert">
                    {actionError}
                  </div>
                ) : null}

                <div className="case-completion-banner">
                  <p className="case-completion-title">{copy.completedBannerTitle}</p>
                  <p className="case-completion-text">{copy.completedBannerText}</p>
                </div>

                {isExam ? (
                  showReviewButton ? (
                    <div className="case-completed-review-row">
                      <button
                        type="button"
                        data-testid="review-case-button"
                        onClick={() => setShowReviewModal(true)}
                        className="case-secondary-button"
                      >
                        {copy.reviewButtonLabel}
                      </button>
                    </div>
                  ) : null
                ) : (
                  <div className="case-surface-card">
                    <h2 className="case-card-heading">{t('practice.reflectionHeading')}</h2>
                    <ul className="case-reflection-list">
                      <li>{t('practice.reflectionItem1')}</li>
                      <li>{t('practice.reflectionItem2')}</li>
                      <li>{t('practice.reflectionItem3')}</li>
                    </ul>
                  </div>
                )}

                <div className="case-footer">
                  <button
                    type="button"
                    data-testid="completed-retry-button"
                    disabled={isBusy}
                    onClick={() => {
                      if (isExam) {
                        void handleResetCompletedExam();
                      } else {
                        handleRetryCompletedCase();
                      }
                    }}
                    className="case-secondary-button"
                  >
                    {isExam && isBusy ? t('common.restarting') : copy.completedRetryLabel}
                  </button>
                  <button
                    type="button"
                    data-testid="completed-overview-button"
                    onClick={() => navigate(backToOverviewPath)}
                    className="case-primary-button"
                  >
                    {t('common.toOverview')}
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <PracticeModals
        copy={copy}
        isExam={isExam}
        hasBackground={hasBackground}
        caseName={caseName}
        caseData={caseData}
        terms={terms}
        showReviewModal={showReviewModal}
        showInterruptModal={showInterruptModal}
        reviewModalRef={reviewModalRef}
        interruptModalRef={interruptModalRef}
        onCloseReview={closeReviewModal}
        onCloseInterrupt={closeInterruptModal}
        onConfirmInterrupt={() => navigate(backToOverviewPath)}
      />
    </div>
  );
}
