import { useCallback, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Connection,
  Edge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  Handle,
  MarkerType,
  Node,
  NodeProps,
  NodeToolbar,
  OnNodeDrag,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {
  CaseEditorGraph,
  computeDagreLayout,
  deriveGroupedEdges,
  EditorNode,
  getReachableNodeIds,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  GroupedEdge,
  hasOutgoingConnection,
  isFixedTitleNode,
  isTerminalStepKind,
  truncateOptionLabel,
  wouldCreateCycle,
} from '../utils/caseGraph';
import { CaseStepIcon } from './CaseStepIcon';

type CaseFlowNodeData = {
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

type CaseFlowEdgeData = {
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

type CaseFlowNodeType = Node<CaseFlowNodeData, 'caseStep'>;
type CaseFlowEdgeType = Edge<CaseFlowEdgeData, 'caseEdge'>;

type CaseEditorFlowCanvasProps = {
  graph: CaseEditorGraph;
  isEditMode: boolean;
  selectedNodeId: string | null;
  selectedEdgeKey: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onSelectEdge: (edgeKey: string | null) => void;
  onViewNodeClick: (node: EditorNode) => void;
  onConnectNodes: (fromId: string, toId: string) => void;
  onSwapNodes: (idA: string, idB: string) => void;
  onRequestReattach: (node: EditorNode) => void;
  onRequestRename: (node: EditorNode) => void;
  onRequestSwap: (node: EditorNode) => void;
  onRequestAddBranch: (node: EditorNode) => void;
  onRequestDelete: (node: EditorNode) => void;
  onRequestInsertOnEdge: (edge: GroupedEdge) => void;
  onRequestUnlinkEdge: (edge: GroupedEdge) => void;
  onAlignNotice: () => void;
};

// Custom React Flow node rendering a UMCG step card and floating <NodeToolbar> when selected in edit mode (spec 21)
function CaseFlowNode({ data }: NodeProps<CaseFlowNodeType>) {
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
      <NodeToolbar
        isVisible={isEditMode && isSelected}
        position={Position.Top}
        offset={10}
      >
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
function CaseFlowEdge({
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

const NODE_TYPES = { caseStep: CaseFlowNode };
const EDGE_TYPES = { caseEdge: CaseFlowEdge };

// Accessible bottom-left zoom and Dagre re-align controls inside ReactFlowProvider (spec 21)
function CanvasZoomControls({ onAlign }: { onAlign: () => void }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <div className="cms-editor-zoom-controls" role="group" aria-label="Zoom en uitlijnen">
      <button
        type="button"
        data-testid="cms-canvas-zoom-out"
        aria-label="Uitzoomen"
        className="cms-editor-zoom-btn"
        onClick={() => void zoomOut({ duration: 0 })}
      >
        &minus;
      </button>
      <span data-testid="cms-canvas-zoom-readout" className="cms-editor-zoom-readout">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        data-testid="cms-canvas-zoom-in"
        aria-label="Inzoomen"
        className="cms-editor-zoom-btn"
        onClick={() => void zoomIn({ duration: 0 })}
      >
        +
      </button>
      <span className="cms-editor-toolbar-divider" aria-hidden="true" />
      <button
        type="button"
        data-testid="cms-canvas-align-button"
        className="cms-editor-zoom-btn"
        onClick={() => {
          onAlign();
          void fitView({ padding: 0.2, duration: 0 });
        }}
      >
        Uitlijnen
      </button>
    </div>
  );
}

// Inner React Flow canvas bound to deterministic Dagre layout and strict-DAG rules (spec 21)
function CaseEditorFlowCanvasInner(props: CaseEditorFlowCanvasProps) {
  const {
    graph,
    isEditMode,
    selectedNodeId,
    selectedEdgeKey,
    onSelectNode,
    onSelectEdge,
    onViewNodeClick,
    onConnectNodes,
    onSwapNodes,
    onRequestReattach,
    onRequestRename,
    onRequestSwap,
    onRequestAddBranch,
    onRequestDelete,
    onRequestInsertOnEdge,
    onRequestUnlinkEdge,
    onAlignNotice,
  } = props;

  // Incrementing layoutVersion snaps dragged nodes cleanly back to Dagre coordinates when not dropped on a swap target
  const [layoutVersion, setLayoutVersion] = useState(0);

  const layout = useMemo(() => {
    void layoutVersion;
    return computeDagreLayout(graph);
  }, [graph, layoutVersion]);

  const reachable = useMemo(() => getReachableNodeIds(graph), [graph]);
  const groupedEdges = useMemo(() => deriveGroupedEdges(graph), [graph]);
  const nonStartCount = useMemo(
    () => graph.nodes.filter((node) => !node.isStart).length,
    [graph.nodes],
  );

  const handleCardClick = useCallback(
    (node: EditorNode) => {
      if (!isEditMode) {
        onViewNodeClick(node);
        return;
      }
      onSelectEdge(null);
      onSelectNode(node.id);
    },
    [isEditMode, onSelectEdge, onSelectNode, onViewNodeClick],
  );

  const handleToggleEdge = useCallback(
    (edgeKey: string) => {
      onSelectNode(null);
      onSelectEdge(selectedEdgeKey === edgeKey ? null : edgeKey);
    },
    [onSelectEdge, onSelectNode, selectedEdgeKey],
  );

  const flowNodes: CaseFlowNodeType[] = useMemo(
    () =>
      graph.nodes.map((node) => ({
        id: node.id,
        type: 'caseStep',
        position: layout.positions[node.id] ?? { x: 0, y: 0 },
        // Spec 23: keep node pointer-events active in view mode so clicking any node opens its step editor
        style: { pointerEvents: 'all' as const },
        draggable: isEditMode && !node.isStart,
        selectable: isEditMode,
        selected: isEditMode && selectedNodeId === node.id,
        data: {
          editorNode: node,
          isEditMode,
          isSelected: selectedNodeId === node.id,
          isOrphan: !reachable.has(node.id),
          hasOutgoing: hasOutgoingConnection(graph, node.id),
          canSwap: nonStartCount >= 2,
          onCardClick: handleCardClick,
          onRequestReattach,
          onRequestRename,
          onRequestSwap,
          onRequestAddBranch,
          onRequestDelete,
        },
      })),
    [
      graph,
      layout.positions,
      isEditMode,
      selectedNodeId,
      reachable,
      nonStartCount,
      handleCardClick,
      onRequestReattach,
      onRequestRename,
      onRequestSwap,
      onRequestAddBranch,
      onRequestDelete,
    ],
  );

  const nodeTitleById = useMemo(
    () => Object.fromEntries(graph.nodes.map((node) => [node.id, node.title])),
    [graph.nodes],
  );

  const flowEdges: CaseFlowEdgeType[] = useMemo(
    () =>
      groupedEdges.map((edge) => ({
        id: edge.key,
        source: edge.fromId,
        target: edge.toId,
        type: 'caseEdge',
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: selectedEdgeKey === edge.key ? '#b54708' : '#92745f',
        },
        data: {
          edge,
          fromTitle: nodeTitleById[edge.fromId] ?? '',
          toTitle: nodeTitleById[edge.toId] ?? '',
          isEditMode,
          isSelected: selectedEdgeKey === edge.key,
          isOrphanEdge: !reachable.has(edge.fromId),
          onToggleSelect: handleToggleEdge,
          onRequestInsert: onRequestInsertOnEdge,
          onRequestUnlink: onRequestUnlinkEdge,
        },
      })),
    [
      groupedEdges,
      selectedEdgeKey,
      nodeTitleById,
      isEditMode,
      reachable,
      handleToggleEdge,
      onRequestInsertOnEdge,
      onRequestUnlinkEdge,
    ],
  );

  // Enforce strict DAG (no loops/self-loops) and outgoing edge limits when dragging between handles (spec 21)
  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (!connection.source || !connection.target) {
        return false;
      }
      if (connection.source === connection.target) {
        return false;
      }
      const sourceNode = graph.nodes.find((n) => n.id === connection.source);
      const targetNode = graph.nodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode || targetNode.isStart || isTerminalStepKind(sourceNode.kind)) {
        return false;
      }
      if (sourceNode.isStart && isTerminalStepKind(targetNode.kind)) {
        return false;
      }
      if (!sourceNode.isBranching && hasOutgoingConnection(graph, sourceNode.id)) {
        return false;
      }
      return !wouldCreateCycle(graph, sourceNode.id, targetNode.id);
    },
    [graph],
  );

  // Connect nodes when a valid handle-to-handle drag completes
  const handleConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target && isValidConnection(connection)) {
        onConnectNodes(connection.source, connection.target);
      }
    },
    [isValidConnection, onConnectNodes],
  );

  // Swap two non-start steps when dropped on top of another non-start node; otherwise snap back to Dagre layout (spec 21)
  const handleNodeDragStop: OnNodeDrag<CaseFlowNodeType> = useCallback(
    (_event, draggedNode) => {
      if (!isEditMode || draggedNode.id === graph.startNodeId) {
        return;
      }

      const dropTarget = graph.nodes.find((candidate) => {
        if (candidate.isStart || candidate.id === draggedNode.id) {
          return false;
        }
        const pos = layout.positions[candidate.id];
        if (!pos) {
          return false;
        }
        const overlapX = Math.abs(draggedNode.position.x - pos.x) < GRAPH_NODE_WIDTH * 0.75;
        const overlapY = Math.abs(draggedNode.position.y - pos.y) < GRAPH_NODE_HEIGHT * 0.9;
        return overlapX && overlapY;
      });

      if (dropTarget) {
        onSwapNodes(draggedNode.id, dropTarget.id);
      } else {
        setLayoutVersion((previous) => previous + 1);
      }
    },
    [graph.nodes, graph.startNodeId, isEditMode, layout.positions, onSwapNodes],
  );

  return (
    <div className="cms-editor-canvas-wrap" data-testid="cms-editor-desktop-canvas">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        nodesDraggable={isEditMode}
        nodesConnectable={isEditMode}
        elementsSelectable={isEditMode}
        isValidConnection={isValidConnection}
        onNodeClick={(_event, flowNode) => handleCardClick(flowNode.data.editorNode)}
        onConnect={handleConnect}
        onNodeDragStop={handleNodeDragStop}
        onPaneClick={() => {
          onSelectNode(null);
          onSelectEdge(null);
        }}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#dfd0c3" />
        <CanvasZoomControls
          onAlign={() => {
            setLayoutVersion((previous) => previous + 1);
            onAlignNotice();
          }}
        />
      </ReactFlow>
    </div>
  );
}

// Desktop (>= 900px) interactive flowchart wrapped in ReactFlowProvider (spec 21)
export function CaseEditorFlowCanvas(props: CaseEditorFlowCanvasProps) {
  return (
    <ReactFlowProvider>
      <CaseEditorFlowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
