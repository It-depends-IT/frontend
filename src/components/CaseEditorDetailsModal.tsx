import { FormEvent, useEffect, useRef, useState } from 'react';

import { CmsCaseDetailsInput } from '../services/cmsCaseEditorService';
import { CmsItemStatus } from '../services/cmsCasesService';
import { PublishReadiness } from '../utils/caseGraph';
import { parseOptionalStudyTime } from '../utils/validation';

type CaseEditorDetailsModalProps = {
  initialName: string;
  initialCategory: 'INWERKEN' | 'VERDIEPING' | null;
  initialEstimatedStudyTime: number | null;
  caseStatus: CmsItemStatus;
  readiness: PublishReadiness;
  isSaving: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onSave: (details: CmsCaseDetailsInput) => void;
};

// Accessible "Gegevens bewerken" modal for editing case metadata and one-way Concept -> Gepubliceerd publishing (spec 21)
export function CaseEditorDetailsModal({
  initialName,
  initialCategory,
  initialEstimatedStudyTime,
  caseStatus,
  readiness,
  isSaving,
  errorMessage,
  onCancel,
  onSave,
}: CaseEditorDetailsModalProps) {
  const isPublished = caseStatus === 'published';
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState<'INWERKEN' | 'VERDIEPING' | null>(initialCategory);
  const [studyTimeRaw, setStudyTimeRaw] = useState(
    initialEstimatedStudyTime !== null ? String(initialEstimatedStudyTime) : '',
  );
  const [selectedStatus, setSelectedStatus] = useState<'draft' | 'published'>(
    isPublished ? 'published' : 'draft',
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Focus the name input when the modal opens for immediate keyboard entry
  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  // Allow Escape to close when no save request is in flight
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSaving) {
        onCancel();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onCancel]);

  // Validate Dutch form constraints before submitting metadata changes (spec 21)
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setValidationError('Vul een naam in.');
      return;
    }
    if (trimmedName.length > 255) {
      setValidationError('Een naam mag maximaal 255 tekens bevatten.');
      return;
    }

    const parsedStudyTime = parseOptionalStudyTime(studyTimeRaw);
    if (!parsedStudyTime.valid) {
      setValidationError('Vul een geheel getal van 0 of hoger in.');
      return;
    }

    if (!isPublished && selectedStatus === 'published' && !readiness.ready) {
      setValidationError(`Publiceren nog niet mogelijk: ${readiness.reasons.join(', ')}.`);
      return;
    }

    setValidationError(null);
    onSave({
      name: trimmedName,
      category,
      estimatedStudyTime: parsedStudyTime.value,
      status: isPublished ? 'published' : selectedStatus,
    });
  }

  const canSelectPublished = isPublished || readiness.ready;
  const activeError = validationError ?? errorMessage;
  const submitLabel = isSaving
    ? 'Opslaan...'
    : !isPublished && selectedStatus === 'published'
      ? 'Opslaan en publiceren'
      : 'Opslaan';

  return (
    <div className="modal-backdrop" onClick={() => !isSaving && onCancel()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-details-modal-title"
        data-testid="cms-details-modal"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div>
          <h2 id="cms-details-modal-title" className="modal-title">
            Gegevens bewerken
          </h2>
          <p className="modal-helper">
            {isPublished
              ? 'Naam, categorie en geschatte tijd kun je direct aanpassen zonder nieuwe versie.'
              : 'Pas de basisgegevens aan of publiceer deze conceptcasus.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="cms-editor-field-group">
          <div className="cms-editor-field-group">
            <label htmlFor="cms-details-name" className="cms-editor-field-label">
              Naam van de casus
            </label>
            <input
              ref={nameInputRef}
              id="cms-details-name"
              data-testid="cms-details-name-input"
              type="text"
              maxLength={255}
              value={name}
              disabled={isSaving}
              onChange={(event) => setName(event.target.value)}
              className="cms-editor-input"
            />
          </div>

          <div className="cms-editor-field-group">
            <span className="cms-editor-field-label">Categorie</span>
            <div className="cms-editor-modal-tabs" role="radiogroup" aria-label="Categorie">
              <button
                type="button"
                role="radio"
                aria-checked={category === 'INWERKEN'}
                data-testid="cms-details-cat-inwerken"
                disabled={isSaving}
                onClick={() => setCategory('INWERKEN')}
                className={`cms-editor-radio-pill ${category === 'INWERKEN' ? 'cms-editor-radio-pill--active' : ''}`.trim()}
              >
                Inwerken
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={category === 'VERDIEPING'}
                data-testid="cms-details-cat-verdieping"
                disabled={isSaving}
                onClick={() => setCategory('VERDIEPING')}
                className={`cms-editor-radio-pill ${category === 'VERDIEPING' ? 'cms-editor-radio-pill--active' : ''}`.trim()}
              >
                Verdieping
              </button>
            </div>
          </div>

          <div className="cms-editor-field-group">
            <label htmlFor="cms-details-time" className="cms-editor-field-label">
              Geschatte tijd (minuten)
            </label>
            <input
              id="cms-details-time"
              data-testid="cms-details-time-input"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={studyTimeRaw}
              disabled={isSaving}
              onChange={(event) => setStudyTimeRaw(event.target.value)}
              className="cms-editor-input"
            />
          </div>

          <div className="cms-editor-field-group">
            <span className="cms-editor-field-label">Publicatiestatus</span>
            <div className="cms-editor-modal-tabs" role="radiogroup" aria-label="Publicatiestatus">
              <button
                type="button"
                role="radio"
                aria-checked={selectedStatus === 'draft'}
                data-testid="cms-details-status-draft"
                disabled={isSaving || isPublished}
                onClick={() => !isPublished && setSelectedStatus('draft')}
                className={`cms-editor-radio-pill ${selectedStatus === 'draft' ? 'cms-editor-radio-pill--active' : ''}`.trim()}
              >
                Concept
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={selectedStatus === 'published'}
                data-testid="cms-details-status-published"
                disabled={isSaving || !canSelectPublished}
                onClick={() => canSelectPublished && setSelectedStatus('published')}
                className={`cms-editor-radio-pill ${selectedStatus === 'published' ? 'cms-editor-radio-pill--published' : ''}`.trim()}
              >
                Gepubliceerd
              </button>
            </div>
            <p data-testid="cms-details-status-note" className="modal-helper">
              {isPublished
                ? 'Een gepubliceerde casus blijft online tot je deze handmatig archiveert via het overzicht.'
                : !readiness.ready
                  ? `Publiceren nog niet mogelijk: ${readiness.reasons.join(', ')}.`
                  : selectedStatus === 'published'
                    ? 'Na opslaan komt deze casus direct online voor verpleegkundigen met de schone casustitel.'
                    : 'Structuur is compleet — je kunt deze casus publiceren zodra je klaar bent.'}
            </p>
          </div>

          {activeError ? (
            <div data-testid="cms-details-error" role="alert" className="alert-error">
              {activeError}
            </div>
          ) : null}

          <div className="cms-editor-modal-footer-row">
            <button
              type="button"
              data-testid="cms-details-cancel-button"
              disabled={isSaving}
              onClick={onCancel}
              className="cms-editor-btn cms-editor-btn--outline"
            >
              Annuleren
            </button>
            <button
              type="submit"
              data-testid="cms-details-save-button"
              disabled={isSaving}
              className="cms-editor-btn cms-editor-btn--primary"
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
