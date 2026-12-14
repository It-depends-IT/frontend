import { CmsCaseDetailsInput, CmsEditorCaseDto } from '../services/cmsCaseEditorService';
import {
  addBranchOrNextStep,
  AddBranchPayload,
  AddableStepKey,
  CaseEditorGraph,
  deleteStep,
  EditorNode,
  getReattachCandidates,
  GroupedEdge,
  hasOutgoingConnection,
  insertStepOnEdge,
  PublishReadiness,
  reattachOrphanStep,
  renameStep,
  swapNonStartSteps,
  unlinkEdge,
} from '../utils/caseGraph';
import { CmsItemStatus, normalizeCaseCategoryCode } from '../utils/cmsCases';
import {
  ClonePublishedCaseDialog,
  DeleteStepDialog,
  ReattachStepDialog,
  RenameStepDialog,
  SwapStepDialog,
  UnlinkEdgeDialog,
  UnsavedGraphDialog,
} from './CaseEditorActionDialogs';
import { CaseEditorDetailsModal } from './CaseEditorDetailsModal';
import { CaseEditorStepModal, StepModalContext } from './CaseEditorStepModal';

// Discriminated union guaranteeing at most one case editor dialog is open at a time (spec 21)
export type ActiveEditorDialog =
  | { kind: 'step'; context: StepModalContext }
  | { kind: 'details' }
  | { kind: 'rename'; node: EditorNode }
  | { kind: 'swap'; node: EditorNode }
  | { kind: 'reattach'; node: EditorNode }
  | { kind: 'unlink'; edge: GroupedEdge }
  | { kind: 'delete'; node: EditorNode }
  | { kind: 'clone' }
  | { kind: 'unsaved'; action: 'cancel' | 'back' };

type CaseEditorModalsProps = {
  activeDialog: ActiveEditorDialog | null;
  graph: CaseEditorGraph;
  caseData: CmsEditorCaseDto;
  displayCaseTitle: string;
  caseStatus: CmsItemStatus;
  caseVersion: number;
  readiness: PublishReadiness;
  isSavingStructure: boolean;
  isSavingDetails: boolean;
  detailsError: string | null;
  isCloning: boolean;
  cloneError: string | null;
  onClose: () => void;
  onCommitMutation: (nextGraph: CaseEditorGraph, notice?: string) => void;
  onSelectNode: (nodeId: string | null) => void;
  onSelectEdge: (edgeKey: string | null) => void;
  onSaveDetails: (details: CmsCaseDetailsInput) => void;
  onConfirmClone: () => void;
  onDiscardChanges: (navigateBackAfter: boolean) => void;
  onSaveStructure: (navigateBackAfter: boolean) => void;
};

