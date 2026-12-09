import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import {
  ClonePublishedCaseDialog,
  UnsavedGraphDialog,
} from '../components/CaseEditorActionDialogs';
import { CaseStepIcon } from '../components/CaseStepIcon';
import { DecisionStepEditor } from '../components/stepEditors/DecisionStepEditor';
import { MultipleChoiceStepEditor } from '../components/stepEditors/MultipleChoiceStepEditor';
import { NarrativeStepEditor } from '../components/stepEditors/NarrativeStepEditor';
import { QuestionStepEditor } from '../components/stepEditors/QuestionStepEditor';
import { useAuth } from '../context/AuthContext';
import { hasCaseWriteAccess } from '../services/authService';
import {
  clonePublishedCaseToDraft,
  CmsCaseEditorData,
  loadCmsCaseEditorData,
  mapCaseEditorError,
  remapStepIdAfterClone,
  saveCmsStepContent,
} from '../services/cmsCaseEditorService';
import { CmsItemStatus, isNotFoundError } from '../services/cmsCasesService';
import { buildOrderedStepSequence } from '../utils/caseGraph';
import {
  clearStepDraft,
  loadCaseStepMetadata,
  loadStepDraft,
  saveStepDraft,
  StoredStepEditorDraft,
} from '../utils/stepEditorDraftStorage';
import {
  areStepDraftsEqual,
  buildStepEditorDraft,
  getStepEditorEyebrow,
  getStepEditorHeading,
  StepEditorDraft,
} from '../utils/stepEditorState';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

type StepEditorLocationState = {
  cmsVersion?: number;
  notice?: string;
} | null;

// Return the Dutch badge label and modifier class for a case's publication status (spec 23)
function getStatusBadgeConfig(status: CmsItemStatus): { label: string; className: string } {
  if (status === 'published') {
    return { label: 'Gepubliceerd', className: 'cms-editor-badge cms-editor-badge--published' };
  }
  if (status === 'archived') {
    return { label: 'Gearchiveerd', className: 'cms-editor-badge cms-editor-badge--archived' };
  }
  return { label: 'Concept', className: 'cms-editor-badge cms-editor-badge--draft' };
}

