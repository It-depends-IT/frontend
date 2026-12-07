import { FormEvent, useEffect, useRef, useState } from 'react';

import {
  EditorNode,
  getStepKindLabel,
  GroupedEdge,
  isTerminalStepKind,
} from '../utils/caseGraph';

// Shared Escape key listener hook for accessible modal dialogs
function useEscapeToClose(onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onClose]);
}

type RenameStepDialogProps = {
  node: EditorNode;
  onCancel: () => void;
  onConfirm: (nextTitle: string) => void;
};

// Accessible rename modal for non-fixed question steps (spec 21)
export function RenameStepDialog({ node, onCancel, onConfirm }: RenameStepDialogProps) {
  const [title, setTitle] = useState(node.title);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEscapeToClose(onCancel);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  // Validate non-empty step title before confirming rename
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length === 0) {
      setError('Vul een naam in voor deze stap.');
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-rename-dialog-title"
        data-testid="cms-rename-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-rename-dialog-title" className="modal-title">
          Stap hernoemen
        </h2>
        <form onSubmit={handleSubmit} noValidate className="cms-editor-field-group">
          <label htmlFor="cms-rename-input" className="cms-editor-field-label">
            Naam van de stap
          </label>
          <input
            ref={inputRef}
            id="cms-rename-input"
            data-testid="cms-rename-input"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="cms-editor-input"
          />
          {error ? (
            <div role="alert" className="alert-error">
              {error}
            </div>
          ) : null}
          <div className="cms-editor-modal-footer-row">
            <button
              type="button"
              data-testid="cms-rename-cancel-button"
              onClick={onCancel}
              className="cms-editor-btn cms-editor-btn--outline"
            >
              Annuleren
            </button>
            <button
              type="submit"
              data-testid="cms-rename-confirm-button"
              className="cms-editor-btn cms-editor-btn--primary"
            >
              Opslaan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

type SwapStepDialogProps = {
  sourceNode: EditorNode;
  candidates: EditorNode[];
  onCancel: () => void;
  onConfirm: (targetId: string) => void;
};

// Accessible keyboard/mobile alternative to drag-to-swap any two non-start steps (spec 21)
export function SwapStepDialog({
  sourceNode,
  candidates,
  onCancel,
  onConfirm,
}: SwapStepDialogProps) {
  const [targetId, setTargetId] = useState(candidates[0]?.id ?? '');
  useEscapeToClose(onCancel);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-swap-dialog-title"
        data-testid="cms-swap-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-swap-dialog-title" className="modal-title">
          Wissel van plaats
        </h2>
        <p className="modules-dialog-body">
          Kies met welke stap je &ldquo;{sourceNode.title}&rdquo; wilt wisselen. Geschreven
          antwoorden blijven bewaard.
        </p>
        <div className="cms-editor-field-group">
          <label htmlFor="cms-swap-select" className="cms-editor-field-label">
            Doelstap
          </label>
          <select
            id="cms-swap-select"
            data-testid="cms-swap-select"
            className="cms-editor-select"
            value={targetId}
            disabled={candidates.length === 0}
            onChange={(event) => setTargetId(event.target.value)}
          >
            {candidates.length === 0 ? (
              <option value="">Geen andere stap beschikbaar</option>
            ) : (
              candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.title} ({getStepKindLabel(candidate.kind)})
                </option>
              ))
            )}
          </select>
        </div>
        <div className="cms-editor-modal-footer-row">
          <button
            type="button"
            data-testid="cms-swap-cancel-button"
            onClick={onCancel}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-swap-confirm-button"
            disabled={!targetId}
            onClick={() => targetId && onConfirm(targetId)}
            className="cms-editor-btn cms-editor-btn--primary"
          >
            Wisselen
          </button>
        </div>
      </div>
    </div>
  );
}

type ReattachStepDialogProps = {
  orphanNode: EditorNode;
  candidates: EditorNode[];
  onCancel: () => void;
  onConfirm: (parentId: string) => void;
};

