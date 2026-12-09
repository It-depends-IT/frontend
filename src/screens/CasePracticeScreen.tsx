import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import babyIllustration from '../assets/images/baby-illustration.png';
import { AppHeader } from '../components/AppHeader';
import { RichTextContent } from '../components/RichTextContent';
import { useAuth } from '../context/AuthContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { ApiError } from '../services/apiClient';
import {
  clearReplayState,
  getLocalReplayQuestion,
  getLocalReplayStartQuestion,
  readReplayState,
  saveReplayState,
  submitLocalReplayAnswer,
} from '../services/caseReplay';
import {
  CourseCase,
  CourseQuestion,
  CourseTerm,
  QuestionType,
  getCurrentQuestion,
  getModuleCase,
  listCaseTerms,
  mapCoursesError,
  saveLastOpenedCaseId,
  startCase,
  submitQuestionAnswer,
} from '../services/coursesService';
import { sanitizeAssetUrl } from '../utils/urlSecurity';

type PracticePhase = 'intro' | 'background' | 'question' | 'completed';

type AnswerFeedback =
  | { outcome: 'next'; nextQuestion: CourseQuestion; explanation?: string }
  | { outcome: 'completed'; explanation?: string }
  | { outcome: 'failed'; explanation?: string };

type AnsweredStep = {
  question: CourseQuestion;
  selectedOptionId: string;
  feedback: AnswerFeedback;
};

function getQuestionTypeLabel(type: QuestionType): string {
  switch (type) {
    case 'TRUE_FALSE':
      return 'Ja / Nee';
    case 'IMAGE':
      return 'Kies de juiste handeling';
    default:
      return 'Kies een antwoord';
  }
}

