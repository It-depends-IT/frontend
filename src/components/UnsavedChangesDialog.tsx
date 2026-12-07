import { useEffect, useRef } from 'react';

type UnsavedChangesDialogProps = {
  onStay: () => void;
  onDiscard: () => void;
};

// Accessible confirmation dialog shown when leaving a CMS form with unsaved input (spec 22)
export function UnsavedChangesDialog({ onStay, onDiscard }: UnsavedChangesDialogProps) {
  const stayButtonRef = useRef<HTMLButtonElement | null>(null);

  // Move focus to the safe "Blijven" button on mount so pressing Enter does not discard edits by accident (spec 22)
  useEffect(() => {
    stayButtonRef.current?.focus();
  }, []);

  // Allow Escape to close the dialog and stay on the form
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onStay();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onStay]);

  return (
    <div className="modal-backdrop" onClick={onStay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-dialog-title"
        data-testid="unsaved-changes-dialog"
        className="modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="unsaved-changes-dialog-title" className="modal-title">
          Niet-opgeslagen wijzigingen
        </h2>

        <p className="modules-dialog-body">
          Je hebt wijzigingen ingevuld die nog niet zijn opgeslagen. Weet je zeker dat je deze
          pagina wilt verlaten?
        </p>

        <div className="modules-dialog-actions">
          <button
            ref={stayButtonRef}
            type="button"
            data-testid="unsaved-changes-stay-button"
            onClick={onStay}
            className="modules-action-button modules-action-button--outline"
          >
            Blijven
          </button>
          <button
            type="button"
            data-testid="unsaved-changes-discard-button"
            onClick={onDiscard}
            className="modules-action-button modules-action-button--primary"
          >
            Wijzigingen verwerpen
          </button>
        </div>
      </div>
    </div>
  );
}
