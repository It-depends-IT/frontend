import { useId, useState } from 'react';

import { isRichTextEmpty } from '../utils/richText';
import { RichTextEditor } from './RichTextEditor';

type StepFeedbackTabsProps = {
  correctLabel: string;
  incorrectLabel: string;
  correctHtml: string;
  incorrectHtml: string;
  readOnly?: boolean;
  onChangeCorrect: (nextHtml: string) => void;
  onChangeIncorrect: (nextHtml: string) => void;
};

// Reusable anti-scroll tabbed Juist / Onjuist WYSIWYG feedback card shared by Vraag and Meerkeuzevraag (spec 23)
export function StepFeedbackTabs({
  correctLabel,
  incorrectLabel,
  correctHtml,
  incorrectHtml,
  readOnly = false,
  onChangeCorrect,
  onChangeIncorrect,
}: StepFeedbackTabsProps) {
  const [activeTab, setActiveTab] = useState<'correct' | 'incorrect'>('correct');
  const panelId = useId();
  const correctTabId = `${panelId}-tab-correct`;
  const incorrectTabId = `${panelId}-tab-incorrect`;

  const isCorrectTab = activeTab === 'correct';
  const correctFilled = !isRichTextEmpty(correctHtml);
  const incorrectFilled = !isRichTextEmpty(incorrectHtml);

  return (
    <section
      aria-label="Feedback"
      data-testid="cms-step-feedback-tabs"
      className={`cms-step-feedback-card ${isCorrectTab ? 'cms-step-feedback-card--correct' : 'cms-step-feedback-card--incorrect'}`}
    >
      <div className="cms-step-feedback-tabs" role="tablist" aria-label="Feedbacktype">
        <button
          id={correctTabId}
          type="button"
          role="tab"
          aria-selected={isCorrectTab}
          aria-controls={panelId}
          data-testid="cms-step-feedback-tab-correct"
          className={`cms-step-tab-btn ${isCorrectTab ? 'cms-step-tab-btn--correct' : ''}`.trim()}
          onClick={() => setActiveTab('correct')}
        >
          <span>&#10003; {correctLabel}</span>
          <span className="cms-step-tab-status">
            &middot; {correctFilled ? 'ingevuld' : 'leeg'}
          </span>
        </button>

        <button
          id={incorrectTabId}
          type="button"
          role="tab"
          aria-selected={!isCorrectTab}
          aria-controls={panelId}
          data-testid="cms-step-feedback-tab-incorrect"
          className={`cms-step-tab-btn ${!isCorrectTab ? 'cms-step-tab-btn--incorrect' : ''}`.trim()}
          onClick={() => setActiveTab('incorrect')}
        >
          <span>{incorrectLabel}</span>
          <span className="cms-step-tab-status">
            &middot; {incorrectFilled ? 'ingevuld' : 'leeg'}
          </span>
        </button>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={isCorrectTab ? correctTabId : incorrectTabId}
      >
        {isCorrectTab ? (
          <RichTextEditor
            key="feedback-correct"
            label={correctLabel}
            hint="Getoond in het groene kader na een juist antwoord."
            value={correctHtml}
            readOnly={readOnly}
            testId="cms-step-feedback-correct-editor"
            onChange={onChangeCorrect}
          />
        ) : (
          <RichTextEditor
            key="feedback-incorrect"
            label={incorrectLabel}
            hint="Kalm en leerzaam — zonder schuldgevoel."
            value={incorrectHtml}
            readOnly={readOnly}
            testId="cms-step-feedback-incorrect-editor"
            onChange={onChangeIncorrect}
          />
        )}
      </div>
    </section>
  );
}