// Accessible dialog for reattaching a disconnected (Losgekoppeld) step to a reachable parent (spec 21)
export function ReattachStepDialog({
  orphanNode,
  candidates,
  onCancel,
  onConfirm,
}: ReattachStepDialogProps) {
  const [parentId, setParentId] = useState(candidates[0]?.id ?? '');
  useEscapeToClose(onCancel);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-reattach-dialog-title"
        data-testid="cms-reattach-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-reattach-dialog-title" className="modal-title">
          Losgekoppelde stap koppelen
        </h2>
        <p className="modules-dialog-body">
          Kies vanaf welke bereikbare stap &ldquo;{orphanNode.title}&rdquo; moet starten.
        </p>
        <div className="cms-editor-field-group">
          <label htmlFor="cms-reattach-select" className="cms-editor-field-label">
            Koppel vanaf stap
          </label>
          <select
            id="cms-reattach-select"
            data-testid="cms-reattach-select"
            className="cms-editor-select"
            value={parentId}
            disabled={candidates.length === 0}
            onChange={(event) => setParentId(event.target.value)}
          >
            {candidates.length === 0 ? (
              <option value="">Geen geschikte stap beschikbaar</option>
            ) : (
              candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.title} ({getStepKindLabel(candidate.kind)})
                </option>
              ))
            )}
          </select>
        </div>
        <div className="cms-editor-modal-footer-row">
          <button
            type="button"
            data-testid="cms-reattach-cancel-button"
            onClick={onCancel}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-reattach-confirm-button"
            disabled={!parentId}
            onClick={() => parentId && onConfirm(parentId)}
            className="cms-editor-btn cms-editor-btn--primary"
          >
            Koppelen
          </button>
        </div>
      </div>
    </div>
  );
}

type UnlinkEdgeDialogProps = {
  edge: GroupedEdge;
  fromNode: EditorNode;
  toNode: EditorNode;
  onCancel: () => void;
  onConfirm: (optionIdOrAll: string | 'ALL') => void;
};

// Accessible confirmation dialog for removing an arrow without deleting steps or written Beslismoment answers (spec 21)
export function UnlinkEdgeDialog({
  edge,
  fromNode,
  toNode,
  onCancel,
  onConfirm,
}: UnlinkEdgeDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const linkedOptions = fromNode.isBranching
    ? fromNode.options.filter((opt) => edge.optionIds.includes(opt.id))
    : [];
  const [selectedChoice, setSelectedChoice] = useState<string>(
    linkedOptions.length > 1 ? linkedOptions[0].id : 'ALL',
  );

  useEscapeToClose(onCancel);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-unlink-dialog-title"
        data-testid="cms-unlink-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-unlink-dialog-title" className="modal-title">
          Verbinding tussen &ldquo;{fromNode.title}&rdquo; en &ldquo;{toNode.title}&rdquo;
          verwijderen?
        </h2>
        <p className="modules-dialog-body">
          {fromNode.isBranching
            ? `Alleen de verbinding wordt losgemaakt. Beide stappen en de geschreven antwoordtekst binnen "${fromNode.title}" blijven bewaard.`
            : 'Alleen de verbinding wordt verwijderd. Beide stappen blijven bewaard op het scherm.'}
        </p>

        {linkedOptions.length > 1 ? (
          <div className="cms-editor-field-group">
            <label htmlFor="cms-unlink-option-select" className="cms-editor-field-label">
              Welke antwoordkoppeling wil je verwijderen?
            </label>
            <select
              id="cms-unlink-option-select"
              data-testid="cms-unlink-option-select"
              className="cms-editor-select"
              value={selectedChoice}
              onChange={(event) => setSelectedChoice(event.target.value)}
            >
              {linkedOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  Alleen: &ldquo;{option.text}&rdquo;
                </option>
              ))}
              <option value="ALL">Alle {linkedOptions.length} antwoorden losmaken</option>
            </select>
          </div>
        ) : null}

        <div className="cms-editor-modal-footer-row">
          <button
            ref={cancelRef}
            type="button"
            data-testid="cms-unlink-cancel-button"
            onClick={onCancel}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-unlink-confirm-button"
            onClick={() => onConfirm(selectedChoice)}
            className="cms-editor-btn cms-editor-btn--danger-solid"
          >
            Verbinding verwijderen
          </button>
        </div>
      </div>
    </div>
  );
}

