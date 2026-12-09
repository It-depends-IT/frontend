import {
  createBlankOptionDraft,
  EditableOptionDraft,
  MultipleChoiceStepDraft,
} from '../../utils/stepEditorState';
import { StepFeedbackTabs } from '../StepFeedbackTabs';

type MultipleChoiceStepEditorProps = {
  draft: MultipleChoiceStepDraft;
  readOnly: boolean;
  onChange: (nextDraft: MultipleChoiceStepDraft) => void;
};

// Single-column Meerkeuzevraag editor supporting multi-select Juist checkboxes and tabbed feedback (spec 23)
export function MultipleChoiceStepEditor({
  draft,
  readOnly,
  onChange,
}: MultipleChoiceStepEditorProps) {
  const correctCount = draft.options.filter((opt) => opt.isCorrect).length;

  // Update a single answer option immutably
  function updateOption(optionId: string, updater: (opt: EditableOptionDraft) => EditableOptionDraft) {
    onChange({
      ...draft,
      options: draft.options.map((opt) => (opt.id === optionId ? updater(opt) : opt)),
    });
  }

  // Add a new answer option to the multi-select list
  function handleAddOption() {
    onChange({
      ...draft,
      options: [...draft.options, createBlankOptionDraft('MULTIPLE_CHOICE', draft.options.length)],
    });
  }

  // Remove an option when more than 2 options exist
  function handleRemoveOption(optionId: string) {
    if (draft.options.length <= 2) {
      return;
    }
    onChange({
      ...draft,
      options: draft.options.filter((opt) => opt.id !== optionId),
    });
  }

  return (
    <div className="cms-step-options-list" data-testid="cms-step-editor-multiple-choice">
      <section className="cms-step-card">
        <div className="cms-step-field">
          <label htmlFor="cms-mc-step-title" className="cms-step-label">
            Staptitel (voor de flowchart)
          </label>
          <input
            id="cms-mc-step-title"
            data-testid="cms-step-title-input"
            type="text"
            value={draft.stepTitle}
            disabled={readOnly}
            placeholder={draft.defaultTitle}
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, stepTitle: event.target.value })}
          />
        </div>

        <div className="cms-step-field">
          <label htmlFor="cms-mc-question-text" className="cms-step-label">
            Vraagtekst
          </label>
          <input
            id="cms-mc-question-text"
            data-testid="cms-mc-question-text-input"
            type="text"
            value={draft.questionText}
            disabled={readOnly}
            placeholder="Bijv. Wat doe je nadat het bloedverlies afneemt?"
            className="cms-step-input cms-step-input--strong"
            onChange={(event) => onChange({ ...draft, questionText: event.target.value })}
          />
        </div>

        <div className="cms-step-field">
          <label htmlFor="cms-mc-instruction" className="cms-step-label">
            Toelichting / instructie onder de vraag (optioneel)
          </label>
          <input
            id="cms-mc-instruction"
            data-testid="cms-mc-instruction-input"
            type="text"
            value={draft.instruction}
            disabled={readOnly}
            placeholder="Bijv. Er zijn meerdere antwoorden juist. Selecteer alle passende vervolgstappen."
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, instruction: event.target.value })}
          />
        </div>
      </section>

      {correctCount === 0 ? (
        <div
          role="status"
          data-testid="cms-mc-no-correct-banner"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          Er is nog geen antwoord gemarkeerd als juist. Je kunt dit concept wel al opslaan.
        </div>
      ) : null}

      <section className="cms-step-card">
        <div className="cms-step-section-head">
          <div>
            <h2 className="cms-step-section-title">
              Antwoordopties ({correctCount} gemarkeerd als juist)
            </h2>
            <p className="cms-step-hint">Vink alle juiste antwoorden aan.</p>
          </div>
          {!readOnly ? (
            <button
              type="button"
              data-testid="cms-mc-add-option"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={handleAddOption}
            >
              + Optie toevoegen
            </button>
          ) : null}
        </div>

        <div className="cms-step-options-list">
          {draft.options.map((option, index) => {
            const letter = String.fromCharCode(65 + index);
            return (
              <div
                key={option.id}
                data-testid={`cms-mc-option-${index}`}
                className={`cms-step-option-row ${option.isCorrect ? 'cms-step-option-row--correct' : ''}`.trim()}
              >
                <span className="cms-step-option-letter" aria-hidden="true">
                  {letter}
                </span>

                <div className="cms-step-option-input-wrap">
                  <input
                    type="text"
                    aria-label={`Antwoordoptie ${letter}`}
                    data-testid={`cms-mc-option-text-${index}`}
                    value={option.text}
                    disabled={readOnly}
                    placeholder={`Antwoordoptie ${letter}`}
                    className="cms-step-input"
                    onChange={(event) =>
                      updateOption(option.id, (current) => ({
                        ...current,
                        text: event.target.value,
                      }))
                    }
                  />
                </div>

                <label
                  className={`cms-step-check-pill ${option.isCorrect ? 'cms-step-check-pill--active' : ''}`.trim()}
                >
                  <input
                    type="checkbox"
                    data-testid={`cms-mc-option-correct-${index}`}
                    checked={option.isCorrect}
                    disabled={readOnly}
                    onChange={(event) =>
                      updateOption(option.id, (current) => ({
                        ...current,
                        isCorrect: event.target.checked,
                      }))
                    }
                  />
                  <span>{option.isCorrect ? '✓ Juist' : 'Juist'}</span>
                </label>

                {!readOnly && draft.options.length > 2 ? (
                  <button
                    type="button"
                    data-testid={`cms-mc-remove-option-${index}`}
                    aria-label={`Verwijder optie ${letter}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                    onClick={() => handleRemoveOption(option.id)}
                  >
                    Verwijderen
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <StepFeedbackTabs
        correctLabel="Bij juiste selectie"
        incorrectLabel="Bij onvolledige of onjuiste selectie"
        correctHtml={draft.feedbackCorrectHtml}
        incorrectHtml={draft.feedbackIncorrectHtml}
        readOnly={readOnly}
        onChangeCorrect={(nextHtml) => onChange({ ...draft, feedbackCorrectHtml: nextHtml })}
        onChangeIncorrect={(nextHtml) => onChange({ ...draft, feedbackIncorrectHtml: nextHtml })}
      />
    </div>
  );
}
