import { useEffect, useRef } from 'react';

type DeleteModuleDialogProps = {
  moduleTitle: string;
  isDeleting: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

// Accessible confirmation dialog shown before soft-deleting (archiving) a CMS module (spec 19, spec 22)
export function DeleteModuleDialog({
  moduleTitle,
  isDeleting,
  errorMessage,
  onCancel,
  onConfirm,
}: DeleteModuleDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  // Move focus to the safe Cancel button on open so pressing Enter cannot trigger archiving by accident (spec 19, spec 22)
  useEffect(() => {
    cancelButtonRef.current?.focus();
  }, []);

  // Allow Escape to close the dialog unless an archive request is currently running
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDeleting, onCancel]);

  // Close when clicking the backdrop only if no archive request is in flight
  function handleBackdropClick() {
    if (!isDeleting) {
      onCancel();
    }
  }

  const confirmLabel = isDeleting ? 'Archiveren...' : 'Archiveren';

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-module-dialog-title"
        data-testid="delete-module-dialog"
        className="modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="delete-module-dialog-title" className="modal-title">
          Module archiveren
        </h2>

        <p className="modules-dialog-body">
          {`Weet je zeker dat je de module '${moduleTitle}' wilt archiveren?`}
        </p>

        <p className="modal-helper">
          De module wordt gearchiveerd en is daarna niet meer zichtbaar in het overzicht.
        </p>

        {errorMessage ? (
          <div data-testid="delete-module-error" role="alert" className="alert-error">
            {errorMessage}
          </div>
        ) : null}

        <div className="modules-dialog-actions">
          <button
            ref={cancelButtonRef}
            type="button"
            data-testid="delete-module-cancel-button"
            disabled={isDeleting}
            onClick={onCancel}
            className="modules-action-button modules-action-button--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="delete-module-confirm-button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="modules-action-button modules-action-button--primary modules-dialog-confirm-button"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
