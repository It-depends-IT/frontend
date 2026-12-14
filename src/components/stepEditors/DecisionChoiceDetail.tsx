import { useEffect, useRef } from 'react';

import {
  CLINICAL_RATING_META,
  CLINICAL_RATING_ORDER,
  ClinicalRating,
  EditableOptionDraft,
} from '../../utils/stepEditorState';
import { RichTextEditor } from '../RichTextEditor';

type DeleteLinkedChoiceDialogProps = {
  choiceLetter: string;
  linkedTargetTitle: string;
  onCancel: () => void;
  onConfirm: () => void;
};

// Accessible confirmation dialog before deleting a Beslismoment choice linked to a downstream step (spec 23)
export function DeleteLinkedChoiceDialog({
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

type DecisionChoiceDetailProps = {
  option: EditableOptionDraft;
  index: number;
  canDelete: boolean;
  readOnly: boolean;
  onUpdate: (updater: (current: EditableOptionDraft) => EditableOptionDraft) => void;
  onRequestDelete: (option: EditableOptionDraft, letter: string) => void;
};

// Focused single-choice editor panel shared by the desktop right pane and mobile expanded card (spec 23)
export function DecisionChoiceDetail({
  option,
  index,
  canDelete,
  readOnly,
  onUpdate,
  onRequestDelete,
}: DecisionChoiceDetailProps) {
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

        {!readOnly && canDelete ? (
          <button
            type="button"
            data-testid={`cms-decision-delete-choice-${index}`}
            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
            onClick={() => onRequestDelete(option, letter)}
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
            onUpdate((current) => ({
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
            onUpdate((current) => ({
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
          onUpdate((current) => ({
            ...current,
            explanationHtml: nextHtml,
          }))
        }
      />
    </div>
  );
}