// Full-page per-step WYSIWYG editor screen at /cms/modules/:id/cases/:caseId/edit/steps/:stepId (spec 23)
export function CmsCaseStepEditorScreen() {
  const { id: moduleId, caseId, stepId } = useParams<{
    id: string;
    caseId: string;
    stepId: string;
  }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const canWriteCases = hasCaseWriteAccess(user);

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editorData, setEditorData] = useState<CmsCaseEditorData | null>(null);
  const [caseVersion, setCaseVersion] = useState(1);

  const [savedDraft, setSavedDraft] = useState<StepEditorDraft | null>(null);
  const [draft, setDraft] = useState<StepEditorDraft | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<StoredStepEditorDraft | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [showCloneDialog, setShowCloneDialog] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);

  const decodedStepId = stepId ? decodeURIComponent(stepId) : '';
  const isEditable = Boolean(canWriteCases && editorData?.caseStatus === 'draft');
  const isDirty = useMemo(
    () => isEditable && !areStepDraftsEqual(draft, savedDraft),
    [draft, isEditable, savedDraft],
  );

  // Hydrate case graph and build the tailored StepEditorDraft for :stepId (spec 23)
  const loadStepData = useCallback(async () => {
    if (!token || !moduleId || !caseId || !decodedStepId) {
      setLoadState('not_found');
      setLoadError('Deze stap kon niet worden gevonden.');
      return;
    }

    setLoadState('loading');
    setLoadError(null);
    setSaveError(null);

    try {
      const data = await loadCmsCaseEditorData(token, moduleId, caseId);
      const metadata = loadCaseStepMetadata(caseId);
      const builtDraft = buildStepEditorDraft({
        stepId: decodedStepId,
        caseData: data.caseData,
        graph: data.graph,
        originalQuestions: data.originalQuestions,
        originalOptions: data.originalOptions,
        metadata,
      });

      if (!builtDraft) {
        setEditorData(data);
        setLoadState('not_found');
        setLoadError('Deze stap kon niet worden gevonden.');
        return;
      }

      const navState = (location.state as StepEditorLocationState) ?? null;
      setEditorData(data);
      setCaseVersion(navState?.cmsVersion ?? data.caseVersion);
      setSavedDraft(builtDraft);
      setDraft(builtDraft);
      setStatusNotice(navState?.notice ?? null);

      // Offer calm local draft recovery when sessionStorage has unsaved edits for this Concept step
      if (canWriteCases && data.caseStatus === 'draft') {
        const stored = loadStepDraft(caseId, decodedStepId);
        setRecoverableDraft(
          stored &&
            stored.draft.kind === builtDraft.kind &&
            !areStepDraftsEqual(stored.draft, builtDraft)
            ? stored
            : null,
        );
      } else {
        setRecoverableDraft(null);
      }

      setLoadState('ready');
    } catch (err) {
      if (isNotFoundError(err)) {
        setLoadState('not_found');
        setLoadError('Deze stap kon niet worden gevonden.');
        return;
      }
      setLoadState('error');
      setLoadError(mapCaseEditorError(err));
    }
  }, [token, moduleId, caseId, decodedStepId, canWriteCases, location.state]);

  useEffect(() => {
    void loadStepData();
  }, [loadStepData]);

  // Mirror dirty edits to sessionStorage so refreshing never loses written text (spec 23)
  useEffect(() => {
    if (!caseId || !decodedStepId || !draft || !isEditable) {
      return;
    }
    if (isDirty) {
      saveStepDraft(caseId, decodedStepId, draft);
    } else {
      clearStepDraft(caseId, decodedStepId);
    }
  }, [caseId, decodedStepId, draft, isDirty, isEditable]);

  const orderedSteps = useMemo(
    () => (editorData ? buildOrderedStepSequence(editorData.graph) : []),
    [editorData],
  );
  const currentStepIndex = orderedSteps.findIndex((item) => item.stepId === decodedStepId);
  const prevStep = currentStepIndex > 0 ? orderedSteps[currentStepIndex - 1] : null;
  const nextStep =
    currentStepIndex >= 0 && currentStepIndex < orderedSteps.length - 1
      ? orderedSteps[currentStepIndex + 1]
      : null;

  const backToFlowchartPath =
    moduleId && caseId ? `/cms/modules/${moduleId}/cases/${caseId}/edit` : '/cms/modules';

  // Navigate directly when clean, or open the unsaved-changes confirmation dialog when dirty
  function requestNavigate(targetPath: string) {
    if (isDirty) {
      setPendingNavTarget(targetPath);
    } else {
      navigate(targetPath);
    }
  }

  // Persist current step content without blocking incomplete Concept drafts (spec 23)
  async function handleSaveStep(navigateAfterPath?: string | null) {
    if (!token || !moduleId || !caseId || !editorData || !draft || !isEditable || isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      const refreshed = await saveCmsStepContent(token, {
        moduleId,
        caseData: editorData.caseData,
        caseStatus: editorData.caseStatus,
        draft,
        originalQuestions: editorData.originalQuestions,
        originalOptions: editorData.originalOptions,
      });

      const refreshedMeta = loadCaseStepMetadata(caseId);
      const nextBuiltDraft =
        buildStepEditorDraft({
          stepId: decodedStepId,
          caseData: refreshed.caseData,
          graph: refreshed.graph,
          originalQuestions: refreshed.originalQuestions,
          originalOptions: refreshed.originalOptions,
          metadata: refreshedMeta,
        }) ?? draft;

      setEditorData(refreshed);
      setSavedDraft(nextBuiltDraft);
      setDraft(nextBuiltDraft);
      setRecoverableDraft(null);
      setPendingNavTarget(null);
      clearStepDraft(caseId, decodedStepId);

      if (navigateAfterPath) {
        navigate(navigateAfterPath);
      } else {
        setStatusNotice('Wijzigingen opgeslagen.');
      }
    } catch (err) {
      setPendingNavTarget(null);
      setSaveError(mapCaseEditorError(err));
    } finally {
      setIsSaving(false);
    }
  }

  // Discard unsaved edits and proceed to the requested target path
  function handleDiscardAndLeave() {
    if (caseId && decodedStepId) {
      clearStepDraft(caseId, decodedStepId);
    }
    const target = pendingNavTarget;
    setPendingNavTarget(null);
    if (savedDraft) {
      setDraft(savedDraft);
    }
    if (target) {
      navigate(target);
    }
  }

  // Clone a Gepubliceerd case into a new Concept copy and jump directly to the remapped step editor (spec 23)
  async function handleConfirmClone() {
    if (!token || !moduleId || !editorData || isCloning) {
      return;
    }

    setIsCloning(true);
    setCloneError(null);

    try {
      const cloned = await clonePublishedCaseToDraft(token, {
        moduleId,
        sourceCase: editorData.caseData,
        sourceQuestions: editorData.originalQuestions,
        sourceOptions: editorData.originalOptions,
        nextSortIndex: editorData.nextSortIndex,
      });

      const mappedStepId = remapStepIdAfterClone(decodedStepId, cloned.questionIdMap);
      setShowCloneDialog(false);
      navigate(
        `/cms/modules/${moduleId}/cases/${cloned.newCase.uuid}/edit/steps/${encodeURIComponent(mappedStepId)}`,
        {
          replace: true,
          state: {
            cmsVersion: cloned.nextVersion,
            notice: `Conceptversie v${cloned.nextVersion} aangemaakt. Je kunt deze stap nu bewerken.`,
          },
        },
      );
    } catch (err) {
      setCloneError(mapCaseEditorError(err));
    } finally {
      setIsCloning(false);
    }
  }

  const headerTitle = editorData?.moduleTitle ? `Module - ${editorData.moduleTitle}` : 'Module';
  const header = (
    <AppHeader
      variant="cms"
      title={headerTitle}
      activeSection="module"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-step-page">
          <div
            data-testid="cms-step-loading"
            className="modules-loading"
            role="status"
            aria-label="Stap laden"
          >
            <div className="spinner" />
            <span>Stap laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-step-page">
          <div data-testid="cms-step-error" className="modules-error" role="alert">
            <p>{loadError || 'De stap kon niet worden geladen.'}</p>
            <button
              type="button"
              data-testid="cms-step-retry-button"
              className="cms-editor-btn cms-editor-btn--primary"
              onClick={() => void loadStepData()}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'not_found' || !editorData || !draft) {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-step-page">
          <div data-testid="cms-step-not-found" className="modules-error" role="alert">
            <p>{loadError || 'Deze stap kon niet worden gevonden.'}</p>
            <button
              type="button"
              data-testid="cms-step-not-found-back"
              className="cms-editor-btn cms-editor-btn--primary"
              onClick={() => navigate(backToFlowchartPath)}
            >
              Terug naar overzicht
            </button>
          </div>
        </main>
      </div>
    );
  }

  const caseTitle = editorData.caseData.name?.trim() || 'Naamloze casus';
  const statusBadge = getStatusBadgeConfig(editorData.caseStatus);
  const readOnly = !isEditable;
  const pageClass =
    draft.kind === 'DECISION' ? 'cms-step-page cms-step-page--wide' : 'cms-step-page';

  return (
    <div className="modules-shell">
      {header}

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
              onClick={() => requestNavigate(backToFlowchartPath)}
            >
              Ga terug
            </button>

            {isEditable ? (
              <button
                type="button"
                data-testid="cms-step-save-button"
                disabled={!isDirty || isSaving}
                className="cms-editor-btn cms-editor-btn--primary"
                onClick={() => void handleSaveStep(null)}
              >
                {isSaving ? 'Opslaan...' : 'Opslaan'}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <main id="main-content" tabIndex={-1} className={pageClass}>
        {editorData.caseStatus === 'published' && canWriteCases ? (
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
              onClick={() => {
                setCloneError(null);
                setShowCloneDialog(true);
              }}
            >
              Nieuwe conceptversie (v{caseVersion + 1}) aanmaken
            </button>
          </div>
        ) : null}

        {editorData.caseStatus === 'archived' ? (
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
                onClick={() => {
                  setDraft(recoverableDraft.draft);
                  setRecoverableDraft(null);
                  setStatusNotice('Lokaal concept hersteld.');
                }}
              >
                Herstellen
              </button>
              <button
                type="button"
                data-testid="cms-step-discard-draft-button"
                className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                onClick={() => {
                  if (caseId && decodedStepId) {
                    clearStepDraft(caseId, decodedStepId);
                  }
                  setRecoverableDraft(null);
                }}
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
              onClick={() => setStatusNotice(null)}
            >
              Sluiten
            </button>
          </div>
        ) : null}

        {draft.kind === 'INTRO' ||
        draft.kind === 'SITUATION' ||
        draft.kind === 'FINISH' ||
        draft.kind === 'RETRY' ? (
          <NarrativeStepEditor
            token={token ?? ''}
            caseTitle={caseTitle}
            draft={draft}
            readOnly={readOnly}
            onChange={(nextDraft) => {
              setDraft(nextDraft);
              setSaveError(null);
            }}
          />
        ) : draft.kind === 'QUESTION' ? (
          <QuestionStepEditor
            token={token ?? ''}
            draft={draft}
            readOnly={readOnly}
            onChange={(nextDraft) => {
              setDraft(nextDraft);
              setSaveError(null);
            }}
          />
        ) : draft.kind === 'DECISION' ? (
          <DecisionStepEditor
            draft={draft}
            readOnly={readOnly}
            onChange={(nextDraft) => {
              setDraft(nextDraft);
              setSaveError(null);
            }}
          />
        ) : (
          <MultipleChoiceStepEditor
            draft={draft}
            readOnly={readOnly}
            onChange={(nextDraft) => {
              setDraft(nextDraft);
              setSaveError(null);
            }}
          />
        )}

        <nav
          aria-label="Stappennavigatie"
          data-testid="cms-step-footer-nav"
          className="cms-step-footer-nav"
        >
          <button
            type="button"
            data-testid="cms-step-prev-button"
            disabled={!prevStep}
            className="cms-editor-btn cms-editor-btn--outline"
            onClick={() =>
              prevStep &&
              moduleId &&
              caseId &&
              requestNavigate(
                `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(prevStep.stepId)}`,
              )
            }
          >
            Vorige stap
          </button>

          <span data-testid="cms-step-counter" className="cms-step-footer-counter">
            Stap {currentStepIndex >= 0 ? currentStepIndex + 1 : 1} van {orderedSteps.length}
          </span>

          <button
            type="button"
            data-testid="cms-step-next-button"
            disabled={!nextStep}
            className="cms-editor-btn cms-editor-btn--outline"
            onClick={() =>
              nextStep &&
              moduleId &&
              caseId &&
              requestNavigate(
                `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(nextStep.stepId)}`,
              )
            }
          >
            Volgende stap
          </button>
        </nav>
      </main>

      {showCloneDialog ? (
        <ClonePublishedCaseDialog
          caseTitle={caseTitle}
          nextVersion={caseVersion + 1}
          isCloning={isCloning}
          errorMessage={cloneError}
          onCancel={() => setShowCloneDialog(false)}
          onConfirm={() => void handleConfirmClone()}
        />
      ) : null}

      {pendingNavTarget ? (
        <UnsavedGraphDialog
          isSaving={isSaving}
          onStay={() => setPendingNavTarget(null)}
          onDiscard={handleDiscardAndLeave}
          onSave={() => void handleSaveStep(pendingNavTarget)}
        />
      ) : null}
    </div>
  );
}
