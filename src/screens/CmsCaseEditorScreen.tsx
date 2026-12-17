import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CaseEditorFlowCanvas } from '../components/CaseEditorFlowCanvas';
import { CaseEditorHeaderToolbar } from '../components/CaseEditorHeaderToolbar';
import { CaseEditorMobileList } from '../components/CaseEditorMobileList';
import { ActiveEditorDialog, CaseEditorModals } from '../components/CaseEditorModals';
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
import { isNotFoundError } from '../services/cmsCasesService';
import {
  clearCaseEditorDraft,
  loadCaseEditorDraft,
  saveCaseEditorDraft,
  StoredCaseEditorDraft,
} from '../utils/caseEditorDraftStorage';
import {
  addBranchOrNextStep,
  CaseEditorGraph,
  evaluatePublishReadiness,
  INTRO_STEP_ID,
  PublishReadiness,
  swapNonStartSteps,
} from '../utils/caseGraph';
import { setCmsCaseLocalState } from '../utils/caseLocalStateStorage';
import { CmsItemStatus } from '../utils/cmsCases';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import { useIsDesktop } from '../utils/useMediaQuery';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

type EditorLocationState = {
  startInEditMode?: boolean;
  cmsVersion?: number;
  notice?: string;
} | null;

const EMPTY_READINESS: PublishReadiness = {
  ready: false,
  orphanNodeIds: [],
  unlinkedOptionCount: 0,
  hasReachableFinish: false,
  reasons: [],
};

// Check whether two graphs differ so unsaved-changes guards and local draft backups stay accurate
function areGraphsDifferent(left: CaseEditorGraph | null, right: CaseEditorGraph | null): boolean {
  if (!left || !right) {
    return false;
  }
  return JSON.stringify(left) !== JSON.stringify(right);
}