// Render whichever single modal or confirmation dialog is currently active in the case editor (spec 21)
export function CaseEditorModals({
  activeDialog,
  graph,
  caseData,
  displayCaseTitle,
  caseStatus,
  caseVersion,
  readiness,
  isSavingStructure,
  isSavingDetails,
  detailsError,
  isCloning,
  cloneError,
  onClose,
  onCommitMutation,
  onSelectNode,
  onSelectEdge,
  onSaveDetails,
  onConfirmClone,
  onDiscardChanges,
  onSaveStructure,
}: CaseEditorModalsProps) {
  if (!activeDialog) {
    return null;
  }

  switch (activeDialog.kind) {
    case 'step': {
      const { context } = activeDialog;
      return (
        <CaseEditorStepModal
          context={context}
          graph={graph}
          onCancel={onClose}
          onConfirmInsert={(stepKey: Exclude<AddableStepKey, 'FINISH' | 'RETRY'>) => {
            if (context.kind !== 'edge') {
              return;
            }
            const res = insertStepOnEdge(graph, context.fromId, context.toId, stepKey);
            onCommitMutation(res.graph, 'Stap tussengevoegd.');
            onSelectNode(res.createdNodeId);
            onClose();
          }}
          onConfirmBranch={(payload: AddBranchPayload) => {
            if (context.kind !== 'branch') {
              return;
            }
            const res = addBranchOrNextStep(graph, context.fromId, payload);
            if (res.targetNodeId) {
              onCommitMutation(
                res.graph,
                payload.mode === 'new' ? 'Stap toegevoegd.' : 'Koppeling toegevoegd.',
              );
              onSelectNode(res.targetNodeId);
            }
            onClose();
          }}
        />
      );
    }

    case 'details':
      return (
        <CaseEditorDetailsModal
          initialName={displayCaseTitle}
          initialCategory={normalizeCaseCategoryCode(caseData.category)}
          initialEstimatedStudyTime={
            typeof caseData.estimated_study_time === 'number'
              ? caseData.estimated_study_time
              : null
          }
          caseStatus={caseStatus}
          readiness={readiness}
          isSaving={isSavingDetails}
          errorMessage={detailsError}
          onCancel={onClose}
          onSave={onSaveDetails}
        />
      );

    case 'rename':
      return (
        <RenameStepDialog
          node={activeDialog.node}
          onCancel={onClose}
          onConfirm={(nextTitle) => {
            onCommitMutation(
              renameStep(graph, activeDialog.node.id, nextTitle),
              `Stap hernoemd naar "${nextTitle}".`,
            );
            onClose();
          }}
        />
      );

    case 'swap': {
      const candidates = graph.nodes.filter(
        (candidate) => !candidate.isStart && candidate.id !== activeDialog.node.id,
      );
      return (
        <SwapStepDialog
          sourceNode={activeDialog.node}
          candidates={candidates}
          onCancel={onClose}
          onConfirm={(targetId) => {
            onCommitMutation(
              swapNonStartSteps(graph, activeDialog.node.id, targetId),
              'Stappen van plaats gewisseld.',
            );
            onClose();
          }}
        />
      );
    }

    case 'reattach':
      return (
        <ReattachStepDialog
          orphanNode={activeDialog.node}
          candidates={getReattachCandidates(graph, activeDialog.node)}
          onCancel={onClose}
          onConfirm={(parentId) => {
            onCommitMutation(
              reattachOrphanStep(graph, activeDialog.node.id, parentId),
              'Stap opnieuw gekoppeld.',
            );
            onClose();
          }}
        />
      );

    case 'unlink': {
      const fromNode = graph.nodes.find((node) => node.id === activeDialog.edge.fromId);
      const toNode = graph.nodes.find((node) => node.id === activeDialog.edge.toId);
      if (!fromNode || !toNode) {
        return null;
      }
      return (
        <UnlinkEdgeDialog
          edge={activeDialog.edge}
          fromNode={fromNode}
          toNode={toNode}
          onCancel={onClose}
          onConfirm={(optionIdOrAll) => {
            onCommitMutation(
              unlinkEdge(graph, activeDialog.edge.fromId, activeDialog.edge.toId, optionIdOrAll),
              fromNode.isBranching
                ? 'Verbinding losgemaakt. De geschreven antwoordtekst is bewaard gebleven.'
                : 'Verbinding verwijderd.',
            );
            onSelectEdge(null);
            onClose();
          }}
        />
      );
    }

    case 'delete':
      return (
        <DeleteStepDialog
          node={activeDialog.node}
          hasSingleOutgoing={
            !activeDialog.node.isBranching && hasOutgoingConnection(graph, activeDialog.node.id)
          }
          onCancel={onClose}
          onConfirm={() => {
            onCommitMutation(
              deleteStep(graph, activeDialog.node.id),
              activeDialog.node.isBranching
                ? `"${activeDialog.node.title}" verwijderd. Vervolgstappen zijn losgekoppeld en blijven beschikbaar.`
                : `"${activeDialog.node.title}" verwijderd.`,
            );
            onSelectNode(null);
            onSelectEdge(null);
            onClose();
          }}
        />
      );

    case 'clone':
      return (
        <ClonePublishedCaseDialog
          caseTitle={displayCaseTitle}
          nextVersion={caseVersion + 1}
          isCloning={isCloning}
          errorMessage={cloneError}
          onCancel={onClose}
          onConfirm={onConfirmClone}
        />
      );

    case 'unsaved': {
      const navigateBackAfter = activeDialog.action === 'back';
      return (
        <UnsavedGraphDialog
          isSaving={isSavingStructure}
          onStay={onClose}
          onDiscard={() => onDiscardChanges(navigateBackAfter)}
          onSave={() => onSaveStructure(navigateBackAfter)}
        />
      );
    }
  }
}
