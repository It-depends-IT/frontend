import { CmsItemStatus, getCmsStatusBadgeConfig } from '../utils/cmsCases';
import { StoredStepEditorDraft } from '../utils/stepEditorDraftStorage';
import {
  getStepEditorEyebrow,
  getStepEditorHeading,
  StepEditorDraft,
} from '../utils/stepEditorState';
import { CaseStepIcon } from './CaseStepIcon';

type StepEditorStickyBarProps = {
  draft: StepEditorDraft;
  caseTitle: string;
  caseStatus: CmsItemStatus;
  caseVersion: number;
  isEditable: boolean;
  isDirty: boolean;
  isSaving: boolean;
  onBackClick: () => void;
  onSaveClick: () => void;
};

// Sticky top bar displaying the active step identity, publication status, Ga terug, and Opslaan controls (spec 23)
export function StepEditorStickyBar({
  draft,
  caseTitle,
  caseStatus,
  caseVersion,
  isEditable,
  isDirty,
  isSaving,
  onBackClick,
  onSaveClick,
}: StepEditorStickyBarProps) {
  const statusBadge = getCmsStatusBadgeConfig(caseStatus);

  return (
    <div className="cms-step-sticky-bar" data-testid="cms-step-sticky-bar">
      <div className="cms-step-sticky-inner">
        <div className="cms-step-sticky-meta">
          <CaseStepIcon kind={draft.kind} size="md" />
          <div className="cms-step-sticky-titles">
            <div className="cms-step-eyebrow-row">
              <span className="cms-step-eyebrow">{getStepEditorEyebrow(draft.kind)}</span>
              <span data-testid="cms-step-status-badge" className={statusBadge.className}>
                {statusBadge.label}
              </span>
              {caseVersion > 1 ? (
                <span
                  data-testid="cms-step-version-badge"
                  className="cms-editor-badge cms-editor-badge--version"
                >
                  v{caseVersion}
                </span>
              ) : null}
            </div>
            <h1 data-testid="cms-step-heading" className="cms-step-heading">
              {getStepEditorHeading(draft, caseTitle)}
            </h1>
          </div>
        </div>

        <div className="cms-step-sticky-actions">
          <button
            type="button"
            data-testid="cms-step-back-button"
            className="cms-editor-btn cms-editor-btn--outline"
            onClick={onBackClick}
          >
            Ga terug
          </button>

          {isEditable ? (
            <button
              type="button"
              data-testid="cms-step-save-button"
              disabled={!isDirty || isSaving}
              className="cms-editor-btn cms-editor-btn--primary"
              onClick={onSaveClick}
            >
              {isSaving ? 'Opslaan...' : 'Opslaan'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type StepEditorBannersProps = {
  caseStatus: CmsItemStatus;
  canWriteCases: boolean;
  caseVersion: number;
  recoverableDraft: StoredStepEditorDraft | null;
  saveError: string | null;
  statusNotice: string | null;
  onRequestClone: () => void;
  onRestoreDraft: () => void;
  onDiscardDraft: () => void;
  onDismissStatus: () => void;
};

// Render read-only/clone notices, sessionStorage draft recovery, save errors, and status toasts (spec 23)
export function StepEditorBanners({
  caseStatus,
  canWriteCases,
  caseVersion,
  recoverableDraft,
  saveError,
  statusNotice,
  onRequestClone,
  onRestoreDraft,
  onDiscardDraft,
  onDismissStatus,
}: StepEditorBannersProps) {
  return (
    <>
      {caseStatus === 'published' && canWriteCases ? (
        <div
          data-testid="cms-step-published-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          <span>
            Deze casus is gepubliceerd en staat online voor verpleegkundigen. Maak een nieuwe
            conceptversie aan om de inhoud te bewerken.
          </span>
          <button
            type="button"
            data-testid="cms-step-clone-button"
            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
            onClick={onRequestClone}
          >
            Nieuwe conceptversie (v{caseVersion + 1}) aanmaken
          </button>
        </div>
      ) : null}

      {caseStatus === 'archived' ? (
        <div
          data-testid="cms-step-archived-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--archived"
        >
          Deze casus is gearchiveerd en kan alleen worden bekeken.
        </div>
      ) : null}

      {recoverableDraft ? (
        <div
          data-testid="cms-step-draft-recovery-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          <span>Er is een niet-opgeslagen lokaal concept gevonden voor deze stap.</span>
          <div className="cms-editor-banner-actions">
            <button
              type="button"
              data-testid="cms-step-restore-draft-button"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
              onClick={onRestoreDraft}
            >
              Herstellen
            </button>
            <button
              type="button"
              data-testid="cms-step-discard-draft-button"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={onDiscardDraft}
            >
              Verwerpen
            </button>
          </div>
        </div>
      ) : null}

      {saveError ? (
        <div data-testid="cms-step-save-error" role="alert" className="alert-error">
          {saveError}
        </div>
      ) : null}

      {statusNotice ? (
        <div
          data-testid="cms-step-status-banner"
          role="status"
          className="cms-editor-banner cms-editor-banner--info"
        >
          <span>{statusNotice}</span>
          <button
            type="button"
            data-testid="cms-step-dismiss-status"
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
