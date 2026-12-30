import { RefObject } from 'react';

import { useTranslation } from '../context/PreferencesContext';
import { CourseCase, CourseTerm } from '../services/coursesService';
import { PracticeCopy } from '../utils/practiceRunner';
import { RichTextContent } from './RichTextContent';

type PracticeModalsProps = {
  copy: PracticeCopy;
  isExam: boolean;
  hasBackground: boolean;
  caseName: string;
  caseData: CourseCase | null;
  terms: CourseTerm[];
  showReviewModal: boolean;
  showInterruptModal: boolean;
  reviewModalRef: RefObject<HTMLDivElement | null>;
  interruptModalRef: RefObject<HTMLDivElement | null>;
  onCloseReview: () => void;
  onCloseInterrupt: () => void;
  onConfirmInterrupt: () => void;
};

export function PracticeModals({
  copy,
  isExam,
  hasBackground,
  caseName,
  caseData,
  terms,
  showReviewModal,
  showInterruptModal,
  reviewModalRef,
  interruptModalRef,
  onCloseReview,
  onCloseInterrupt,
  onConfirmInterrupt,
}: PracticeModalsProps) {
  const { t } = useTranslation();
  const showReviewBackgroundText = !isExam || hasBackground;
  const reviewHtml = isExam
    ? caseData?.background_text?.trim() || ''
    : caseData?.background_text?.trim() ||
      caseData?.description?.trim() ||
      t('practice.noBackgroundText');

  return (
    <>
      {showReviewModal && caseData ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          data-testid="review-case-modal"
          onClick={onCloseReview}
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
            {showReviewBackgroundText ? (
              <RichTextContent className="case-body-text" html={reviewHtml} />
            ) : null}
            {terms.length > 0 ? (
              <div className="case-modal-terms">
                <h3 className="case-modal-subheading">{t('practice.glossary')}</h3>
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
                onClick={onCloseReview}
                className="case-primary-button"
              >
                {t('common.close')}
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
          onClick={onCloseInterrupt}
        >
          <div
            ref={interruptModalRef}
            tabIndex={-1}
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="interrupt-modal-title" className="modal-title">
              {copy.interruptTitle}
            </h2>
            <p className="modal-helper">{copy.interruptHelper}</p>
            <div className="case-modal-actions">
              <button
                type="button"
                data-testid="cancel-interrupt-button"
                onClick={onCloseInterrupt}
                className="case-secondary-button"
              >
                {copy.interruptCancelLabel}
              </button>
              <button
                type="button"
                data-testid="confirm-interrupt-button"
                onClick={onConfirmInterrupt}
                className="case-primary-button"
              >
                {t('common.toOverview')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
