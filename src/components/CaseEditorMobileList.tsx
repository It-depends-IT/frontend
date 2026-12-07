import { useMemo } from 'react';

import {
  CaseEditorGraph,
  computeDagreLayout,
  deriveGroupedEdges,
  EditorNode,
  getReachableNodeIds,
  getStepKindLabel,
  GroupedEdge,
  hasOutgoingConnection,
  isFixedTitleNode,
  isTerminalStepKind,
  truncateOptionLabel,
} from '../utils/caseGraph';
import { CaseStepIcon } from './CaseStepIcon';

type CaseEditorMobileListProps = {
  graph: CaseEditorGraph;
  isEditMode: boolean;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onViewNodeClick: (node: EditorNode) => void;
  onRequestReattach: (node: EditorNode) => void;
  onRequestRename: (node: EditorNode) => void;
  onRequestSwap: (node: EditorNode) => void;
  onRequestAddBranch: (node: EditorNode) => void;
  onRequestDelete: (node: EditorNode) => void;
  onRequestInsertOnEdge: (edge: GroupedEdge) => void;
  onRequestUnlinkEdge: (edge: GroupedEdge) => void;
};

// Mobile (< 900px) vertical outline view of the exact same case graph with >=40px in-card actions (spec 21)
export function CaseEditorMobileList({
  graph,
  isEditMode,
  selectedNodeId,
  onSelectNode,
  onViewNodeClick,
  onRequestReattach,
  onRequestRename,
  onRequestSwap,
  onRequestAddBranch,
  onRequestDelete,
  onRequestInsertOnEdge,
  onRequestUnlinkEdge,
}: CaseEditorMobileListProps) {
  const layout = useMemo(() => computeDagreLayout(graph), [graph]);
  const reachable = useMemo(() => getReachableNodeIds(graph), [graph]);
  const groupedEdges = useMemo(() => deriveGroupedEdges(graph), [graph]);

  const nodesById = useMemo(
    () => Object.fromEntries(graph.nodes.map((node) => [node.id, node])),
    [graph.nodes],
  );
  const nonStartCount = useMemo(
    () => graph.nodes.filter((node) => !node.isStart).length,
    [graph.nodes],
  );

  return (
    <ul
      className="cms-editor-mobile-list"
      data-testid="cms-editor-mobile-list"
      aria-label="Stappen in deze casus"
    >
      {layout.orderedIds.map((nodeId) => {
        const node = nodesById[nodeId];
        if (!node) {
          return null;
        }
        const isOrphan = !reachable.has(node.id);
        const isSelected = isEditMode && selectedNodeId === node.id;
        const isTerminal = isTerminalStepKind(node.kind);
        const canAddNext =
          !isTerminal && !node.isBranching && !hasOutgoingConnection(graph, node.id);
        const outgoingEdges = groupedEdges.filter((edge) => edge.fromId === node.id);

        const metaPrefix = isOrphan
          ? 'Losgekoppeld · '
          : node.isStart
            ? 'Startstap · '
            : '';

        return (
          <li
            key={node.id}
            data-testid={`cms-mobile-card-${node.id}`}
            className={[
              'cms-editor-mobile-card',
              isSelected ? 'cms-editor-mobile-card--selected' : '',
              isOrphan ? 'cms-editor-mobile-card--orphan' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <button
              type="button"
              data-testid={`cms-mobile-select-${node.id}`}
              className="cms-editor-mobile-card-btn"
              onClick={() => {
                if (!isEditMode) {
                  onViewNodeClick(node);
                } else {
                  onSelectNode(node.id);
                }
              }}
            >
              <CaseStepIcon kind={node.kind} size="md" />
              <span className="cms-editor-node-text">
                <span className="cms-editor-node-title">{node.title}</span>
                <span className={`cms-editor-node-sub ${isOrphan ? 'cms-editor-node-sub--warn' : ''}`.trim()}>
                  {metaPrefix}
                  {getStepKindLabel(node.kind)}
                </span>
              </span>
            </button>

            {outgoingEdges.length > 0 ? (
              <div className="cms-editor-mobile-links">
                {outgoingEdges.map((edge) => {
                  const target = nodesById[edge.toId];
                  if (!target) {
                    return null;
                  }
                  const labelText =
                    edge.labels.length > 1
                      ? `${edge.labels.length} antwoorden`
                      : edge.labels.length === 1
                        ? truncateOptionLabel(edge.labels[0], 22)
                        : '';
                  return (
                    <div key={edge.key} className="cms-editor-mobile-link-row">
                      <span>
                        {labelText ? `${labelText}: ` : ''}
                        <strong>&rarr; {target.title}</strong>
                      </span>
                      {isEditMode ? (
                        <div className="cms-editor-banner-actions">
                          <button
                            type="button"
                            data-testid={`cms-mobile-insert-${edge.key}`}
                            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                            onClick={() => onRequestInsertOnEdge(edge)}
                          >
                            + Tussenvoegen
                          </button>
                          <button
                            type="button"
                            data-testid={`cms-mobile-unlink-${edge.key}`}
                            className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                            onClick={() => onRequestUnlinkEdge(edge)}
                          >
                            Verbinding verwijderen
                          </button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {isSelected ? (
              <div className="cms-editor-mobile-actions" data-testid={`cms-mobile-actions-${node.id}`}>
                {isOrphan ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-reattach-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary"
                    onClick={() => onRequestReattach(node)}
                  >
                    Koppel opnieuw
                  </button>
                ) : null}

                {!isFixedTitleNode(node) ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-rename-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                    onClick={() => onRequestRename(node)}
                  >
                    Hernoemen
                  </button>
                ) : null}

                {!node.isStart && nonStartCount >= 2 ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-swap-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                    onClick={() => onRequestSwap(node)}
                  >
                    Wissel van plaats
                  </button>
                ) : null}

                {node.isBranching ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-branch-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                    onClick={() => onRequestAddBranch(node)}
                  >
                    + Tak toevoegen
                  </button>
                ) : null}

                {canAddNext ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-next-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
                    onClick={() => onRequestAddBranch(node)}
                  >
                    + Vervolgstap
                  </button>
                ) : null}

                {!node.isStart ? (
                  <button
                    type="button"
                    data-testid={`cms-mobile-delete-${node.id}`}
                    className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                    onClick={() => onRequestDelete(node)}
                  >
                    Verwijderen
                  </button>
                ) : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
