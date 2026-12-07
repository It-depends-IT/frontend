import {
  createBlankOptionDraft,
  EditableOptionDraft,
  QuestionStepDraft,
} from '../../utils/stepEditorState';
import { StepFeedbackTabs } from '../StepFeedbackTabs';
import { StepImageUploadField } from '../StepImageUploadField';

type QuestionStepEditorProps = {
  token: string;
  draft: QuestionStepDraft;
  readOnly: boolean;
  onChange: (nextDraft: QuestionStepDraft) => void;
};

// Unified Vraag editor supporting text-only (TRUE_FALSE) and image cards (IMAGE) inside one node (spec 23)
export function QuestionStepEditor({
  token,
  draft,
  readOnly,
  onChange,
}: QuestionStepEditorProps) {
  // Update a single option field while preserving all sibling options immutably
  function updateOption(optionId: string, updater: (opt: EditableOptionDraft) => EditableOptionDraft) {
    onChange({
      ...draft,
      options: draft.options.map((opt) => (opt.id === optionId ? updater(opt) : opt)),
    });
  }

  // Mark exactly one answer option as Juist (single-select radio behavior)
  function handleSelectCorrect(optionId: string) {
    onChange({
      ...draft,
      options: draft.options.map((opt) => ({
        ...opt,
        isCorrect: opt.id === optionId,
      })),
    });
  }

  // Add a new option slot to the question
  function handleAddOption() {
    onChange({
      ...draft,
      options: [...draft.options, createBlankOptionDraft('QUESTION', draft.options.length)],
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
    <div className="cms-step-options-list" data-testid="cms-step-editor-question">
      <section className="cms-step-card">
        <div className="cms-step-field">
          <label htmlFor="cms-question-step-title" className="cms-step-label">
            Staptitel (voor de flowchart)
          </label>
          <input
            id="cms-question-step-title"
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
          <label htmlFor="cms-question-text" className="cms-step-label">
            Vraagtekst
          </label>
          <input
            id="cms-question-text"
            data-testid="cms-question-text-input"
            type="text"
            value={draft.questionText}
            disabled={readOnly}
            placeholder="Bijv. Was het bloedverlies rond de bevalling een fluxus?"
            className="cms-step-input cms-step-input--strong"
            onChange={(event) => onChange({ ...draft, questionText: event.target.value })}
          />
        </div>

        <div className="cms-step-field">
          <label htmlFor="cms-question-instruction" className="cms-step-label">
            Toelichting / instructie onder de vraag (optioneel)
          </label>
          <input
            id="cms-question-instruction"
            data-testid="cms-question-instruction-input"
            type="text"
            value={draft.instruction}
            disabled={readOnly}
            placeholder="Bijv. Gebruik hier de Nederlandse afkapwaarde: 1000 ml binnen 24 uur."
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, instruction: event.target.value })}
          />
        </div>

        <label className="cms-step-toggle-row">
          <input
            type="checkbox"
            data-testid="cms-question-images-toggle"
            checked={draft.useImages}
            disabled={readOnly}
            className="cms-step-toggle-input"
            onChange={(event) => onChange({ ...draft, useImages: event.target.checked })}
          />
          <span>
            <strong className="cms-step-label">Afbeeldingen bij antwoorden tonen</strong>
            <span className="cms-step-hint" style={{ display: 'block' }}>
              Schakel in om antwoordopties als kaarten met optionele afbeeldingen weer te geven.
            </span>
          </span>
        </label>
      </section>

      <section className="cms-step-card">
        <div className="cms-step-section-head">
          <h2 className="cms-step-section-title">Antwoordopties (kies 1 juist antwoord)</h2>
          {!readOnly ? (
            <button
              type="button"
              data-testid="cms-question-add-option"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={handleAddOption}
            >
              + Optie toevoegen
            </button>
          ) : null}
        </div>

        {draft.useImages ? (
          <div className="cms-step-image-grid" data-testid="cms-question-image-grid">
            {draft.options.map((option, index) => {
              const letter = String.fromCharCode(65 + index);
              return (
                <div
                  key={option.id}
                  data-testid={`cms-question-option-${index}`}
                  className={`cms-step-image-card ${option.isCorrect ? 'cms-step-image-card--correct' : ''}`.trim()}
                >
                  <div className="cms-step-image-card-head">
                    <span className="cms-step-option-letter" style={{ width: 'auto' }}>
                      Optie {letter}
                    </span>
                    {!readOnly && draft.options.length > 2 ? (
                      <button
                        type="button"
                        data-testid={`cms-question-remove-option-${index}`}
                        aria-label={`Verwijder optie ${letter}`}
                        className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                        onClick={() => handleRemoveOption(option.id)}
                      >
                        Verwijderen
                      </button>
                    ) : null}
                  </div>

                  <StepImageUploadField
                    token={token}
                    label={`Afbeelding voor optie ${letter}`}
                    imageUuid={option.imageUuid}
                    imageUrl={option.imageUrl}
                    imageFilename={option.imageFilename}
                    altText={option.text.trim() || `Optie ${letter}`}
                    readOnly={readOnly}
                    testId={`cms-question-option-upload-${index}`}
                    onUploaded={(asset) =>
                      updateOption(option.id, (current) => ({
                        ...current,
                        imageUuid: asset.uuid,
                        imageUrl: asset.path ?? null,
                        imageFilename: asset.filename ?? null,
                      }))
                    }
                    onRemove={() =>
                      updateOption(option.id, (current) => ({
                        ...current,
                        imageUuid: null,
                        imageUrl: null,
                        imageFilename: null,
                      }))
                    }
                  />

                  <input
                    type="text"
                    aria-label={`Onderschrift voor optie ${letter}`}
                    data-testid={`cms-question-option-text-${index}`}
                    value={option.text}
                    disabled={readOnly}
                    placeholder={`Onderschrift optie ${letter}`}
                    className="cms-step-input"
                    onChange={(event) =>
                      updateOption(option.id, (current) => ({
                        ...current,
                        text: event.target.value,
                      }))
                    }
                  />

                  <label
                    className={`cms-step-check-pill ${option.isCorrect ? 'cms-step-check-pill--active' : ''}`.trim()}
                  >
                    <input
                      type="radio"
                      name="cms-question-correct-option"
                      data-testid={`cms-question-option-correct-${index}`}
                      checked={option.isCorrect}
                      disabled={readOnly}
                      onChange={() => handleSelectCorrect(option.id)}
                    />
                    <span>{option.isCorrect ? '✓ Juiste antwoord' : 'Markeer als juist'}</span>
                  </label>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="cms-step-options-list" data-testid="cms-question-text-options">
            {draft.options.map((option, index) => {
              const letter = String.fromCharCode(65 + index);
              return (
                <div
                  key={option.id}
                  data-testid={`cms-question-option-${index}`}
                  className={`cms-step-option-row ${option.isCorrect ? 'cms-step-option-row--correct' : ''}`.trim()}
                >
                  <span className="cms-step-option-letter" aria-hidden="true">
                    {letter}
                  </span>

                  <div className="cms-step-option-input-wrap">
                    <input
                      type="text"
                      aria-label={`Antwoordoptie ${letter}`}
                      data-testid={`cms-question-option-text-${index}`}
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
                      type="radio"
                      name="cms-question-correct-option"
                      data-testid={`cms-question-option-correct-${index}`}
                      checked={option.isCorrect}
                      disabled={readOnly}
                      onChange={() => handleSelectCorrect(option.id)}
                    />
                    <span>{option.isCorrect ? '✓ Juist' : 'Juist'}</span>
                  </label>

                  {!readOnly && draft.options.length > 2 ? (
                    <button
                      type="button"
                      data-testid={`cms-question-remove-option-${index}`}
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
        )}
      </section>

      <StepFeedbackTabs
        correctLabel="Bij juist antwoord"
        incorrectLabel="Bij onjuist antwoord"
        correctHtml={draft.feedbackCorrectHtml}
        incorrectHtml={draft.feedbackIncorrectHtml}
        readOnly={readOnly}
        onChangeCorrect={(nextHtml) => onChange({ ...draft, feedbackCorrectHtml: nextHtml })}
        onChangeIncorrect={(nextHtml) => onChange({ ...draft, feedbackIncorrectHtml: nextHtml })}
      />
    </div>
  );
}