export function CasePracticeScreen() {
  const { moduleId, caseId } = useParams<{ moduleId: string; caseId: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [caseData, setCaseData] = useState<CourseCase | null>(null);
  const [terms, setTerms] = useState<CourseTerm[]>([]);
  const [phase, setPhase] = useState<PracticePhase>('intro');
  const [currentQuestion, setCurrentQuestion] = useState<CourseQuestion | null>(null);
  const [questionHistory, setQuestionHistory] = useState<AnsweredStep[]>([]);
  const [stepNumber, setStepNumber] = useState(1);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [previousAttemptFailed, setPreviousAttemptFailed] = useState(false);
  const [isReplayMode, setIsReplayMode] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showInterruptModal, setShowInterruptModal] = useState(false);
  const reviewModalRef = useRef<HTMLDivElement | null>(null);
  const interruptModalRef = useRef<HTMLDivElement | null>(null);

  const closeReviewModal = useCallback(() => setShowReviewModal(false), []);
  const closeInterruptModal = useCallback(() => setShowInterruptModal(false), []);

  useFocusTrap(reviewModalRef, showReviewModal && caseData !== null, closeReviewModal);
  useFocusTrap(interruptModalRef, showInterruptModal, closeInterruptModal);

  const loadCase = useCallback(async () => {
    if (!token || !moduleId || !caseId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setActionError(null);
    setFeedback(null);
    setSelectedOptionId(null);
    setCurrentQuestion(null);
    setQuestionHistory([]);

    try {
      const [fetchedCase, fetchedTerms] = await Promise.all([
        getModuleCase(token, moduleId, caseId),
        listCaseTerms(token, moduleId, caseId),
      ]);
      setCaseData(fetchedCase);
      setTerms(fetchedTerms);
      saveLastOpenedCaseId(moduleId, caseId);

      const status = fetchedCase.progress.status;
      if (status === 'COMPLETED') {
        const savedReplay = readReplayState(moduleId, caseId);
        const replayQuestion = savedReplay
          ? getLocalReplayQuestion(fetchedCase.name, fetchedCase.uuid, savedReplay.currentQuestionId)
          : null;
        if (savedReplay && replayQuestion) {
          setIsReplayMode(true);
          setCurrentQuestion(replayQuestion);
          setStepNumber(savedReplay.stepNumber);
          setPreviousAttemptFailed(false);
          setPhase('question');
        } else {
          setIsReplayMode(false);
          setPreviousAttemptFailed(false);
          setPhase('completed');
        }
      } else if (status === 'DOING' || status === 'EXTENDED') {
        clearReplayState(moduleId, caseId);
        setIsReplayMode(false);
        const question = await getCurrentQuestion(token, moduleId, caseId);
        setCurrentQuestion(question);
        setStepNumber(1);
        setPreviousAttemptFailed(false);
        setPhase('question');
      } else {
        clearReplayState(moduleId, caseId);
        setIsReplayMode(false);
        setPreviousAttemptFailed(status === 'FAILED');
        setPhase('intro');
      }
    } catch (err) {
      setErrorMessage(mapCoursesError(err));
    } finally {
      setIsLoading(false);
    }
  }, [token, moduleId, caseId]);

  useEffect(() => {
    void loadCase();
  }, [loadCase]);

  function beginLocalReplay() {
    if (!moduleId || !caseId || !caseData) {
      return false;
    }
    const startQuestion = getLocalReplayStartQuestion(caseData.name, caseData.uuid);
    if (!startQuestion) {
      return false;
    }
    setIsReplayMode(true);
    setCurrentQuestion(startQuestion);
    setQuestionHistory([]);
    setStepNumber(1);
    setSelectedOptionId(null);
    setFeedback(null);
    setPreviousAttemptFailed(false);
    saveReplayState(moduleId, caseId, {
      currentQuestionId: startQuestion.uuid,
      stepNumber: 1,
    });
    saveLastOpenedCaseId(moduleId, caseId);
    setPhase('question');
    return true;
  }

  function handleRetryCompletedCase() {
    setActionError(null);
    setFeedback(null);
    setSelectedOptionId(null);
    setCurrentQuestion(null);
    setQuestionHistory([]);
    setPreviousAttemptFailed(false);
    setPhase('intro');
  }

  async function handleStartOrRestart() {
    if (!token || !moduleId || !caseId || isBusy) {
      return;
    }

    if (phase === 'background' && currentQuestion && !previousAttemptFailed && feedback?.outcome !== 'failed') {
      setActionError(null);
      setPhase('question');
      return;
    }

    if (isReplayMode) {
      if (!beginLocalReplay()) {
        setActionError('Deze casus kan op dit moment niet opnieuw worden gestart.');
      }
      return;
    }

    setIsBusy(true);
    setActionError(null);
    try {
      const progress = await startCase(token, moduleId, caseId);
      const question = await getCurrentQuestion(token, moduleId, caseId);
      clearReplayState(moduleId, caseId);
      setIsReplayMode(false);
      setCaseData((prev) => (prev ? { ...prev, progress } : prev));
      setCurrentQuestion(question);
      setQuestionHistory([]);
      setStepNumber(1);
      setSelectedOptionId(null);
      setFeedback(null);
      setPreviousAttemptFailed(false);
      setPhase('question');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && beginLocalReplay()) {
        return;
      }
      setActionError(mapCoursesError(err));
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSubmitAnswer() {
    if (!token || !moduleId || !caseId || !currentQuestion || !selectedOptionId || isBusy) {
      return;
    }

    if (isReplayMode && caseData) {
      const result = submitLocalReplayAnswer(
        caseData.name,
        caseData.uuid,
        currentQuestion.uuid,
        selectedOptionId,
        caseData.progress,
      );
      if (!result) {
        setActionError('Antwoord kon niet worden verwerkt. Probeer het opnieuw.');
        return;
      }

      if (result.progress.status === 'FAILED' || result.correct === false) {
        setFeedback({ outcome: 'failed', explanation: result.explanation });
      } else if (result.progress.status === 'COMPLETED' || !result.next_question) {
        clearReplayState(moduleId, caseId);
        setIsReplayMode(false);
        setFeedback({ outcome: 'completed' });
      } else {
        saveReplayState(moduleId, caseId, {
          currentQuestionId: result.next_question.uuid,
          stepNumber: stepNumber + 1,
        });
        setFeedback({ outcome: 'next', nextQuestion: result.next_question });
      }
      return;
    }

    setIsBusy(true);
    setActionError(null);
    try {
      const result = await submitQuestionAnswer(
        token,
        moduleId,
        caseId,
        currentQuestion.uuid,
        selectedOptionId,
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
      setActionError(mapCoursesError(err));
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
          selectedOptionId: selectedOptionId ?? '',
          feedback,
        },
      ]);
      setCurrentQuestion(feedback.nextQuestion);
      setStepNumber((prev) => prev + 1);
      setSelectedOptionId(null);
      setFeedback(null);
      setActionError(null);
    } else if (feedback.outcome === 'completed') {
      setFeedback(null);
      setSelectedOptionId(null);
      setPhase('completed');
    }
  }

  function handlePreviousStep() {
    if (isBusy) {
      return;
    }

    setActionError(null);
    if (questionHistory.length > 0) {
      const previous = questionHistory[questionHistory.length - 1];
      setQuestionHistory((prev) => prev.slice(0, -1));
      setCurrentQuestion(previous.question);
      setSelectedOptionId(previous.selectedOptionId);
      setFeedback(previous.feedback);
      setStepNumber((prev) => Math.max(1, prev - 1));
      return;
    }

    setPhase('background');
  }

  function handleHelpClick() {
    setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.');
  }

  function handleSettingsClick() {
    setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.');
  }

  const backToOverviewPath = moduleId ? `/modules/${moduleId}` : '/modules';
  const caseName = caseData?.name?.trim() || 'Oefencasus';

  return (
    <div className="overview-page">
      <AppHeader
        variant="nurse"
        title={caseName}
        onHelpClick={handleHelpClick}
        onSettingsClick={handleSettingsClick}
      />

      <main id="main-content" tabIndex={-1} className="case-main">
        {infoMessage ? (
          <div data-testid="case-info" role="status" className="alert-info overview-alert">
            {infoMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div data-testid="case-loading" className="overview-empty" role="status" aria-label="Casus laden">
            <div className="spinner" />
            <p className="overview-empty-text">Casus laden…</p>
          </div>
        ) : errorMessage || !caseData ? (
          <div data-testid="case-error" className="overview-empty">
            <div role="alert" className="alert-error overview-alert">
              {errorMessage || 'Deze casus kon niet worden geladen.'}
            </div>
            <div className="case-error-actions">
              <button
                type="button"
                data-testid="case-retry-load-button"
                onClick={() => void loadCase()}
                className="case-secondary-button"
              >
                Opnieuw proberen
              </button>
              <button
                type="button"
                data-testid="case-back-overview-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-primary-button"
              >
                Naar overzicht
              </button>
            </div>
          </div>
        ) : phase === 'intro' ? (
          <section data-testid="case-intro-step" className="case-step">
            <div className="case-heading">
              <span className="case-eyebrow">CASUS · OEFENEN</span>
              <h1 data-testid="case-title" className="overview-title">
                {caseName}
              </h1>
              {caseData.description?.trim() ? (
                <RichTextContent html={caseData.description} className="overview-subtitle" />
              ) : null}
            </div>

            {previousAttemptFailed ? (
              <div data-testid="case-failed-notice" role="status" className="alert-info overview-alert">
                Je vorige poging is niet afgerond. Lees de casus rustig door en probeer het opnieuw.
              </div>
            ) : null}

            <div className="case-two-col">
              <div className="case-intro-card">
                <h2 className="case-card-heading">Oefen stap voor stap</h2>
                <ol className="case-step-list">
                  <li>Lees de achtergrond en de actuele situatie.</li>
                  <li>Maak keuzes bij de vragen in deze casus.</li>
                  <li>Bekijk de feedback en uitleg bij je keuze.</li>
                  <li>Reflecteer op je aanpak.</li>
                </ol>
                <p className="case-privacy-note">
                  Je antwoorden blijven privé. Je leidinggevende ziet alleen of je de casus hebt
                  gestart of afgerond.
                </p>
              </div>

              <div className="case-meta-card">
                <img src={babyIllustration} alt="" aria-hidden="true" className="case-meta-img" />
                <p className="case-meta-title">
                  {caseData.estimated_study_time !== null
                    ? `Geschatte tijd: ${caseData.estimated_study_time} min`
                    : 'Oefencasus'}
                </p>
                <p className="case-meta-note">
                  Onderwijsconcept · handelen volgens het lokale protocol.
                </p>
              </div>
            </div>

            <div className="case-footer">
              <button
                type="button"
                data-testid="case-intro-back-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-secondary-button"
              >
                Vorige
              </button>
              <button
                type="button"
                data-testid="case-intro-next-button"
                onClick={() => setPhase('background')}
                className="case-primary-button"
              >
                Volgende
              </button>
            </div>
          </section>
        ) : phase === 'background' ? (
          <section data-testid="case-background-step" className="case-step">
            <div className="case-heading">
              <span className="case-eyebrow">DE SITUATIE · ACHTERGROND</span>
              <h1 className="overview-title">Achtergrond van de casus</h1>
              <p className="overview-subtitle">
                Lees de achtergrond voordat je de vragen beantwoordt.
              </p>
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
                    'Geen aanvullende achtergrondtekst beschikbaar.'
                  }
                />
              </div>

              {terms.length > 0 ? (
                <aside data-testid="case-terms-box" className="case-surface-card" aria-label="Begrippenlijst">
                  <h2 className="case-card-heading">Begrippenlijst</h2>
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
                Vorige
              </button>
              <button
                type="button"
                data-testid="case-start-button"
                disabled={isBusy}
                onClick={() => void handleStartOrRestart()}
                className="case-primary-button"
              >
                {currentQuestion && !previousAttemptFailed
                  ? 'Verder met casus'
                  : isBusy
                    ? 'Starten…'
                    : 'Start casus'}
              </button>
            </div>
          </section>
        ) : phase === 'question' && currentQuestion ? (
          <section data-testid="case-question-step" className="case-step case-step--question">
            <div className="case-question-header">
              <span data-testid="case-step-label" className="case-eyebrow">
                VRAAG {stepNumber} · {getQuestionTypeLabel(currentQuestion.type).toUpperCase()}
              </span>
              <button
                type="button"
                data-testid="review-case-button"
                onClick={() => setShowReviewModal(true)}
                className="case-secondary-button case-secondary-button--compact"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M2 4h7a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
                  <path d="M22 4h-7a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h8z" />
                </svg>
                <span>Casus teruglezen</span>
              </button>
            </div>

            <h1 data-testid="question-text" className="case-question-title">
              {currentQuestion.description?.trim() || 'Kies het beste antwoord.'}
            </h1>

            {actionError ? (
              <div data-testid="case-action-error" role="alert" className="alert-error overview-alert">
                {actionError}
              </div>
            ) : null}

            <div
              data-testid="question-options"
              className="case-options-list"
              role="radiogroup"
              aria-label="Antwoordopties"
            >
              {currentQuestion.options.map((option, index) => {
                const letter = String.fromCharCode(65 + index);
                const isSelected = selectedOptionId === option.uuid;
                const isLocked = feedback !== null || isBusy;
                const isKnowledgeQuestion =
                  currentQuestion.type === 'TRUE_FALSE' || currentQuestion.type === 'IMAGE';
                let stateClass = '';
                if (isSelected && feedback) {
                  stateClass =
                    feedback.outcome === 'failed'
                      ? 'case-option--wrong'
                      : feedback.outcome === 'completed' || isKnowledgeQuestion
                        ? 'case-option--correct'
                        : 'case-option--selected';
                } else if (isSelected) {
                  stateClass = 'case-option--selected';
                }

                const safeImageUrl = sanitizeAssetUrl(option.image?.path);

                return (
                  <button
                    key={option.uuid}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`option-button-${option.uuid}`}
                    disabled={isLocked}
                    onClick={() => setSelectedOptionId(option.uuid)}
                    className={`case-option ${stateClass}`.trim()}
                  >
                    <span className="case-option-letter" aria-hidden="true">
                      {letter}
                    </span>
                    <span className="case-option-body">
                      {safeImageUrl ? (
                        <img
                          src={safeImageUrl}
                          alt={option.text?.trim() || `Optie ${letter}`}
                          className="case-option-image"
                        />
                      ) : null}
                      <span className="case-option-text">{option.text?.trim() || `Optie ${letter}`}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {feedback ? (
              <div
                data-testid="answer-feedback"
                role="status"
                className={
                  feedback.outcome === 'failed'
                    ? 'case-feedback case-feedback--error'
                    : feedback.outcome === 'completed' ||
                        currentQuestion.type === 'TRUE_FALSE' ||
                        currentQuestion.type === 'IMAGE'
                      ? 'case-feedback case-feedback--success'
                      : 'case-feedback case-feedback--warning'
                }
              >
                <p className="case-feedback-title">
                  {feedback.outcome === 'failed'
                    ? currentQuestion.type === 'TRUE_FALSE' || currentQuestion.type === 'IMAGE'
                      ? 'Onjuist antwoord'
                      : 'Niet de beste keuze in deze situatie'
                    : currentQuestion.type === 'TRUE_FALSE' || currentQuestion.type === 'IMAGE'
                      ? feedback.outcome === 'completed'
                        ? 'Juist gekozen - casus afgerond'
                        : 'Juist gekozen'
                      : feedback.outcome === 'completed'
                        ? 'Optimale handeling'
                        : 'Minder optimale handeling'}
                </p>
                <RichTextContent
                  className="case-feedback-text"
                  html={
                    feedback.outcome === 'failed'
                      ? feedback.explanation?.trim() ||
                        'Deze keuze past niet bij het juiste beleid in deze situatie. Probeer het scenario opnieuw.'
                      : currentQuestion.type === 'TRUE_FALSE' || currentQuestion.type === 'IMAGE'
                        ? feedback.outcome === 'completed'
                          ? feedback.explanation?.trim() ||
                            'Je hebt de laatste stap van deze casus succesvol afgerond.'
                          : feedback.explanation?.trim() ||
                            'Je antwoord is juist. Ga door naar de volgende stap.'
                        : feedback.outcome === 'completed'
                          ? feedback.explanation?.trim() ||
                            'Je hebt de casus met deze keuze succesvol afgerond.'
                          : feedback.explanation?.trim() ||
                            'Er is nog een vervolgstap nodig in deze situatie. Bekijk het vervolg om verder te gaan.'
                  }
                />
              </div>
            ) : null}

            <div className={feedback?.outcome === 'failed' ? 'case-footer' : 'case-footer case-footer--question'}>
              {feedback?.outcome === 'failed' ? (
                <>
                  <button
                    type="button"
                    data-testid="case-failed-overview-button"
                    onClick={() => navigate(backToOverviewPath)}
                    className="case-secondary-button"
                  >
                    Naar overzicht
                  </button>
                  <button
                    type="button"
                    data-testid="case-restart-button"
                    disabled={isBusy}
                    onClick={() => void handleStartOrRestart()}
                    className="case-primary-button"
                  >
                    {isBusy ? 'Opnieuw starten…' : 'Opnieuw proberen'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="case-previous-button"
                    disabled={isBusy}
                    onClick={handlePreviousStep}
                    className="case-secondary-button"
                  >
                    Vorige
                  </button>

                  <div className="case-footer-actions">
                    <button
                      type="button"
                      data-testid="submit-answer-button"
                      disabled={!selectedOptionId || feedback !== null || isBusy}
                      onClick={() => void handleSubmitAnswer()}
                      className="case-secondary-button case-check-button"
                    >
                      {isBusy ? 'Controleren…' : 'Controleer antwoord'}
                    </button>

                    <div className="case-footer-actions-row">
                      <button
                        type="button"
                        data-testid="case-interrupt-button"
                        disabled={isBusy}
                        onClick={() => setShowInterruptModal(true)}
                        className="case-secondary-button"
                      >
                        Onderbreken
                      </button>

                      <button
                        type="button"
                        data-testid="case-next-step-button"
                        disabled={!feedback || isBusy}
                        onClick={handleAdvanceStep}
                        className="case-primary-button"
                      >
                        {feedback?.outcome === 'completed'
                          ? 'Bekijk afronding'
                          : feedback?.outcome === 'next' &&
                              currentQuestion.type !== 'TRUE_FALSE' &&
                              currentQuestion.type !== 'IMAGE'
                            ? 'Bekijk vervolg'
                            : 'Volgende'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        ) : (
          <section data-testid="case-completed-step" className="case-step">
            <div className="case-heading">
              <span className="case-eyebrow">AFRONDING</span>
              <h1 data-testid="case-completed-heading" className="overview-title">
                Je hebt deze casus doorlopen
              </h1>
              <p className="overview-subtitle">
                Neem je inzichten mee naar een gesprek met je begeleider.
              </p>
            </div>

            <div className="case-completion-banner">
              <p className="case-completion-title">Afgerond is niet hetzelfde als bekwaam</p>
              <p className="case-completion-text">
                Deze oefencasus helpt je redeneren en reflecteren. Bespreek klinische keuzes en
                handelingen met je begeleider en volg het lokale protocol.
              </p>
            </div>

            <div className="case-surface-card">
              <h2 className="case-card-heading">Wat neem je mee?</h2>
              <ul className="case-reflection-list">
                <li>Welke signalen bepaalden jouw prioriteit?</li>
                <li>Wanneer organiseerde je extra hulp?</li>
                <li>Hoe verdeelde je de vervolgstappen binnen het team?</li>
              </ul>
            </div>

            <div className="case-footer">
              <button
                type="button"
                data-testid="completed-retry-button"
                onClick={handleRetryCompletedCase}
                className="case-secondary-button"
              >
                Opnieuw oefenen
              </button>
              <button
                type="button"
                data-testid="completed-overview-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-primary-button"
              >
                Naar overzicht
              </button>
            </div>
          </section>
        )}
      </main>

      {showReviewModal && caseData ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          data-testid="review-case-modal"
          onClick={closeReviewModal}
        >
          <div
            ref={reviewModalRef}
            tabIndex={-1}
            className="modal-card case-modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="review-modal-title" className="modal-title">
              {caseName}
            </h2>
            <RichTextContent
              className="case-body-text"
              html={
                caseData.background_text?.trim() ||
                caseData.description?.trim() ||
                'Geen aanvullende achtergrondtekst beschikbaar.'
              }
            />
            {terms.length > 0 ? (
              <div className="case-modal-terms">
                <h3 className="case-modal-subheading">Begrippenlijst</h3>
                <dl className="case-terms-list">
                  {terms.map((item) => (
                    <div key={item.uuid} className="case-term-item">
                      <dt className="case-term-name">{item.term}</dt>
                      <dd className="case-term-description">{item.description}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
            <div className="case-modal-actions">
              <button
                type="button"
                data-testid="close-review-modal-button"
                onClick={() => setShowReviewModal(false)}
                className="case-primary-button"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showInterruptModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="interrupt-modal-title"
          data-testid="interrupt-case-modal"
          onClick={closeInterruptModal}
        >
          <div
            ref={interruptModalRef}
            tabIndex={-1}
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="interrupt-modal-title" className="modal-title">
              Casus onderbreken?
            </h2>
            <p className="modal-helper">
              Je voortgang blijft bewaard. Je kunt deze casus later hervatten vanaf het overzicht.
            </p>
            <div className="case-modal-actions">
              <button
                type="button"
                data-testid="cancel-interrupt-button"
                onClick={() => setShowInterruptModal(false)}
                className="case-secondary-button"
              >
                Verder oefenen
              </button>
              <button
                type="button"
                data-testid="confirm-interrupt-button"
                onClick={() => navigate(backToOverviewPath)}
                className="case-primary-button"
              >
                Naar overzicht
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
