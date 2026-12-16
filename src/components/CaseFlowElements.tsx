import {
  BaseEdge,
  Edge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  Handle,
  Node,
  NodeProps,
  NodeToolbar,
  Position,
} from '@xyflow/react';

import {
  EditorNode,
  GroupedEdge,
  isFixedTitleNode,
  isTerminalStepKind,
  truncateOptionLabel,
} from '../utils/caseGraph';
import { CaseStepIcon } from './CaseStepIcon';

export type CaseFlowNodeData = {
  editorNode: EditorNode;
  isEditMode: boolean;
  isSelected: boolean;
  isOrphan: boolean;
  hasOutgoing: boolean;
  canSwap: boolean;
  onCardClick: (node: EditorNode) => void;
  onRequestReattach: (node: EditorNode) => void;
  onRequestRename: (node: EditorNode) => void;
  onRequestSwap: (node: EditorNode) => void;
  onRequestAddBranch: (node: EditorNode) => void;
  onRequestDelete: (node: EditorNode) => void;
};

export type CaseFlowEdgeData = {
  edge: GroupedEdge;
  fromTitle: string;
  toTitle: string;
  isEditMode: boolean;
  isSelected: boolean;
  isOrphanEdge: boolean;
  onToggleSelect: (edgeKey: string) => void;
  onRequestInsert: (edge: GroupedEdge) => void;
  onRequestUnlink: (edge: GroupedEdge) => void;
};

export type CaseFlowNodeType = Node<CaseFlowNodeData, 'caseStep'>;
export type CaseFlowEdgeType = Edge<CaseFlowEdgeData, 'caseEdge'>;

