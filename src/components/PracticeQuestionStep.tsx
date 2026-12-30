import { useTranslation } from '../context/PreferencesContext';
import { CourseQuestion } from '../services/coursesService';
import {
  PracticeCopy,
  PracticeFeedback,
  getFeedbackContent,
  getNextStepButtonLabel,
  getPracticeAssetUrl,
  getQuestionTypeLabel,
  isKnowledgeQuestionType,
} from '../utils/practiceRunner';
import { RichTextContent } from './RichTextContent';

type PracticeQuestionStepProps = {
  copy: PracticeCopy;
  isExam: boolean;
  stepNumber: number;
  currentQuestion: CourseQuestion;
  selectedOptionIds: string[];
  feedback: PracticeFeedback | null;
  actionError: string | null;
  isBusy: boolean;
  showReviewButton: boolean;
  onOpenReview: () => void;
  onToggleOption: (optionId: string) => void;
  onSubmitAnswer: () => void;
  onAdvanceStep: () => void;
  onPreviousStep: () => void;
  onOpenInterrupt: () => void;
  onRestart: () => void;
  onBackToOverview: () => void;
};

export function PracticeQuestionStep({
  copy,
  isExam,
  stepNumber,
  currentQuestion,
  selectedOptionIds,
  feedback,
  actionError,
  isBusy,
  showReviewButton,
  onOpenReview,
  onToggleOption,
  onSubmitAnswer,
  onAdvanceStep,
  onPreviousStep,
  onOpenInterrupt,
  onRestart,
  onBackToOverview,
}: PracticeQuestionStepProps) {
  const { language, t } = useTranslation();
  const isMultiSelect = currentQuestion.type === 'MULTIPLE_ANSWER';
  const isKnowledge = isKnowledgeQuestionType(currentQuestion.type);
  const questionImageUrl = getPracticeAssetUrl(currentQuestion.image);
  const feedbackContent = feedback
    ? getFeedbackContent(feedback, currentQuestion.type, isExam, language)
    : null;

  return (
    <section data-testid="case-question-step" className="case-step case-step--question">
      <div className="case-question-header">
        <span data-testid="case-step-label" className="case-eyebrow">
          {t('practice.stepLabel', {
            step: stepNumber,
            type: getQuestionTypeLabel(currentQuestion.type, language).toUpperCase(),
          })}
        </span>
        {showReviewButton ? (
          <button
            type="button"
            data-testid="review-case-button"
            onClick={onOpenReview}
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
            <span>{copy.reviewButtonLabel}</span>
          </button>
        ) : null}
      </div>

      <h1 data-testid="question-text" className="case-question-title">
        {currentQuestion.description?.trim() || t('practice.fallbackQuestion')}
      </h1>

      {questionImageUrl ? (
        <img
          src={questionImageUrl}
          alt={currentQuestion.image?.filename?.trim() || t('practice.questionImageAlt')}
          data-testid="question-image"
          className="case-question-image"
        />
      ) : null}

      {isMultiSelect ? (
        <p data-testid="question-instruction" className="case-question-instruction">
          {t('practice.multiSelectInstruction')}
        </p>
      ) : null}

      {actionError ? (
        <div data-testid="case-action-error" role="alert" className="alert-error overview-alert">
          {actionError}
        </div>
      ) : null}

      <div
        data-testid="question-options"
        className="case-options-list"
        role={isMultiSelect ? 'group' : 'radiogroup'}
        aria-label={t('practice.optionsAriaLabel')}
      >
        {currentQuestion.options.map((option, index) => {
          const letter = String.fromCharCode(65 + index);
          const isSelected = selectedOptionIds.includes(option.uuid);
          const isLocked = feedback !== null || isBusy;
          let stateClass = '';
          if (isSelected && feedback) {
            stateClass =
              feedback.outcome === 'failed'
                ? 'case-option--wrong'
                : feedback.outcome === 'completed' || isKnowledge
                  ? 'case-option--correct'
                  : 'case-option--selected';
          } else if (isSelected) {
            stateClass = 'case-option--selected';
          }

          const safeImageUrl = getPracticeAssetUrl(option.image);
          const optionLabel = option.text?.trim() || t('practice.optionFallback', { letter });

          return (
            <button
              key={option.uuid}
              type="button"
              role={isMultiSelect ? 'checkbox' : 'radio'}
              aria-checked={isSelected}
              data-testid={`option-button-${option.uuid}`}
              disabled={isLocked}
              onClick={() => onToggleOption(option.uuid)}
              className={`case-option ${stateClass}`.trim()}
            >
              {isMultiSelect ? (
                <span
                  className={
                    isSelected
                      ? 'case-option-checkbox case-option-checkbox--checked'
                      : 'case-option-checkbox'
                  }
                  aria-hidden="true"
                >
                  {isSelected ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  ) : null}
                </span>
              ) : null}
              <span className="case-option-letter" aria-hidden="true">
                {letter}
              </span>
              <span className="case-option-body">
                {safeImageUrl ? (
                  <img
                    src={safeImageUrl}
                    alt={optionLabel}
                    data-testid={`option-image-${option.uuid}`}
                    className="case-option-image"
                  />
                ) : null}
                <span className="case-option-text">{optionLabel}</span>
              </span>
            </button>
          );
        })}
      </div>

      {feedbackContent ? (
        <div
          data-testid="answer-feedback"
          role="status"
          className={feedbackContent.toneClass}
        >
          <p className="case-feedback-title">{feedbackContent.title}</p>
          <RichTextContent className="case-feedback-text" html={feedbackContent.html} />
        </div>
      ) : null}

      <div className={feedback?.outcome === 'failed' ? 'case-footer' : 'case-footer case-footer--question'}>
        {feedback?.outcome === 'failed' ? (
          <>
            <button
              type="button"
              data-testid="case-failed-overview-button"
              onClick={onBackToOverview}
              className="case-secondary-button"
            >
              {t('common.toOverview')}
            </button>
            <button
              type="button"
              data-testid="case-restart-button"
              disabled={isBusy}
              onClick={onRestart}
              className="case-primary-button"
            >
              {isBusy ? t('common.restarting') : t('common.retry')}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              data-testid="case-previous-button"
              disabled={isBusy}
              onClick={onPreviousStep}
              className="case-secondary-button"
            >
              {t('common.previous')}
            </button>

            <div className="case-footer-actions">
              <button
                type="button"
                data-testid="submit-answer-button"
                disabled={selectedOptionIds.length === 0 || feedback !== null || isBusy}
                onClick={onSubmitAnswer}
                className="case-secondary-button case-check-button"
              >
                {isBusy ? t('practice.checkingAnswer') : t('practice.checkAnswer')}
              </button>

              <div className="case-footer-actions-row">
                <button
                  type="button"
                  data-testid="case-interrupt-button"
                  disabled={isBusy}
                  onClick={onOpenInterrupt}
                  className="case-secondary-button"
                >
                  {t('practice.interrupt')}
                </button>

                <button
                  type="button"
                  data-testid="case-next-step-button"
                  disabled={!feedback || isBusy}
                  onClick={onAdvanceStep}
                  className="case-primary-button"
                >
                  {getNextStepButtonLabel(feedback, currentQuestion.type, isExam, language)}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
