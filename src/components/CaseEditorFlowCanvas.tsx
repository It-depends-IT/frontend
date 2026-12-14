import { useCallback, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Connection,
  Edge,
  MarkerType,
  OnNodeDrag,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {
  canConnectNodes,
  CaseEditorGraph,
  computeDagreLayout,
  deriveGroupedEdges,
  EditorNode,
  getReachableNodeIds,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
  GroupedEdge,
  hasOutgoingConnection,
} from '../utils/caseGraph';
import {
  CaseFlowEdge,
  CaseFlowEdgeType,
  CaseFlowNode,
  CaseFlowNodeType,
} from './CaseFlowElements';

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
    (connection: Edge | Connection) =>
      Boolean(
        connection.source &&
          connection.target &&
          canConnectNodes(graph, connection.source, connection.target),
      ),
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