// Custom React Flow node rendering a UMCG step card and floating <NodeToolbar> when selected in edit mode (spec 21)
export function CaseFlowNode({ data }: NodeProps<CaseFlowNodeType>) {
  const { editorNode, isEditMode, isSelected, isOrphan, hasOutgoing, canSwap } = data;
  const isTerminal = isTerminalStepKind(editorNode.kind);
  const canAddNext = !isTerminal && !editorNode.isBranching && !hasOutgoing;
  const unlinkedAnswersCount = editorNode.isBranching
    ? editorNode.options.filter((opt) => !opt.nextNodeId && !opt.endsCase).length
    : 0;

  let subLabel: string | null = null;
  let subIsWarning = false;
  if (isOrphan) {
    subLabel = 'Losgekoppeld';
    subIsWarning = true;
  } else if (editorNode.isStart) {
    subLabel = 'Startstap';
  } else if (unlinkedAnswersCount > 0) {
    subLabel = `${unlinkedAnswersCount} los antwoord`;
    subIsWarning = true;
  }

  return (
    <>
      <NodeToolbar isVisible={isEditMode && isSelected} position={Position.Top} offset={10}>
        <div
          role="toolbar"
          aria-label={`Acties voor ${editorNode.title}`}
          data-testid={`cms-node-toolbar-${editorNode.id}`}
          className="cms-editor-floating-toolbar"
        >
          {isOrphan ? (
            <button
              type="button"
              data-testid={`cms-node-reattach-${editorNode.id}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
              onClick={() => data.onRequestReattach(editorNode)}
            >
              Koppel
            </button>
          ) : null}

          {!isFixedTitleNode(editorNode) ? (
            <button
              type="button"
              data-testid={`cms-node-rename-${editorNode.id}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={() => data.onRequestRename(editorNode)}
            >
              Hernoemen
            </button>
          ) : null}

          {!editorNode.isStart && canSwap ? (
            <button
              type="button"
              data-testid={`cms-node-swap-${editorNode.id}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={() => data.onRequestSwap(editorNode)}
            >
              Wissel van plaats
            </button>
          ) : null}

          {editorNode.isBranching ? (
            <button
              type="button"
              data-testid={`cms-node-branch-${editorNode.id}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={() => data.onRequestAddBranch(editorNode)}
            >
              + Tak
            </button>
          ) : null}

          {canAddNext ? (
            <button
              type="button"
              data-testid={`cms-node-next-${editorNode.id}`}
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={() => data.onRequestAddBranch(editorNode)}
            >
              + Stap
            </button>
          ) : null}

          {!editorNode.isStart ? (
            <>
              <span className="cms-editor-toolbar-divider" aria-hidden="true" />
              <button
                type="button"
                data-testid={`cms-node-delete-${editorNode.id}`}
                className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                onClick={() => data.onRequestDelete(editorNode)}
              >
                Verwijderen
              </button>
            </>
          ) : null}
        </div>
      </NodeToolbar>

      {/* Spec 21: keep handles mounted in view mode (visually hidden) so React Flow always anchors edges */}
      {!editorNode.isStart ? (
        <Handle
          type="target"
          position={Position.Left}
          isConnectable={isEditMode}
          className={`cms-editor-handle ${isEditMode ? '' : 'cms-editor-handle--hidden'}`.trim()}
          aria-label={`Ingang voor ${editorNode.title}`}
        />
      ) : null}

      <button
        type="button"
        data-testid={`cms-flow-node-${editorNode.id}`}
        onClick={(event) => {
          event.stopPropagation();
          data.onCardClick(editorNode);
        }}
        className={[
          'cms-editor-node-card',
          !isEditMode ? 'nopan' : '',
          isEditMode && isSelected ? 'cms-editor-node-card--selected' : '',
          isOrphan ? 'cms-editor-node-card--orphan' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <CaseStepIcon kind={editorNode.kind} size="md" />
        <span className="cms-editor-node-text">
          <span className="cms-editor-node-title">{editorNode.title}</span>
          {subLabel ? (
            <span
              className={`cms-editor-node-sub ${subIsWarning ? 'cms-editor-node-sub--warn' : ''}`.trim()}
            >
              {subLabel}
            </span>
          ) : null}
        </span>
      </button>

      {!isTerminal ? (
        <Handle
          type="source"
          position={Position.Right}
          isConnectable={isEditMode}
          className={`cms-editor-handle ${isEditMode ? '' : 'cms-editor-handle--hidden'}`.trim()}
          aria-label={`Uitgang van ${editorNode.title}`}
        />
      ) : null}
    </>
  );
}

// Custom React Flow edge showing directional arrowhead, truncated/grouped answer pill, and edit toolbar (spec 21)
export function CaseFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<CaseFlowEdgeType>) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  if (!data) {
    return <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} />;
  }

  const { edge, fromTitle, toTitle, isEditMode, isSelected, isOrphanEdge } = data;
  const isGrouped = edge.labels.length > 1;
  const pillText = isGrouped
    ? `${edge.labels.length} antwoorden`
    : edge.labels.length === 1
      ? truncateOptionLabel(edge.labels[0])
      : '';
  const fullTooltip = isGrouped
    ? edge.labels.map((label, idx) => `${idx + 1}. ${label}`).join('\n')
    : (edge.labels[0] ?? '');

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: isSelected ? '#b54708' : isOrphanEdge ? '#c98840' : '#92745f',
          strokeWidth: isSelected ? 2.4 : 1.75,
          strokeDasharray: isOrphanEdge ? '5 4' : undefined,
        }}
      />
      {pillText || isEditMode ? (
        <EdgeLabelRenderer>
          <div
            className="cms-editor-edge-label-wrap nodrag nopan"
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
          >
            {pillText ? (
              <span
                title={fullTooltip}
                aria-label={fullTooltip}
                data-testid={`cms-edge-pill-${edge.key}`}
                className={`cms-editor-edge-pill ${isGrouped ? 'cms-editor-edge-pill--grouped' : ''}`.trim()}
              >
                {pillText}
              </span>
            ) : null}

            {isEditMode ? (
              <button
                type="button"
                data-testid={`cms-edge-plus-${edge.key}`}
                aria-label={`Acties voor verbinding tussen ${fromTitle} en ${toTitle}`}
                aria-expanded={isSelected}
                className={`cms-editor-edge-plus ${isSelected ? 'cms-editor-edge-plus--active' : ''}`.trim()}
                onClick={(event) => {
                  event.stopPropagation();
                  data.onToggleSelect(edge.key);
                }}
              >
                +
              </button>
            ) : null}

            {isEditMode && isSelected ? (
              <div
                role="toolbar"
                aria-label={`Verbinding tussen ${fromTitle} en ${toTitle}`}
                data-testid={`cms-edge-toolbar-${edge.key}`}
                className="cms-editor-floating-toolbar"
              >
                <button
                  type="button"
                  data-testid={`cms-edge-insert-${edge.key}`}
                  className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
                  onClick={(event) => {
                    event.stopPropagation();
                    data.onRequestInsert(edge);
                  }}
                >
                  + Stap tussenvoegen
                </button>
                <button
                  type="button"
                  data-testid={`cms-edge-unlink-${edge.key}`}
                  className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                  onClick={(event) => {
                    event.stopPropagation();
                    data.onRequestUnlink(edge);
                  }}
                >
                  Verbinding verwijderen
                </button>
              </div>
            ) : null}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}
