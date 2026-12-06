import { useEffect, useRef } from 'react';

import { CmsModuleItem, CmsModuleTab } from '../services/cmsCasesService';

type CmsArchiveDialogProps = {
  item: CmsModuleItem;
  isArchiving: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

const DIALOG_HEADINGS: Record<CmsModuleTab, string> = {
  casussen: 'Casus archiveren',
  theorie: 'Theorie archiveren',
  eindtoets: 'Eindtoets archiveren',
};

// Accessible confirmation dialog shown before soft-deleting (archiving) a CMS case, test, or theory (spec 20)
export function CmsArchiveDialog({
  item,
  isArchiving,
  errorMessage,
  onCancel,
  onConfirm,
}: CmsArchiveDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  // Move focus to the safe Cancel button on open so pressing Enter cannot archive by accident (spec 20)
  useEffect(() => {
    cancelButtonRef.current?.focus();
  }, []);

  // Allow Escape to close the dialog unless an archive request is currently running
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isArchiving) {
        onCancel();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isArchiving, onCancel]);

  // Close when clicking the backdrop only if no archive request is in flight
  function handleBackdropClick() {
    if (!isArchiving) {
      onCancel();
    }
  }

  const dialogHeading = DIALOG_HEADINGS[item.tab];
  const confirmLabel = isArchiving ? 'Archiveren...' : 'Archiveren';

  return (
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-archive-dialog-title"
        data-testid="cms-archive-dialog"
        className="modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-archive-dialog-title" className="modal-title">
          {dialogHeading}
        </h2>

        <p className="modules-dialog-body">
          {`Weet je zeker dat je '${item.title}' wilt archiveren?`}
        </p>

        <p className="modal-helper">
          Dit onderdeel wordt verplaatst naar Gearchiveerd en is niet meer zichtbaar voor
          verpleegkundigen.
        </p>

        {errorMessage ? (
          <div data-testid="cms-archive-error" role="alert" className="alert-error">
            {errorMessage}
          </div>
        ) : null}

        <div className="modules-dialog-actions">
          <button
            ref={cancelButtonRef}
            type="button"
            data-testid="cms-archive-cancel-button"
            disabled={isArchiving}
            onClick={onCancel}
            className="modules-action-button modules-action-button--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-archive-confirm-button"
            disabled={isArchiving}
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
