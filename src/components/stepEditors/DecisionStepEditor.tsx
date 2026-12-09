import { useEffect, useRef, useState } from 'react';

import { isRichTextEmpty } from '../../utils/richText';
import {
  CLINICAL_RATING_META,
  CLINICAL_RATING_ORDER,
  ClinicalRating,
  createBlankOptionDraft,
  DecisionStepDraft,
  EditableOptionDraft,
} from '../../utils/stepEditorState';
import { useIsDesktop } from '../../utils/useMediaQuery';
import { RichTextEditor } from '../RichTextEditor';

type DecisionStepEditorProps = {
  draft: DecisionStepDraft;
  readOnly: boolean;
  onChange: (nextDraft: DecisionStepDraft) => void;
};

type DeleteLinkedChoiceDialogProps = {
  choiceLetter: string;
  linkedTargetTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
};

// Accessible confirmation dialog before deleting a Beslismoment choice linked to a downstream step (spec 23)
function DeleteLinkedChoiceDialog({
  choiceLetter,
  linkedTargetTitle,
  onCancel,
  onConfirm,
}: DeleteLinkedChoiceDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-delete-choice-title"
        data-testid="cms-delete-linked-choice-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-delete-choice-title" className="modal-title">
          Gekoppelde keuze {choiceLetter} verwijderen?
        </h2>
        <p className="modules-dialog-body">
          Deze keuze is in de flowchart gekoppeld aan &ldquo;{linkedTargetTitle}&rdquo;. Als je
          keuze {choiceLetter} verwijdert, wordt die verbinding losgemaakt en blijft &ldquo;
          {linkedTargetTitle}&rdquo; op de flowchart staan als losgekoppelde stap.
        </p>
        <div className="cms-editor-modal-footer-row">
          <button
            ref={cancelRef}
            type="button"
            data-testid="cms-delete-choice-cancel"
            className="cms-editor-btn cms-editor-btn--outline"
            onClick={onCancel}
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-delete-choice-confirm"
            className="cms-editor-btn cms-editor-btn--danger-solid"
            onClick={onConfirm}
          >
            Keuze verwijderen
          </button>
        </div>
      </div>
    </div>
  );
}

