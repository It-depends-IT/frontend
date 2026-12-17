import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import {
  ClonePublishedCaseDialog,
  UnsavedGraphDialog,
} from '../components/CaseEditorActionDialogs';
import {
  StepEditorBanners,
  StepEditorStickyBar,
} from '../components/StepEditorHeaderBanners';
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
import { isNotFoundError } from '../services/cmsCasesService';
import { buildOrderedStepSequence } from '../utils/caseGraph';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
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
  StepEditorDraft,
} from '../utils/stepEditorState';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

type StepEditorLocationState = {
  cmsVersion?: number;
  notice?: string;
} | null;

// Build the canonical CMS step editor route path for a module, case, and step ID
function buildStepRoute(moduleId: string, caseId: string, stepId: string): string {
  return `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(stepId)}`;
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

  // Apply draft edits from any tailored step editor and clear stale save errors
  function handleDraftChange(nextDraft: StepEditorDraft) {
    setDraft(nextDraft);
    setSaveError(null);
  }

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
      navigate(buildStepRoute(moduleId, cloned.newCase.uuid, mappedStepId), {
        replace: true,
        state: {
          cmsVersion: cloned.nextVersion,
          notice: `Conceptversie v${cloned.nextVersion} aangemaakt. Je kunt deze stap nu bewerken.`,
        },
      });
    } catch (err) {
      setCloneError(mapCaseEditorError(err));
    } finally {
      setIsCloning(false);
    }
  }

  const headerTitle = editorData?.moduleTitle ? `Module - ${editorData.moduleTitle}` : 'Module';
  const isReady = loadState === 'ready' && Boolean(editorData && draft);
  const caseTitle = editorData?.caseData.name?.trim() || 'Naamloze casus';
  const readOnly = !isEditable;
  const pageClass =
    isReady && draft?.kind === 'DECISION' ? 'cms-step-page cms-step-page--wide' : 'cms-step-page';

  // Render the tailored WYSIWYG editor matching the current step kind
  function renderStepEditor(activeDraft: StepEditorDraft) {
    if (
      activeDraft.kind === 'INTRO' ||
      activeDraft.kind === 'SITUATION' ||
      activeDraft.kind === 'FINISH' ||
      activeDraft.kind === 'RETRY'
    ) {
      return (
        <NarrativeStepEditor
          token={token ?? ''}
          caseTitle={caseTitle}
          draft={activeDraft}
          readOnly={readOnly}
          onChange={handleDraftChange}
        />
      );
    }
    if (activeDraft.kind === 'QUESTION') {
      return (
        <QuestionStepEditor
          token={token ?? ''}
          draft={activeDraft}
          readOnly={readOnly}
          onChange={handleDraftChange}
        />
      );
    }
    if (activeDraft.kind === 'DECISION') {
      return (
        <DecisionStepEditor
          draft={activeDraft}
          readOnly={readOnly}
          onChange={handleDraftChange}
        />
      );
    }
    return (
      <MultipleChoiceStepEditor
        draft={activeDraft}
        readOnly={readOnly}
        onChange={handleDraftChange}
      />
    );
  }

  // Render the inner body for loading, error, 404, or ready states inside one shared shell
  function renderMainBody() {
    if (loadState === 'loading') {
      return (
        <div
          data-testid="cms-step-loading"
          className="modules-loading"
          role="status"
          aria-label="Stap laden"
        >
          <div className="spinner" />
          <span>Stap laden</span>
        </div>
      );
    }

    if (loadState === 'error') {
      return (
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
      );
    }

    if (loadState === 'not_found' || !editorData || !draft) {
      return (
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
      );
    }

    return (
      <>
        <StepEditorBanners
          caseStatus={editorData.caseStatus}
          canWriteCases={canWriteCases}
          caseVersion={caseVersion}
          recoverableDraft={recoverableDraft}
          saveError={saveError}
          statusNotice={statusNotice}
          onRequestClone={() => {
            setCloneError(null);
            setShowCloneDialog(true);
          }}
          onRestoreDraft={() => {
            if (!recoverableDraft) {
              return;
            }
            setDraft(recoverableDraft.draft);
            setRecoverableDraft(null);
            setStatusNotice('Lokaal concept hersteld.');
          }}
          onDiscardDraft={() => {
            if (caseId && decodedStepId) {
              clearStepDraft(caseId, decodedStepId);
            }
            setRecoverableDraft(null);
          }}
          onDismissStatus={() => setStatusNotice(null)}
        />

        {renderStepEditor(draft)}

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
              requestNavigate(buildStepRoute(moduleId, caseId, prevStep.stepId))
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
              requestNavigate(buildStepRoute(moduleId, caseId, nextStep.stepId))
            }
          >
            Volgende stap
          </button>
        </nav>
      </>
    );
  }

  return (
    <div className="modules-shell">
      <AppHeader
        variant="cms"
        title={headerTitle}
        activeSection="module"
        onLogoClick={() => navigate('/cms')}
        onModuleClick={() => navigate('/cms/modules')}
        onAccountsClick={() => navigate('/cms/users')}
        {...getCmsCompaniesNavProps(user, navigate)}
        onSettingsClick={() => navigate('/leesinstellingen')}
      />

      {isReady && editorData && draft ? (
        <StepEditorStickyBar
          draft={draft}
          caseTitle={caseTitle}
          caseStatus={editorData.caseStatus}
          caseVersion={caseVersion}
          isEditable={isEditable}
          isDirty={isDirty}
          isSaving={isSaving}
          onBackClick={() => requestNavigate(backToFlowchartPath)}
          onSaveClick={() => void handleSaveStep(null)}
        />
      ) : null}

      <main className={pageClass}>{renderMainBody()}</main>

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