// Build the compact read-only metadata parts shown below the case title (omitting missing fields)
function buildMetadataParts(
  categoryLabel: string | null,
  estimatedStudyTime?: number | null,
): string[] {
  const parts: string[] = [];
  if (categoryLabel) {
    parts.push(categoryLabel);
  }
  if (typeof estimatedStudyTime === 'number' && Number.isFinite(estimatedStudyTime)) {
    parts.push(`Geschatte tijd: ${estimatedStudyTime} min`);
  }
  return parts;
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

  const [activeDialog, setActiveDialog] = useState<ActiveEditorDialog | null>(null);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);

  const isDirty = useMemo(() => areGraphsDifferent(graph, savedGraph), [graph, savedGraph]);
  const readiness = useMemo(
    () => (graph ? evaluatePublishReadiness(graph) : EMPTY_READINESS),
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

  // Bind Ctrl+Z / Cmd+Z to undo while in structure edit mode with no dialog open (spec 21)
  useEffect(() => {
    if (!isEditMode || activeDialog !== null) {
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
  }, [activeDialog, handleUndo, isEditMode]);

  const backToOverviewPath = moduleId ? `/cms/modules/${moduleId}` : '/cms/modules';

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
      setActiveDialog(null);
      if (caseId) {
        clearCaseEditorDraft(caseId);
      }

      if (navigateBackAfter) {
        navigate(backToOverviewPath);
      } else {
        setStatusNotice('Structuur opgeslagen.');
      }
    } catch (err) {
      setActiveDialog(null);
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
    setActiveDialog(null);
    if (caseId) {
      clearCaseEditorDraft(caseId);
    }

    if (navigateBackAfter) {
      navigate(backToOverviewPath);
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

      setActiveDialog(null);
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
      setActiveDialog(null);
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
    navigate(
      `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(targetStepId)}`,
    );
  }

  const headerTitle = moduleTitle ? `Module - ${moduleTitle}` : 'Module';
  const displayCaseTitle = caseData?.name?.trim() || 'Naamloze casus';

  // Render the inner page content for loading, error, 404, or ready states inside one shared shell
  function renderMainContent() {
    if (loadState === 'loading') {
      return (
        <div
          data-testid="cms-editor-loading"
          className="modules-loading"
          role="status"
          aria-label="Casus laden"
        >
          <div className="spinner" />
          <span>Casus laden</span>
        </div>
      );
    }

    if (loadState === 'error') {
      return (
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
      );
    }

    if (loadState === 'not_found' || !caseData || !graph) {
      return (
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
      );
    }

    return (
      <>
        <CaseEditorHeaderToolbar
          displayCaseTitle={displayCaseTitle}
          caseStatus={caseStatus}
          caseVersion={caseVersion}
          metadataParts={buildMetadataParts(caseCategoryLabel, caseData.estimated_study_time)}
          canWriteCases={canWriteCases}
          isEditMode={isEditMode}
          isSavingStructure={isSavingStructure}
          canUndo={undoStack.length > 0}
          readiness={readiness}
          recoverableDraft={recoverableDraft}
          saveError={saveError}
          statusNotice={statusNotice}
          onBackClick={() => {
            if (isEditMode && isDirty) {
              setActiveDialog({ kind: 'unsaved', action: 'back' });
            } else {
              navigate(backToOverviewPath);
            }
          }}
          onStartEditStructure={() => {
            if (caseStatus === 'published') {
              setCloneError(null);
              setActiveDialog({ kind: 'clone' });
            } else {
              setStatusNotice(null);
              setSaveError(null);
              setIsEditMode(true);
            }
          }}
          onOpenDetails={() => {
            setDetailsError(null);
            setActiveDialog({ kind: 'details' });
          }}
          onSaveStructure={() => void handleSaveStructure(false)}
          onCancelEdit={() => {
            if (isDirty) {
              setActiveDialog({ kind: 'unsaved', action: 'cancel' });
            } else {
              setIsEditMode(false);
              setSelectedNodeId(null);
              setSelectedEdgeKey(null);
            }
          }}
          onUndo={handleUndo}
          onRestoreDraft={() => {
            if (!recoverableDraft) {
              return;
            }
            setGraph(recoverableDraft.graph);
            setIsEditMode(true);
            setRecoverableDraft(null);
            setStatusNotice('Lokaal concept hersteld.');
          }}
          onDiscardDraft={() => {
            if (caseId) {
              clearCaseEditorDraft(caseId);
            }
            setRecoverableDraft(null);
          }}
          onDismissStatus={() => setStatusNotice(null)}
        />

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
            onRequestReattach={(node) => setActiveDialog({ kind: 'reattach', node })}
            onRequestRename={(node) => setActiveDialog({ kind: 'rename', node })}
            onRequestSwap={(node) => setActiveDialog({ kind: 'swap', node })}
            onRequestAddBranch={(node) =>
              setActiveDialog({ kind: 'step', context: { kind: 'branch', fromId: node.id } })
            }
            onRequestDelete={(node) => setActiveDialog({ kind: 'delete', node })}
            onRequestInsertOnEdge={(edge) => {
              setSelectedEdgeKey(null);
              setActiveDialog({
                kind: 'step',
                context: { kind: 'edge', fromId: edge.fromId, toId: edge.toId },
              });
            }}
            onRequestUnlinkEdge={(edge) => setActiveDialog({ kind: 'unlink', edge })}
            onAlignNotice={() => setStatusNotice('Stappen automatisch uitgelijnd.')}
          />
        ) : (
          <CaseEditorMobileList
            graph={graph}
            isEditMode={isEditMode}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onViewNodeClick={(node) => openStepEditor(node.id)}
            onRequestReattach={(node) => setActiveDialog({ kind: 'reattach', node })}
            onRequestRename={(node) => setActiveDialog({ kind: 'rename', node })}
            onRequestSwap={(node) => setActiveDialog({ kind: 'swap', node })}
            onRequestAddBranch={(node) =>
              setActiveDialog({ kind: 'step', context: { kind: 'branch', fromId: node.id } })
            }
            onRequestDelete={(node) => setActiveDialog({ kind: 'delete', node })}
            onRequestInsertOnEdge={(edge) =>
              setActiveDialog({
                kind: 'step',
                context: { kind: 'edge', fromId: edge.fromId, toId: edge.toId },
              })
            }
            onRequestUnlinkEdge={(edge) => setActiveDialog({ kind: 'unlink', edge })}
          />
        )}
      </>
    );
  }

  // Keep shared CMS AppHeader identical across loading, 404, error, and ready states (spec 21)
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
      <main className="cms-editor-page">{renderMainContent()}</main>

      {loadState === 'ready' && caseData && graph ? (
        <CaseEditorModals
          activeDialog={activeDialog}
          graph={graph}
          caseData={caseData}
          displayCaseTitle={displayCaseTitle}
          caseStatus={caseStatus}
          caseVersion={caseVersion}
          readiness={readiness}
          isSavingStructure={isSavingStructure}
          isSavingDetails={isSavingDetails}
          detailsError={detailsError}
          isCloning={isCloning}
          cloneError={cloneError}
          onClose={() => setActiveDialog(null)}
          onCommitMutation={commitGraphMutation}
          onSelectNode={setSelectedNodeId}
          onSelectEdge={setSelectedEdgeKey}
          onSaveDetails={(details) => void handleSaveDetails(details)}
          onConfirmClone={() => void handleConfirmClone()}
          onDiscardChanges={handleDiscardChanges}
          onSaveStructure={(navigateBackAfter) => void handleSaveStructure(navigateBackAfter)}
        />
      ) : null}
    </div>
  );
}
