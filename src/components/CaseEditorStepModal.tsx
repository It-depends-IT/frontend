import { useEffect, useState } from 'react';

import {
  ADDABLE_STEP_CHOICES,
  AddableStepKey,
  AddBranchPayload,
  CaseEditorGraph,
  EditorNode,
  getStepKindLabel,
  isTerminalStepKind,
  wouldCreateCycle,
} from '../utils/caseGraph';
import { CaseStepIcon } from './CaseStepIcon';

export type StepModalContext =
  | { kind: 'edge'; fromId: string; toId: string }
  | { kind: 'branch'; fromId: string };

type CaseEditorStepModalProps = {
  context: StepModalContext;
  graph: CaseEditorGraph;
  onCancel: () => void;
  onConfirmInsert: (stepKey: Exclude<AddableStepKey, 'FINISH' | 'RETRY'>) => void;
  onConfirmBranch: (payload: AddBranchPayload) => void;
};

// Accessible "Stappen" modal for inserting mid-edge or adding/linking a branch or next step (spec 21)
export function CaseEditorStepModal({
  context,
  graph,
  onCancel,
  onConfirmInsert,
  onConfirmBranch,
}: CaseEditorStepModalProps) {
  const fromNode = graph.nodes.find((node) => node.id === context.fromId);
  const toNode =
    context.kind === 'edge' ? graph.nodes.find((node) => node.id === context.toId) : undefined;

  const isEdgeInsert = context.kind === 'edge';
  const isFromStart = Boolean(fromNode?.isStart);

  // Spec 21: exclude terminal cards when inserting mid-edge or adding directly after Situatie
  const allowedChoices = ADDABLE_STEP_CHOICES.filter((choice) => {
    if ((isEdgeInsert || isFromStart) && choice.isTerminal) {
      return false;
    }
    return true;
  });

  // Spec 21: strict DAG prevents cycles; for Beslismoment, already-linked targets remain selectable
  const existingTargets: EditorNode[] = isEdgeInsert
    ? []
    : graph.nodes.filter((node) => {
        if (node.isStart || node.id === context.fromId) {
          return false;
        }
        if (isFromStart && isTerminalStepKind(node.kind)) {
          return false;
        }
        return !wouldCreateCycle(graph, context.fromId, node.id);
      });

  const [activeTab, setActiveTab] = useState<'new' | 'existing'>('new');
  const [selectedKey, setSelectedKey] = useState<AddableStepKey>(allowedChoices[0]?.key ?? 'QUESTION');
  const [selectedExistingId, setSelectedExistingId] = useState<string>(existingTargets[0]?.id ?? '');

  // Close the modal cleanly when the user presses Escape
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  const subtitle = isEdgeInsert
    ? `Tussen "${fromNode?.title ?? ''}" en "${toNode?.title ?? ''}"`
    : `Vanaf "${fromNode?.title ?? ''}"`;

  // Dispatch either mid-edge insert or new/existing branch confirmation (answer text is authored in the future WYSIWYG editor)
  function handleConfirm() {
    if (isEdgeInsert) {
      if (selectedKey !== 'FINISH' && selectedKey !== 'RETRY') {
        onConfirmInsert(selectedKey);
      }
      return;
    }

    if (activeTab === 'existing') {
      if (!selectedExistingId) {
        return;
      }
      onConfirmBranch({
        mode: 'existing',
        targetNodeId: selectedExistingId,
      });
      return;
    }

    onConfirmBranch({
      mode: 'new',
      stepKey: selectedKey,
    });
  }

  const isConfirmDisabled = !isEdgeInsert && activeTab === 'existing' && !selectedExistingId;

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-step-modal-title"
        data-testid="cms-step-modal"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div>
          <h2 id="cms-step-modal-title" className="modal-title">
            Stappen
          </h2>
          <p className="modal-helper">{subtitle}</p>
        </div>

        {!isEdgeInsert ? (
          <div className="cms-editor-modal-tabs" role="tablist" aria-label="Stap of koppeling">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'new'}
              data-testid="cms-step-tab-new"
              className={`cms-editor-radio-pill ${activeTab === 'new' ? 'cms-editor-radio-pill--active' : ''}`.trim()}
              onClick={() => setActiveTab('new')}
            >
              Nieuwe stap
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'existing'}
              data-testid="cms-step-tab-existing"
              className={`cms-editor-radio-pill ${activeTab === 'existing' ? 'cms-editor-radio-pill--active' : ''}`.trim()}
              onClick={() => setActiveTab('existing')}
            >
              Bestaande stap koppelen
            </button>
          </div>
        ) : null}

        {isEdgeInsert || activeTab === 'new' ? (
          <div className="cms-editor-step-list" role="radiogroup" aria-label="Kies een stap">
            {allowedChoices.map((choice) => {
              const isSelected = selectedKey === choice.key;
              return (
                <button
                  key={choice.key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`cms-step-choice-${choice.key}`}
                  className={`cms-editor-step-option ${isSelected ? 'cms-editor-step-option--selected' : ''}`.trim()}
                  onClick={() => setSelectedKey(choice.key)}
                >
                  <CaseStepIcon kind={choice.key} size="md" inverted={isSelected} />
                  <span>
                    <strong>{choice.label}</strong>{' '}
                    <span className="cms-editor-step-option-desc">&mdash; {choice.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="cms-editor-field-group">
            <label htmlFor="cms-step-existing-target" className="cms-editor-field-label">
              Kies bestaande stap
            </label>
            <select
              id="cms-step-existing-target"
              data-testid="cms-step-existing-select"
              className="cms-editor-select"
              value={selectedExistingId}
              onChange={(event) => setSelectedExistingId(event.target.value)}
              disabled={existingTargets.length === 0}
            >
              {existingTargets.length === 0 ? (
                <option value="">Geen geschikte stap beschikbaar</option>
              ) : (
                existingTargets.map((node) => (
                  <option key={node.id} value={node.id}>
                    {node.title} ({getStepKindLabel(node.kind)})
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div className="cms-editor-modal-footer-stack">
          <button
            type="button"
            data-testid="cms-step-confirm-button"
            disabled={isConfirmDisabled}
            className="cms-editor-btn cms-editor-btn--primary"
            onClick={handleConfirm}
          >
            {!isEdgeInsert && activeTab === 'existing' ? 'Koppeling toevoegen' : 'Voeg stap toe'}
          </button>
          <button
            type="button"
            data-testid="cms-step-cancel-button"
            className="cms-editor-btn cms-editor-btn--outline"
            onClick={onCancel}
          >
            Annuleren
          </button>
        </div>
      </div>
    </div>
  );
}
