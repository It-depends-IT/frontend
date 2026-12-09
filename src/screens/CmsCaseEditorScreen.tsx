import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import structuurBewerkenIcon from '../assets/icons/structuur-bewerken.svg';
import { AppHeader } from '../components/AppHeader';
import {
  ClonePublishedCaseDialog,
  DeleteStepDialog,
  ReattachStepDialog,
  RenameStepDialog,
  SwapStepDialog,
  UnlinkEdgeDialog,
  UnsavedGraphDialog,
} from '../components/CaseEditorActionDialogs';
import { CaseEditorDetailsModal } from '../components/CaseEditorDetailsModal';
import { CaseEditorFlowCanvas } from '../components/CaseEditorFlowCanvas';
import { CaseEditorMobileList } from '../components/CaseEditorMobileList';
import { CaseEditorStepModal, StepModalContext } from '../components/CaseEditorStepModal';
import { CaseStepIcon } from '../components/CaseStepIcon';
import { useAuth } from '../context/AuthContext';
import { hasCaseWriteAccess } from '../services/authService';
import {
  clonePublishedCaseToDraft,
  CmsCaseDetailsInput,
  CmsEditorCaseDto,
  CmsOptionDto,
  CmsQuestionDto,
  loadCmsCaseEditorData,
  mapCaseEditorError,
  saveCmsCaseDetails,
  saveCmsCaseStructure,
} from '../services/cmsCaseEditorService';
import {
  CmsItemStatus,
  isNotFoundError,
  setCmsCaseLocalState,
} from '../services/cmsCasesService';
import {
  clearCaseEditorDraft,
  loadCaseEditorDraft,
  saveCaseEditorDraft,
  StoredCaseEditorDraft,
} from '../utils/caseEditorDraftStorage';
import {
  addBranchOrNextStep,
  AddBranchPayload,
  AddableStepKey,
  CaseEditorGraph,
  deleteStep,
  EditorNode,
  evaluatePublishReadiness,
  getReachableNodeIds,
  GroupedEdge,
  hasOutgoingConnection,
  insertStepOnEdge,
  INTRO_STEP_ID,
  isTerminalStepKind,
  reattachOrphanStep,
  renameStep,
  swapNonStartSteps,
  unlinkEdge,
  wouldCreateCycle,
} from '../utils/caseGraph';
import { useIsDesktop } from '../utils/useMediaQuery';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

type EditorLocationState = {
  startInEditMode?: boolean;
  cmsVersion?: number;
  notice?: string;
} | null;

// Return the Dutch badge label and modifier class for a case's publication status (spec 21)
function getStatusBadgeConfig(status: CmsItemStatus): { label: string; className: string } {
  if (status === 'published') {
    return { label: 'Gepubliceerd', className: 'cms-editor-badge cms-editor-badge--published' };
  }
  if (status === 'archived') {
    return { label: 'Gearchiveerd', className: 'cms-editor-badge cms-editor-badge--archived' };
  }
  return { label: 'Concept', className: 'cms-editor-badge cms-editor-badge--draft' };
}

// Normalize a raw API category string into INWERKEN / VERDIEPING / null for the details modal
function normalizeCategoryCode(raw?: string | null): 'INWERKEN' | 'VERDIEPING' | null {
  const upper = raw?.trim().toUpperCase();
  if (upper === 'INWERKEN') {
    return 'INWERKEN';
  }
  if (upper === 'VERDIEPING') {
    return 'VERDIEPING';
  }
  return null;
}

// Check whether two graphs differ so unsaved-changes guards and local draft backups stay accurate
function areGraphsDifferent(left: CaseEditorGraph | null, right: CaseEditorGraph | null): boolean {
  if (!left || !right) {
    return false;
  }
  return JSON.stringify(left) !== JSON.stringify(right);
}

