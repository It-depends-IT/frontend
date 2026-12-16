import structuurBewerkenIcon from '../assets/icons/structuur-bewerken.svg';
import { StoredCaseEditorDraft } from '../utils/caseEditorDraftStorage';
import { PublishReadiness } from '../utils/caseGraph';
import { CmsItemStatus, getCmsStatusBadgeConfig } from '../utils/cmsCases';

type CaseEditorHeaderToolbarProps = {
  displayCaseTitle: string;
  caseStatus: CmsItemStatus;
  caseVersion: number;
  metadataParts: string[];
  canWriteCases: boolean;
  isEditMode: boolean;
  isSavingStructure: boolean;
  canUndo: boolean;
  readiness: PublishReadiness;
  recoverableDraft: StoredCaseEditorDraft | null;
  saveError: string | null;
  statusNotice: string | null;
  onBackClick: () => void;
  onStartEditStructure: () => void;
  onOpenDetails: () => void;
  onSaveStructure: () => void;
  onCancelEdit: () => void;
  onUndo: () => void;
  onRestoreDraft: () => void;
  onDiscardDraft: () => void;
  onDismissStatus: () => void;
};

// Render the case editor title row, view/edit toolbar, readiness indicator, and status/warning banners (spec 21)
export function CaseEditorHeaderToolbar({
  displayCaseTitle,
  caseStatus,
  caseVersion,
  metadataParts,
  canWriteCases,
  isEditMode,
  isSavingStructure,
  canUndo,
  readiness,
  recoverableDraft,
  saveError,
  statusNotice,
  onBackClick,
  onStartEditStructure,
  onOpenDetails,
  onSaveStructure,
  onCancelEdit,
  onUndo,
  onRestoreDraft,
  onDiscardDraft,
  onDismissStatus,
}: CaseEditorHeaderToolbarProps) {
  const statusBadge = getCmsStatusBadgeConfig(caseStatus);

  return (
    <>
      <div className="cms-editor-top-row">
        <div className="cms-editor-title-block">
          <div className="cms-editor-title-line">
            <h1 data-testid="cms-editor-title" className="cms-editor-title">
              {displayCaseTitle}
            </h1>
            <span data-testid="cms-editor-status-badge" className={statusBadge.className}>
              {statusBadge.label}
            </span>
            {caseVersion > 1 ? (
              <span
                data-testid="cms-editor-version-badge"
                className="cms-editor-badge cms-editor-badge--version"
              >
                v{caseVersion}
              </span>
            ) : null}
          </div>
          {metadataParts.length > 0 ? (
            <p data-testid="cms-editor-meta-line" className="cms-editor-meta-line">
              {metadataParts.join(' · ')}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          data-testid="cms-editor-back-button"
          className="cms-editor-back-button"
          onClick={onBackClick}
        >
          Ga terug
        </button>
      </div>

      {caseStatus === 'archived' ? (
        <div
          data-testid="cms-editor-archived-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--archived"
        >
          Deze casus is gearchiveerd en kan niet worden bewerkt.
        </div>
      ) : canWriteCases ? (
        <div className="cms-editor-toolbar" data-testid="cms-editor-toolbar">
          <div className="cms-editor-toolbar-group">
            {!isEditMode ? (
              <>
                <button
                  type="button"
                  data-testid="cms-editor-edit-structure-button"
                  className="cms-editor-btn cms-editor-btn--outline"
                  onClick={onStartEditStructure}
                >
                  <img
                    src={structuurBewerkenIcon}
                    alt=""
                    aria-hidden="true"
                    className="cms-editor-btn-icon"
                  />
                  <span>Structuur bewerken</span>
                </button>

                <button
                  type="button"
                  data-testid="cms-editor-edit-details-button"
                  className="cms-editor-btn cms-editor-btn--outline"
                  onClick={onOpenDetails}
                >
                  Gegevens bewerken
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="cms-editor-save-button"
                  disabled={isSavingStructure}
                  className="cms-editor-btn cms-editor-btn--primary"
                  onClick={onSaveStructure}
                >
                  {isSavingStructure ? 'Opslaan...' : 'Wijzigingen opslaan'}
                </button>
                <button
                  type="button"
                  data-testid="cms-editor-cancel-button"
                  disabled={isSavingStructure}
                  className="cms-editor-btn cms-editor-btn--outline"
                  onClick={onCancelEdit}
                >
                  Annuleren
                </button>
                <button
                  type="button"
                  data-testid="cms-editor-undo-button"
                  disabled={!canUndo || isSavingStructure}
                  className="cms-editor-btn cms-editor-btn--outline"
                  onClick={onUndo}
                >
                  Ongedaan maken
                </button>
              </>
            )}
          </div>

          {isEditMode ? (
            <div className="cms-editor-toolbar-group">
              <span
                data-testid="cms-editor-readiness-pill"
                className={`cms-editor-readiness ${readiness.ready ? 'cms-editor-readiness--ready' : 'cms-editor-readiness--incomplete'}`}
              >
                {readiness.ready
                  ? 'Structuur compleet'
                  : `Voor publicatie nodig: ${readiness.reasons.join(', ')}`}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {recoverableDraft ? (
        <div
          data-testid="cms-editor-draft-recovery-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          <span>Er is een niet-opgeslagen lokaal concept gevonden voor deze casus.</span>
          <div className="cms-editor-banner-actions">
            <button
              type="button"
              data-testid="cms-editor-restore-draft-button"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
              onClick={onRestoreDraft}
            >
              Herstellen
            </button>
            <button
              type="button"
              data-testid="cms-editor-discard-draft-button"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={onDiscardDraft}
            >
              Verwerpen
            </button>
          </div>
        </div>
      ) : null}

      {saveError ? (
        <div data-testid="cms-editor-save-error" role="alert" className="alert-error">
          {saveError}
        </div>
      ) : null}

      {readiness.orphanNodeIds.length > 0 || readiness.unlinkedOptionCount > 0 ? (
        <div
          data-testid="cms-editor-orphan-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          <span>
            Nog niet compleet:{' '}
            {[
              readiness.orphanNodeIds.length > 0
                ? `${readiness.orphanNodeIds.length} losgekoppelde ${readiness.orphanNodeIds.length === 1 ? 'stap' : 'stappen'}`
                : null,
              readiness.unlinkedOptionCount > 0
                ? `${readiness.unlinkedOptionCount} niet-gekoppelde ${readiness.unlinkedOptionCount === 1 ? 'antwoordoptie' : 'antwoordopties'}`
                : null,
            ]
              .filter(Boolean)
              .join(' en ')}
            .
          </span>
        </div>
      ) : null}

      {statusNotice ? (
        <div
          data-testid="cms-editor-status-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--info"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            data-testid="cms-editor-dismiss-status"
            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
            onClick={onDismissStatus}
          >
            Sluiten
          </button>
        </div>
      ) : null}
    </>
  );
}