type DeleteStepDialogProps = {
  node: EditorNode;
  hasSingleOutgoing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

// Accessible confirmation dialog explaining the exact graph consequence before deleting a step (spec 21)
export function DeleteStepDialog({
  node,
  hasSingleOutgoing,
  onCancel,
  onConfirm,
}: DeleteStepDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEscapeToClose(onCancel);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const linkedBranchCount = node.options.filter((opt) => opt.nextNodeId !== null).length;

  let description = `"${node.title}" wordt verwijderd uit het casusverloop. Geschreven antwoorden op voorgaande stappen blijven bewaard.`;
  if (node.isBranching) {
    description = `"${node.title}" heeft ${linkedBranchCount} gekoppelde ${linkedBranchCount === 1 ? 'vertakking' : 'vertakkingen'}. De vervolgstappen blijven bewaard als losgekoppelde stappen zodat je ze opnieuw kunt koppelen.`;
  } else if (!isTerminalStepKind(node.kind) && hasSingleOutgoing) {
    description = `"${node.title}" wordt verwijderd. De vorige stap wordt automatisch doorverbonden met de volgende stap.`;
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-delete-step-title"
        data-testid="cms-delete-step-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-delete-step-title" className="modal-title">
          Stap verwijderen?
        </h2>
        <p className="modules-dialog-body">{description}</p>
        <div className="cms-editor-modal-footer-row">
          <button
            ref={cancelRef}
            type="button"
            data-testid="cms-delete-step-cancel-button"
            onClick={onCancel}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-delete-step-confirm-button"
            onClick={onConfirm}
            className="cms-editor-btn cms-editor-btn--danger-solid"
          >
            Verwijderen
          </button>
        </div>
      </div>
    </div>
  );
}

type ClonePublishedCaseDialogProps = {
  caseTitle: string;
  nextVersion: number;
  isCloning: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

// Accessible confirmation dialog before cloning a Gepubliceerd case into a new Concept copy (spec 21)
export function ClonePublishedCaseDialog({
  caseTitle,
  nextVersion,
  isCloning,
  errorMessage,
  onCancel,
  onConfirm,
}: ClonePublishedCaseDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useEscapeToClose(onCancel, !isCloning);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div className="modal-backdrop" onClick={() => !isCloning && onCancel()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-clone-dialog-title"
        data-testid="cms-clone-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-clone-dialog-title" className="modal-title">
          Nieuwe conceptversie aanmaken?
        </h2>
        <p className="modules-dialog-body">
          Deze casus is momenteel <strong>Gepubliceerd</strong>. Om lopende oefensessies van
          verpleegkundigen niet te verstoren, maken we een conceptkopie aan met dezelfde titel:
        </p>
        <div className="cms-editor-copy-preview">
          <strong>{caseTitle}</strong>
          <span className="cms-editor-badge cms-editor-badge--draft">
            Concept &middot; v{nextVersion}
          </span>
        </div>
        <p className="modal-helper">
          De gepubliceerde versie blijft ongewijzigd online tot je deze handmatig archiveert in het
          overzicht.
        </p>
        {errorMessage ? (
          <div data-testid="cms-clone-error" role="alert" className="alert-error">
            {errorMessage}
          </div>
        ) : null}
        <div className="cms-editor-modal-footer-row">
          <button
            ref={cancelRef}
            type="button"
            data-testid="cms-clone-cancel-button"
            disabled={isCloning}
            onClick={onCancel}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Annuleren
          </button>
          <button
            type="button"
            data-testid="cms-clone-confirm-button"
            disabled={isCloning}
            onClick={onConfirm}
            className="cms-editor-btn cms-editor-btn--primary"
          >
            {isCloning ? 'Aanmaken...' : `Conceptversie (v${nextVersion}) aanmaken`}
          </button>
        </div>
      </div>
    </div>
  );
}

type UnsavedGraphDialogProps = {
  isSaving: boolean;
  onStay: () => void;
  onDiscard: () => void;
  onSave: () => void;
};

// Accessible 3-action confirmation dialog when leaving structure edit mode with unsaved edits (spec 21)
export function UnsavedGraphDialog({
  isSaving,
  onStay,
  onDiscard,
  onSave,
}: UnsavedGraphDialogProps) {
  const stayRef = useRef<HTMLButtonElement | null>(null);
  useEscapeToClose(onStay, !isSaving);
  useEffect(() => {
    stayRef.current?.focus();
  }, []);

  return (
    <div className="modal-backdrop" onClick={() => !isSaving && onStay()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cms-unsaved-graph-title"
        data-testid="cms-unsaved-graph-dialog"
        className="modal-card cms-editor-modal-card"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="cms-unsaved-graph-title" className="modal-title">
          Niet-opgeslagen wijzigingen
        </h2>
        <p className="modules-dialog-body">
          Je hebt wijzigingen in de structuur van deze casus die nog niet zijn opgeslagen. Wat wil
          je doen?
        </p>
        <div className="cms-editor-modal-footer-row">
          <button
            ref={stayRef}
            type="button"
            data-testid="cms-unsaved-stay-button"
            disabled={isSaving}
            onClick={onStay}
            className="cms-editor-btn cms-editor-btn--outline"
          >
            Blijf bewerken
          </button>
          <button
            type="button"
            data-testid="cms-unsaved-discard-button"
            disabled={isSaving}
            onClick={onDiscard}
            className="cms-editor-btn cms-editor-btn--danger"
          >
            Verwerpen
          </button>
          <button
            type="button"
            data-testid="cms-unsaved-save-button"
            disabled={isSaving}
            onClick={onSave}
            className="cms-editor-btn cms-editor-btn--primary"
          >
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </button>
        </div>
      </div>
    </div>
  );
}