// Modular CMS case editor screen at /cms/modules/:id/cases/:caseId/edit (spec 21)
export function CmsCaseEditorScreen() {
  const { id: moduleId, caseId } = useParams<{ id: string; caseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const isDesktop = useIsDesktop();
  const canWriteCases = hasCaseWriteAccess(user);

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moduleTitle, setModuleTitle] = useState('');
  const [caseData, setCaseData] = useState<CmsEditorCaseDto | null>(null);
  const [caseStatus, setCaseStatus] = useState<CmsItemStatus>('draft');
  const [caseCategoryLabel, setCaseCategoryLabel] = useState<string | null>(null);
  const [caseVersion, setCaseVersion] = useState(1);
  const [nextSortIndex, setNextSortIndex] = useState(0);
  const [originalQuestions, setOriginalQuestions] = useState<CmsQuestionDto[]>([]);
  const [originalOptions, setOriginalOptions] = useState<CmsOptionDto[]>([]);

  const [savedGraph, setSavedGraph] = useState<CaseEditorGraph | null>(null);
  const [graph, setGraph] = useState<CaseEditorGraph | null>(null);
  const [undoStack, setUndoStack] = useState<CaseEditorGraph[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(null);

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSavingStructure, setIsSavingStructure] = useState(false);
  const [recoverableDraft, setRecoverableDraft] = useState<StoredCaseEditorDraft | null>(null);

  // Modal states
  const [stepModalCtx, setStepModalCtx] = useState<StepModalContext | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<EditorNode | null>(null);
  const [swapTarget, setSwapTarget] = useState<EditorNode | null>(null);
  const [reattachTarget, setReattachTarget] = useState<EditorNode | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<GroupedEdge | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EditorNode | null>(null);
  const [showCloneDialog, setShowCloneDialog] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [pendingLeaveAction, setPendingLeaveAction] = useState<'cancel' | 'back' | null>(null);

  const isDirty = useMemo(() => areGraphsDifferent(graph, savedGraph), [graph, savedGraph]);
  const readiness = useMemo(
    () =>
      graph
        ? evaluatePublishReadiness(graph)
        : {
            ready: false,
            orphanNodeIds: [],
            unlinkedOptionCount: 0,
            hasReachableFinish: false,
            reasons: [],
          },
    [graph],
  );

  // Fetch module metadata, case details, questions, and options in parallel (spec 21)
  const loadEditorData = useCallback(async () => {
    if (!token || !moduleId || !caseId) {
      setLoadState('not_found');
      setLoadError('Deze casus kon niet worden gevonden.');
      return;
    }

    setLoadState('loading');
    setLoadError(null);
    setSaveError(null);

    try {
      const data = await loadCmsCaseEditorData(token, moduleId, caseId);
      const navState = (location.state as EditorLocationState) ?? null;

      setModuleTitle(data.moduleTitle);
      setCaseData(data.caseData);
      setCaseStatus(data.caseStatus);
      setCaseCategoryLabel(data.caseCategoryLabel);
      setCaseVersion(navState?.cmsVersion ?? data.caseVersion);
      setNextSortIndex(data.nextSortIndex);
      setOriginalQuestions(data.originalQuestions);
      setOriginalOptions(data.originalOptions);
      setSavedGraph(data.graph);
      setGraph(data.graph);
      setUndoStack([]);
      setSelectedNodeId(null);
      setSelectedEdgeKey(null);
      setStatusNotice(navState?.notice ?? null);

      const shouldAutoEdit =
        Boolean(navState?.startInEditMode) && canWriteCases && data.caseStatus === 'draft';
      setIsEditMode(shouldAutoEdit);

      // Offer calm local draft recovery when an unsaved sessionStorage draft exists for this Concept case
      if (canWriteCases && data.caseStatus === 'draft') {
        const stored = loadCaseEditorDraft(caseId);
        setRecoverableDraft(
          stored && areGraphsDifferent(stored.graph, data.graph) ? stored : null,
        );
      } else {
        setRecoverableDraft(null);
      }

      setLoadState('ready');
    } catch (err) {
      if (isNotFoundError(err)) {
        setLoadState('not_found');
        setLoadError('Deze casus kon niet worden gevonden.');
        return;
      }
      setLoadState('error');
      setLoadError(mapCaseEditorError(err));
    }
  }, [token, moduleId, caseId, canWriteCases, location.state]);

  useEffect(() => {
    void loadEditorData();
  }, [loadEditorData]);

  // Mirror dirty structure edits to sessionStorage so refresh never silently loses work (spec 21)
  useEffect(() => {
    if (!caseId || !graph) {
      return;
    }
    if (isEditMode && isDirty) {
      saveCaseEditorDraft(caseId, graph);
    } else if (!isDirty) {
      clearCaseEditorDraft(caseId);
    }
  }, [caseId, graph, isEditMode, isDirty]);

  // Push current graph to undo history and apply a new graph snapshot cleanly
  const commitGraphMutation = useCallback(
    (nextGraph: CaseEditorGraph, notice?: string) => {
      if (!graph) {
        return;
      }
      setUndoStack((previous) => [...previous.slice(-24), graph]);
      setGraph(nextGraph);
      setSaveError(null);
      if (notice) {
        setStatusNotice(notice);
      }
    },
    [graph],
  );

  // Revert the latest structural mutation in memory (used by button and Ctrl+Z / Cmd+Z) (spec 21)
  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) {
      return;
    }
    const previousGraph = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setGraph(previousGraph);
    setSelectedEdgeKey(null);
    setSaveError(null);
    setStatusNotice('Laatste wijziging ongedaan gemaakt.');
  }, [undoStack]);

  const anyModalOpen = Boolean(
    stepModalCtx ||
      showDetailsModal ||
      renameTarget ||
      swapTarget ||
      reattachTarget ||
      unlinkTarget ||
      deleteTarget ||
      showCloneDialog ||
      pendingLeaveAction,
  );

  // Bind Ctrl+Z / Cmd+Z to undo while in structure edit mode with no dialog open (spec 21)
  useEffect(() => {
    if (!isEditMode || anyModalOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [anyModalOpen, handleUndo, isEditMode]);

  // Persist structure edits to the CMS API and return to view mode on success (spec 21)
  async function handleSaveStructure(navigateBackAfter = false) {
    if (!token || !caseData || !graph || isSavingStructure) {
      return;
    }

    setIsSavingStructure(true);
    setSaveError(null);

    try {
      const result = await saveCmsCaseStructure(token, {
        caseData,
        caseStatus,
        nextGraph: graph,
        originalQuestions,
        originalOptions,
      });

      setCaseData(result.caseData);
      setOriginalQuestions(result.questions);
      setOriginalOptions(result.options);
      setSavedGraph(result.graph);
      setGraph(result.graph);
      setUndoStack([]);
      setSelectedNodeId(null);
      setSelectedEdgeKey(null);
      setIsEditMode(false);
      setPendingLeaveAction(null);
      if (caseId) {
        clearCaseEditorDraft(caseId);
      }

      if (navigateBackAfter) {
        navigate(moduleId ? `/cms/modules/${moduleId}` : '/cms/modules');
      } else {
        setStatusNotice('Structuur opgeslagen.');
      }
    } catch (err) {
      setPendingLeaveAction(null);
      setSaveError(mapCaseEditorError(err));
    } finally {
      setIsSavingStructure(false);
    }
  }

  // Discard unsaved structure edits and either exit edit mode or navigate back to the module list
  function handleDiscardChanges(navigateBackAfter: boolean) {
    if (savedGraph) {
      setGraph(savedGraph);
    }
    setUndoStack([]);
    setSelectedNodeId(null);
    setSelectedEdgeKey(null);
    setSaveError(null);
    setIsEditMode(false);
    setPendingLeaveAction(null);
    if (caseId) {
      clearCaseEditorDraft(caseId);
    }

    if (navigateBackAfter) {
      navigate(moduleId ? `/cms/modules/${moduleId}` : '/cms/modules');
    } else {
      setStatusNotice('Wijzigingen verworpen.');
    }
  }

  // Clone a published case into a new Concept copy and navigate to the new draft in structure edit mode (spec 21)
  async function handleConfirmClone() {
    if (!token || !moduleId || !caseData || isCloning) {
      return;
    }

    setIsCloning(true);
    setCloneError(null);

    try {
      const cloned = await clonePublishedCaseToDraft(token, {
        moduleId,
        sourceCase: caseData,
        sourceQuestions: originalQuestions,
        sourceOptions: originalOptions,
        nextSortIndex,
      });

      setShowCloneDialog(false);
      navigate(`/cms/modules/${moduleId}/cases/${cloned.newCase.uuid}/edit`, {
        replace: true,
        state: {
          startInEditMode: true,
          cmsVersion: cloned.nextVersion,
          notice: `Conceptversie v${cloned.nextVersion} aangemaakt. De gepubliceerde versie blijft ongewijzigd online.`,
        },
      });
    } catch (err) {
      setCloneError(mapCaseEditorError(err));
    } finally {
      setIsCloning(false);
    }
  }

  // Save metadata changes (and optional Concept -> Gepubliceerd transition) from Gegevens bewerken (spec 21)
  async function handleSaveDetails(details: CmsCaseDetailsInput) {
    if (!token || !caseData || isSavingDetails) {
      return;
    }

    setIsSavingDetails(true);
    setDetailsError(null);

    try {
      const justPublished = caseStatus !== 'published' && details.status === 'published';
      const result = await saveCmsCaseDetails(token, caseData, details);
      setCaseData(result.caseData);
      setCaseStatus(result.caseStatus);
      setCaseCategoryLabel(result.caseCategoryLabel);
      setShowDetailsModal(false);
      setStatusNotice(
        justPublished
          ? `"${details.name}" is opgeslagen en gepubliceerd.`
          : 'Gegevens opgeslagen.',
      );
    } catch (err) {
      setDetailsError(mapCaseEditorError(err));
    } finally {
      setIsSavingDetails(false);
    }
  }

  // Navigate to a step content editor while preserving Concept status when live API omits Case.status (spec 23)
  function openStepEditor(targetStepId: string) {
    if (!moduleId || !caseId) {
      return;
    }
    if (caseStatus === 'draft') {
      setCmsCaseLocalState(caseId, { status: 'draft', version: caseVersion });
    }
    navigate(`/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(targetStepId)}`);
  }

  // Keep shared CMS AppHeader identical across loading, 404, error, and ready states (spec 21)
  const headerTitle = moduleTitle ? `Module - ${moduleTitle}` : 'Module';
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

  const backToOverviewPath = moduleId ? `/cms/modules/${moduleId}` : '/cms/modules';

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-editor-page">
          <div
            data-testid="cms-editor-loading"
            className="modules-loading"
            role="status"
            aria-label="Casus laden"
          >
            <div className="spinner" />
            <span>Casus laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-editor-page">
          <div data-testid="cms-editor-error" className="modules-error" role="alert">
            <p>{loadError || 'De gegevens kunnen niet worden geladen.'}</p>
            <button
              type="button"
              data-testid="cms-editor-retry-button"
              className="cms-editor-btn cms-editor-btn--primary"
              onClick={() => void loadEditorData()}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'not_found' || !caseData || !graph) {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-editor-page">
          <div data-testid="cms-editor-not-found" className="modules-error" role="alert">
            <p>{loadError || 'Deze casus kon niet worden gevonden.'}</p>
            <button
              type="button"
              data-testid="cms-editor-not-found-back"
              className="cms-editor-btn cms-editor-btn--primary"
              onClick={() => navigate(backToOverviewPath)}
            >
              Terug naar overzicht
            </button>
          </div>
        </main>
      </div>
    );
  }

  const displayCaseTitle = caseData.name?.trim() || 'Naamloze casus';
  const statusBadge = getStatusBadgeConfig(caseStatus);
  const metadataParts: string[] = [];
  if (caseCategoryLabel) {
    metadataParts.push(caseCategoryLabel);
  }
  if (
    typeof caseData.estimated_study_time === 'number' &&
    Number.isFinite(caseData.estimated_study_time)
  ) {
    metadataParts.push(`Geschatte tijd: ${caseData.estimated_study_time} min`);
  }

  // Compute eligible parent candidates for ReattachStepDialog (reachable, non-terminal, cycle-free)
  const reachableIds = getReachableNodeIds(graph);
  const reattachCandidates = reattachTarget
    ? graph.nodes.filter((candidate) => {
        if (
          candidate.id === reattachTarget.id ||
          !reachableIds.has(candidate.id) ||
          isTerminalStepKind(candidate.kind)
        ) {
          return false;
        }
        if (candidate.isStart && isTerminalStepKind(reattachTarget.kind)) {
          return false;
        }
        if (!candidate.isBranching && hasOutgoingConnection(graph, candidate.id)) {
          return false;
        }
        return !wouldCreateCycle(graph, candidate.id, reattachTarget.id);
      })
    : [];

  const swapCandidates = swapTarget
    ? graph.nodes.filter((candidate) => !candidate.isStart && candidate.id !== swapTarget.id)
    : [];

  const unlinkFromNode = unlinkTarget
    ? graph.nodes.find((node) => node.id === unlinkTarget.fromId)
    : undefined;
  const unlinkToNode = unlinkTarget
    ? graph.nodes.find((node) => node.id === unlinkTarget.toId)
    : undefined;

  return (
    <div className="modules-shell">
      {header}
      <main id="main-content" tabIndex={-1} className="cms-editor-page">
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
            onClick={() => {
              if (isEditMode && isDirty) {
                setPendingLeaveAction('back');
              } else {
                navigate(backToOverviewPath);
              }
            }}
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
                    onClick={() => {
                      if (caseStatus === 'published') {
                        setCloneError(null);
                        setShowCloneDialog(true);
                      } else {
                        setStatusNotice(null);
                        setSaveError(null);
                        setIsEditMode(true);
                      }
                    }}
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
                    onClick={() => {
                      setDetailsError(null);
                      setShowDetailsModal(true);
                    }}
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
                    onClick={() => void handleSaveStructure(false)}
                  >
                    {isSavingStructure ? 'Opslaan...' : 'Wijzigingen opslaan'}
                  </button>
                  <button
                    type="button"
                    data-testid="cms-editor-cancel-button"
                    disabled={isSavingStructure}
                    className="cms-editor-btn cms-editor-btn--outline"
                    onClick={() => {
                      if (isDirty) {
                        setPendingLeaveAction('cancel');
                      } else {
                        setIsEditMode(false);
                        setSelectedNodeId(null);
                        setSelectedEdgeKey(null);
                      }
                    }}
                  >
                    Annuleren
                  </button>
                  <button
                    type="button"
                    data-testid="cms-editor-undo-button"
                    disabled={undoStack.length === 0 || isSavingStructure}
                    className="cms-editor-btn cms-editor-btn--outline"
                    onClick={handleUndo}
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
                onClick={() => {
                  setGraph(recoverableDraft.graph);
                  setIsEditMode(true);
                  setRecoverableDraft(null);
                  setStatusNotice('Lokaal concept hersteld.');
                }}
              >
                Herstellen
              </button>
              <button
                type="button"
                data-testid="cms-editor-discard-draft-button"
                className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                onClick={() => {
                  if (caseId) {
                    clearCaseEditorDraft(caseId);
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
              onClick={() => setStatusNotice(null)}
            >
              Sluiten
            </button>
          </div>
        ) : null}

        {/* Spec 21 / 23: Fixed Introductie card alone; clicking in view mode opens the Introductie content editor */}
        <div className="cms-editor-intro-row">
          <button
            type="button"
            data-testid="cms-editor-intro-card"
            className="cms-editor-intro-card"
            onClick={() => {
              if (!isEditMode) {
                openStepEditor(INTRO_STEP_ID);
              }
            }}
          >
            <CaseStepIcon kind="INTRO" size="md" />
            <span>Introductie</span>
          </button>
        </div>

        {isDesktop ? (
          <CaseEditorFlowCanvas
            graph={graph}
            isEditMode={isEditMode}
            selectedNodeId={selectedNodeId}
            selectedEdgeKey={selectedEdgeKey}
            onSelectNode={setSelectedNodeId}
            onSelectEdge={setSelectedEdgeKey}
            onViewNodeClick={(node) => openStepEditor(node.id)}
            onConnectNodes={(fromId, toId) => {
              const res = addBranchOrNextStep(graph, fromId, {
                mode: 'existing',
                targetNodeId: toId,
              });
              if (res.targetNodeId) {
                commitGraphMutation(res.graph, 'Verbinding toegevoegd.');
              }
            }}
            onSwapNodes={(idA, idB) => {
              const swapped = swapNonStartSteps(graph, idA, idB);
              commitGraphMutation(swapped, 'Stappen van plaats gewisseld.');
              setSelectedNodeId(idA);
            }}
            onRequestReattach={setReattachTarget}
            onRequestRename={setRenameTarget}
            onRequestSwap={setSwapTarget}
            onRequestAddBranch={(node) => setStepModalCtx({ kind: 'branch', fromId: node.id })}
            onRequestDelete={setDeleteTarget}
            onRequestInsertOnEdge={(edge) => {
              setSelectedEdgeKey(null);
              setStepModalCtx({ kind: 'edge', fromId: edge.fromId, toId: edge.toId });
            }}
            onRequestUnlinkEdge={setUnlinkTarget}
            onAlignNotice={() => setStatusNotice('Stappen automatisch uitgelijnd.')}
          />
        ) : (
          <CaseEditorMobileList
            graph={graph}
            isEditMode={isEditMode}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onViewNodeClick={(node) => openStepEditor(node.id)}
            onRequestReattach={setReattachTarget}
            onRequestRename={setRenameTarget}
            onRequestSwap={setSwapTarget}
            onRequestAddBranch={(node) => setStepModalCtx({ kind: 'branch', fromId: node.id })}
            onRequestDelete={setDeleteTarget}
            onRequestInsertOnEdge={(edge) =>
              setStepModalCtx({ kind: 'edge', fromId: edge.fromId, toId: edge.toId })
            }
            onRequestUnlinkEdge={setUnlinkTarget}
          />
        )}
      </main>

      {stepModalCtx ? (
        <CaseEditorStepModal
          context={stepModalCtx}
          graph={graph}
          onCancel={() => setStepModalCtx(null)}
          onConfirmInsert={(stepKey: Exclude<AddableStepKey, 'FINISH' | 'RETRY'>) => {
            if (stepModalCtx.kind !== 'edge') {
              return;
            }
            const res = insertStepOnEdge(graph, stepModalCtx.fromId, stepModalCtx.toId, stepKey);
            commitGraphMutation(res.graph, 'Stap tussengevoegd.');
            setSelectedNodeId(res.createdNodeId);
            setStepModalCtx(null);
          }}
          onConfirmBranch={(payload: AddBranchPayload) => {
            if (stepModalCtx.kind !== 'branch') {
              return;
            }
            const res = addBranchOrNextStep(graph, stepModalCtx.fromId, payload);
            if (res.targetNodeId) {
              commitGraphMutation(
                res.graph,
                payload.mode === 'new' ? 'Stap toegevoegd.' : 'Koppeling toegevoegd.',
              );
              setSelectedNodeId(res.targetNodeId);
            }
            setStepModalCtx(null);
          }}
        />
      ) : null}

      {showDetailsModal ? (
        <CaseEditorDetailsModal
          initialName={displayCaseTitle}
          initialCategory={normalizeCategoryCode(caseData.category)}
          initialEstimatedStudyTime={
            typeof caseData.estimated_study_time === 'number'
              ? caseData.estimated_study_time
              : null
          }
          caseStatus={caseStatus}
          readiness={readiness}
          isSaving={isSavingDetails}
          errorMessage={detailsError}
          onCancel={() => setShowDetailsModal(false)}
          onSave={(details) => void handleSaveDetails(details)}
        />
      ) : null}

      {renameTarget ? (
        <RenameStepDialog
          node={renameTarget}
          onCancel={() => setRenameTarget(null)}
          onConfirm={(nextTitle) => {
            commitGraphMutation(
              renameStep(graph, renameTarget.id, nextTitle),
              `Stap hernoemd naar "${nextTitle}".`,
            );
            setRenameTarget(null);
          }}
        />
      ) : null}

      {swapTarget ? (
        <SwapStepDialog
          sourceNode={swapTarget}
          candidates={swapCandidates}
          onCancel={() => setSwapTarget(null)}
          onConfirm={(targetId) => {
            commitGraphMutation(
              swapNonStartSteps(graph, swapTarget.id, targetId),
              'Stappen van plaats gewisseld.',
            );
            setSwapTarget(null);
          }}
        />
      ) : null}

      {reattachTarget ? (
        <ReattachStepDialog
          orphanNode={reattachTarget}
          candidates={reattachCandidates}
          onCancel={() => setReattachTarget(null)}
          onConfirm={(parentId) => {
            commitGraphMutation(
              reattachOrphanStep(graph, reattachTarget.id, parentId),
              'Stap opnieuw gekoppeld.',
            );
            setReattachTarget(null);
          }}
        />
      ) : null}

      {unlinkTarget && unlinkFromNode && unlinkToNode ? (
        <UnlinkEdgeDialog
          edge={unlinkTarget}
          fromNode={unlinkFromNode}
          toNode={unlinkToNode}
          onCancel={() => setUnlinkTarget(null)}
          onConfirm={(optionIdOrAll) => {
            commitGraphMutation(
              unlinkEdge(graph, unlinkTarget.fromId, unlinkTarget.toId, optionIdOrAll),
              unlinkFromNode.isBranching
                ? 'Verbinding losgemaakt. De geschreven antwoordtekst is bewaard gebleven.'
                : 'Verbinding verwijderd.',
            );
            setSelectedEdgeKey(null);
            setUnlinkTarget(null);
          }}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteStepDialog
          node={deleteTarget}
          hasSingleOutgoing={
            !deleteTarget.isBranching && hasOutgoingConnection(graph, deleteTarget.id)
          }
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            commitGraphMutation(
              deleteStep(graph, deleteTarget.id),
              deleteTarget.isBranching
                ? `"${deleteTarget.title}" verwijderd. Vervolgstappen zijn losgekoppeld en blijven beschikbaar.`
                : `"${deleteTarget.title}" verwijderd.`,
            );
            setSelectedNodeId(null);
            setSelectedEdgeKey(null);
            setDeleteTarget(null);
          }}
        />
      ) : null}

      {showCloneDialog ? (
        <ClonePublishedCaseDialog
          caseTitle={displayCaseTitle}
          nextVersion={caseVersion + 1}
          isCloning={isCloning}
          errorMessage={cloneError}
          onCancel={() => setShowCloneDialog(false)}
          onConfirm={() => void handleConfirmClone()}
        />
      ) : null}

      {pendingLeaveAction ? (
        <UnsavedGraphDialog
          isSaving={isSavingStructure}
          onStay={() => setPendingLeaveAction(null)}
          onDiscard={() => handleDiscardChanges(pendingLeaveAction === 'back')}
          onSave={() => void handleSaveStructure(pendingLeaveAction === 'back')}
        />
      ) : null}
    </div>
  );
}