// Beslismoment editor with desktop master-detail split, 4 action-focused clinical ratings, and mobile accordion (spec 23)
export function DecisionStepEditor({ draft, readOnly, onChange }: DecisionStepEditorProps) {
  const isDesktop = useIsDesktop();
  const [selectedId, setSelectedId] = useState<string>(draft.options[0]?.id ?? '');
  const [pendingDeleteOption, setPendingDeleteOption] = useState<{
    option: EditableOptionDraft;
    letter: string;
  } | null>(null);

  // Keep selectedId pointing to a valid option when options are added or removed
  const activeOption =
    draft.options.find((opt) => opt.id === selectedId) ?? draft.options[0] ?? null;
  const activeIndex = activeOption
    ? draft.options.findIndex((opt) => opt.id === activeOption.id)
    : -1;

  const optimalCount = draft.options.filter((opt) => opt.rating === 'OPTIMAL').length;

  // Update a single Beslismoment choice immutably
  function updateOption(optionId: string, updater: (opt: EditableOptionDraft) => EditableOptionDraft) {
    onChange({
      ...draft,
      options: draft.options.map((opt) => (opt.id === optionId ? updater(opt) : opt)),
    });
  }

  // Add a new choice using spec 23 smart defaults (1st OPTIMAL, additional AWKWARD) and select it
  function handleAddChoice() {
    const created = createBlankOptionDraft('DECISION', draft.options.length);
    onChange({
      ...draft,
      options: [...draft.options, created],
    });
    setSelectedId(created.id);
  }

  // Delete a choice immediately if unlinked, or prompt confirmation if linked in the flowchart
  function handleRequestDeleteChoice(option: EditableOptionDraft, letter: string) {
    if (draft.options.length <= 2) {
      return;
    }
    if (option.linkedTargetTitle || option.nextNodeId || option.endsCase) {
      setPendingDeleteOption({ option, letter });
      return;
    }
    deleteChoiceNow(option.id);
  }

  // Remove a choice from the draft and shift selection cleanly to the first remaining choice
  function deleteChoiceNow(optionId: string) {
    const remaining = draft.options.filter((opt) => opt.id !== optionId);
    onChange({
      ...draft,
      options: remaining,
    });
    if (selectedId === optionId) {
      setSelectedId(remaining[0]?.id ?? '');
    }
    setPendingDeleteOption(null);
  }

  // Render the focused single-choice detail panel (shared by desktop right pane and mobile expanded card)
  function renderChoiceDetail(option: EditableOptionDraft, index: number) {
    const letter = String.fromCharCode(65 + index);
    const meta = CLINICAL_RATING_META[option.rating];
    const isLinked = Boolean(option.linkedTargetTitle);

    return (
      <div
        className={`cms-step-detail-card ${meta.className}`}
        data-testid="cms-decision-detail-panel"
      >
        <div className="cms-step-section-head">
          <div className="cms-step-choice-chips">
            <span className="cms-step-option-letter" style={{ width: 'auto' }}>
              Keuze {letter}
            </span>
            <span className={`cms-step-rating-pill ${meta.pillClassName}`}>
              <span aria-hidden="true">{meta.icon}</span>
              <span>{meta.label}</span>
            </span>
            <span
              className={`cms-step-link-chip ${!isLinked ? 'cms-step-link-chip--unlinked' : ''}`.trim()}
            >
              {isLinked ? `Vervolgstap: → ${option.linkedTargetTitle}` : 'Nog niet gekoppeld'}
            </span>
          </div>

          {!readOnly && draft.options.length > 2 ? (
            <button
              type="button"
              data-testid={`cms-decision-delete-choice-${index}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
              onClick={() => handleRequestDeleteChoice(option, letter)}
            >
              Verwijder keuze
            </button>
          ) : null}
        </div>

        <div className="cms-step-field">
          <label htmlFor={`cms-decision-text-${option.id}`} className="cms-step-label">
            Antwoordtekst
          </label>
          <input
            id={`cms-decision-text-${option.id}`}
            data-testid="cms-decision-choice-text-input"
            type="text"
            value={option.text}
            disabled={readOnly}
            placeholder={`Tekst voor keuze ${letter}`}
            className="cms-step-input"
            onChange={(event) =>
              updateOption(option.id, (current) => ({
                ...current,
                text: event.target.value,
              }))
            }
          />
        </div>

        <div className="cms-step-field">
          <label htmlFor={`cms-decision-rating-${option.id}`} className="cms-step-label">
            Beoordeling
          </label>
          <select
            id={`cms-decision-rating-${option.id}`}
            data-testid="cms-decision-rating-select"
            value={option.rating}
            disabled={readOnly}
            className="cms-step-select"
            onChange={(event) => {
              const nextRating = event.target.value as ClinicalRating;
              updateOption(option.id, (current) => ({
                ...current,
                rating: nextRating,
                isCorrect: CLINICAL_RATING_META[nextRating].isCorrect,
              }));
            }}
          >
            {CLINICAL_RATING_ORDER.map((ratingKey) => {
              const item = CLINICAL_RATING_META[ratingKey];
              return (
                <option key={ratingKey} value={ratingKey}>
                  {item.icon} {item.label}
                </option>
              );
            })}
          </select>
        </div>

        <RichTextEditor
          key={`decision-feedback-${option.id}`}
          label={`Feedback bij keuze ${letter}`}
          hint="Getoond direct nadat de verpleegkundige deze keuze selecteert."
          value={option.explanationHtml}
          readOnly={readOnly}
          testId="cms-decision-feedback-editor"
          onChange={(nextHtml) =>
            updateOption(option.id, (current) => ({
              ...current,
              explanationHtml: nextHtml,
            }))
          }
        />
      </div>
    );
  }

  return (
    <div className="cms-step-options-list" data-testid="cms-step-editor-decision">
      <section className="cms-step-card">
        <div className="cms-step-field">
          <label htmlFor="cms-decision-step-title" className="cms-step-label">
            Staptitel (voor de flowchart)
          </label>
          <input
            id="cms-decision-step-title"
            data-testid="cms-step-title-input"
            type="text"
            value={draft.stepTitle}
            disabled={readOnly}
            placeholder={draft.defaultTitle}
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, stepTitle: event.target.value })}
          />
        </div>

        <div className="cms-step-grid-two">
          <div className="cms-step-field">
            <label htmlFor="cms-decision-question-text" className="cms-step-label">
              Vraagtekst (optioneel)
            </label>
            <input
              id="cms-decision-question-text"
              data-testid="cms-decision-question-text-input"
              type="text"
              value={draft.questionText}
              disabled={readOnly}
              placeholder="Bijv. Wat is je eerste handeling bij mevrouw C.?"
              className="cms-step-input cms-step-input--strong"
              onChange={(event) => onChange({ ...draft, questionText: event.target.value })}
            />
          </div>

          <div className="cms-step-field">
            <label htmlFor="cms-decision-instruction" className="cms-step-label">
              Toelichting / instructie
            </label>
            <input
              id="cms-decision-instruction"
              data-testid="cms-decision-instruction-input"
              type="text"
              value={draft.instruction}
              disabled={readOnly}
              placeholder="Bijv. Kies de optimale eerste handeling in deze situatie."
              className="cms-step-input"
              onChange={(event) => onChange({ ...draft, instruction: event.target.value })}
            />
          </div>
        </div>
      </section>

      {optimalCount === 0 ? (
        <div
          role="status"
          data-testid="cms-decision-no-optimal-banner"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          Let op voor publicatie: er is nog geen keuze gemarkeerd als Optimale handeling. Je kunt
          dit concept wel al opslaan.
        </div>
      ) : null}

      {isDesktop ? (
        <div className="cms-step-beslis-grid" data-testid="cms-decision-master-detail">
          <div className="cms-step-choice-list">
            <div className="cms-step-section-head">
              <h2 className="cms-step-section-title">Keuzes</h2>
              {!readOnly ? (
                <button
                  type="button"
                  data-testid="cms-decision-add-choice"
                  className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                  onClick={handleAddChoice}
                >
                  + Keuze toevoegen
                </button>
              ) : null}
            </div>

            {draft.options.map((option, index) => {
              const letter = String.fromCharCode(65 + index);
              const meta = CLINICAL_RATING_META[option.rating];
              const isSelected = activeOption?.id === option.id;
              const hasFeedback = !isRichTextEmpty(option.explanationHtml);
              const isLinked = Boolean(option.linkedTargetTitle);

              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  data-testid={`cms-decision-choice-row-${index}`}
                  className={`cms-step-choice-row ${meta.className} ${isSelected ? 'cms-step-choice-row--selected' : ''}`.trim()}
                  onClick={() => setSelectedId(option.id)}
                >
                  <span className="cms-step-option-letter" aria-hidden="true">
                    {letter}
                  </span>
                  <span className="cms-step-choice-row-body">
                    <span className="cms-step-choice-text">
                      {option.text.trim() || `Keuze ${letter} (nog leeg)`}
                    </span>
                    <span className="cms-step-choice-chips">
                      <span className={`cms-step-rating-pill ${meta.pillClassName}`}>
                        <span aria-hidden="true">{meta.icon}</span>
                        <span>{meta.label}</span>
                      </span>
                      <span
                        className={`cms-step-link-chip ${!isLinked ? 'cms-step-link-chip--unlinked' : ''}`.trim()}
                      >
                        {isLinked ? `→ ${option.linkedTargetTitle}` : 'Nog niet gekoppeld'}
                      </span>
                      <span
                        className={`cms-step-feedback-chip ${hasFeedback ? 'cms-step-feedback-chip--filled' : ''}`.trim()}
                      >
                        {hasFeedback ? '✓ Feedback' : 'Geen feedback'}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {activeOption && activeIndex >= 0 ? renderChoiceDetail(activeOption, activeIndex) : null}
        </div>
      ) : (
        <div className="cms-step-choice-list" data-testid="cms-decision-mobile-list">
          <div className="cms-step-section-head">
            <h2 className="cms-step-section-title">Keuzes</h2>
            {!readOnly ? (
              <button
                type="button"
                data-testid="cms-decision-add-choice"
                className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                onClick={handleAddChoice}
              >
                + Keuze toevoegen
              </button>
            ) : null}
          </div>

          {draft.options.map((option, index) => {
            const letter = String.fromCharCode(65 + index);
            const meta = CLINICAL_RATING_META[option.rating];
            const isExpanded = activeOption?.id === option.id;
            const isLinked = Boolean(option.linkedTargetTitle);

            return (
              <div key={option.id} className="cms-step-mobile-choice-wrap">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  data-testid={`cms-decision-choice-row-${index}`}
                  className={`cms-step-choice-row ${meta.className} ${isExpanded ? 'cms-step-choice-row--selected' : ''}`.trim()}
                  onClick={() => setSelectedId(option.id)}
                >
                  <span className="cms-step-option-letter" aria-hidden="true">
                    {letter}
                  </span>
                  <span className="cms-step-choice-row-body">
                    <span className="cms-step-choice-text">
                      {option.text.trim() || `Keuze ${letter} (nog leeg)`}
                    </span>
                    <span className="cms-step-choice-chips">
                      <span className={`cms-step-rating-pill ${meta.pillClassName}`}>
                        <span aria-hidden="true">{meta.icon}</span>
                        <span>{meta.label}</span>
                      </span>
                      <span
                        className={`cms-step-link-chip ${!isLinked ? 'cms-step-link-chip--unlinked' : ''}`.trim()}
                      >
                        {isLinked ? `→ ${option.linkedTargetTitle}` : 'Nog niet gekoppeld'}
                      </span>
                    </span>
                  </span>
                </button>
                {isExpanded ? renderChoiceDetail(option, index) : null}
              </div>
            );
          })}
        </div>
      )}

      {pendingDeleteOption ? (
        <DeleteLinkedChoiceDialog
          choiceLetter={pendingDeleteOption.letter}
          linkedTargetTitle={pendingDeleteOption.option.linkedTargetTitle ?? 'een vervolgstap'}
          onCancel={() => setPendingDeleteOption(null)}
          onConfirm={() => deleteChoiceNow(pendingDeleteOption.option.id)}
        />
      ) : null}
    </div>
  );
}
