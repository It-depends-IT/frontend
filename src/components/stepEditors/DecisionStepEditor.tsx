import { useState } from 'react';

import { isRichTextEmpty } from '../../utils/richText';
import {
  CLINICAL_RATING_META,
  createBlankOptionDraft,
  DecisionStepDraft,
  EditableOptionDraft,
} from '../../utils/stepEditorState';
import { useIsDesktop } from '../../utils/useMediaQuery';
import { DecisionChoiceDetail, DeleteLinkedChoiceDialog } from './DecisionChoiceDetail';

type DecisionStepEditorProps = {
  draft: DecisionStepDraft;
  readOnly: boolean;
  onChange: (nextDraft: DecisionStepDraft) => void;
};

type DecisionChoiceRowProps = {
  option: EditableOptionDraft;
  index: number;
  isSelected: boolean;
  mode: 'desktop' | 'mobile';
  onSelect: () => void;
};

// Shared selectable choice row used in both the desktop master list and mobile accordion (spec 23)
function DecisionChoiceRow({
  option,
  index,
  isSelected,
  mode,
  onSelect,
}: DecisionChoiceRowProps) {
  const letter = String.fromCharCode(65 + index);
  const meta = CLINICAL_RATING_META[option.rating];
  const isLinked = Boolean(option.linkedTargetTitle);
  const hasFeedback = !isRichTextEmpty(option.explanationHtml);

  return (
    <button
      type="button"
      aria-pressed={mode === 'desktop' ? isSelected : undefined}
      aria-expanded={mode === 'mobile' ? isSelected : undefined}
      data-testid={`cms-decision-choice-row-${index}`}
      className={`cms-step-choice-row ${meta.className} ${isSelected ? 'cms-step-choice-row--selected' : ''}`.trim()}
      onClick={onSelect}
    >
      <span className="cms-step-option-letter" aria-hidden="true">
        {letter}
      </span>
      <span className="cms-step-choice-row-body">
        <span className="cms-step-choice-text">
          {option.text.trim() || `Keuze ${letter} (nog leeg)`}
        </span>
        <span className="cms-step-choice-chips">
          <span className={`cms-step-rating-pill ${meta.pillClassName}`}>
            <span aria-hidden="true">{meta.icon}</span>
            <span>{meta.label}</span>
          </span>
          <span
            className={`cms-step-link-chip ${!isLinked ? 'cms-step-link-chip--unlinked' : ''}`.trim()}
          >
            {isLinked ? `→ ${option.linkedTargetTitle}` : 'Nog niet gekoppeld'}
          </span>
          {mode === 'desktop' ? (
            <span
              className={`cms-step-feedback-chip ${hasFeedback ? 'cms-step-feedback-chip--filled' : ''}`.trim()}
            >
              {hasFeedback ? '✓ Feedback' : 'Geen feedback'}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

// Beslismoment editor with desktop master-detail split, 4 action-focused clinical ratings, and mobile accordion (spec 23)
export function DecisionStepEditor({ draft, readOnly, onChange }: DecisionStepEditorProps) {
  const isDesktop = useIsDesktop();
  const [selectedId, setSelectedId] = useState<string>(draft.options[0]?.id ?? '');
  const [pendingDeleteOption, setPendingDeleteOption] = useState<{
    option: EditableOptionDraft;
    letter: string;
  } | null>(null);

  // Keep selectedId pointing to a valid option when options are added or removed
  const activeOption =
    draft.options.find((opt) => opt.id === selectedId) ?? draft.options[0] ?? null;
  const activeIndex = activeOption
    ? draft.options.findIndex((opt) => opt.id === activeOption.id)
    : -1;

  const optimalCount = draft.options.filter((opt) => opt.rating === 'OPTIMAL').length;

  // Update a single Beslismoment choice immutably
  function updateOption(
    optionId: string,
    updater: (opt: EditableOptionDraft) => EditableOptionDraft,
  ) {
    onChange({
      ...draft,
      options: draft.options.map((opt) => (opt.id === optionId ? updater(opt) : opt)),
    });
  }

  // Add a new choice using spec 23 smart defaults (1st OPTIMAL, additional AWKWARD) and select it
  function handleAddChoice() {
    const created = createBlankOptionDraft('DECISION', draft.options.length);
    onChange({
      ...draft,
      options: [...draft.options, created],
    });
    setSelectedId(created.id);
  }

  // Delete a choice immediately if unlinked, or prompt confirmation if linked in the flowchart
  function handleRequestDeleteChoice(option: EditableOptionDraft, letter: string) {
    if (draft.options.length <= 2) {
      return;
    }
    if (option.linkedTargetTitle || option.nextNodeId || option.endsCase) {
      setPendingDeleteOption({ option, letter });
      return;
    }
    deleteChoiceNow(option.id);
  }

  // Remove a choice from the draft and shift selection cleanly to the first remaining choice
  function deleteChoiceNow(optionId: string) {
    const remaining = draft.options.filter((opt) => opt.id !== optionId);
    onChange({
      ...draft,
      options: remaining,
    });
    if (selectedId === optionId) {
      setSelectedId(remaining[0]?.id ?? '');
    }
    setPendingDeleteOption(null);
  }

  const choiceListHeader = (
    <div className="cms-step-section-head">
      <h2 className="cms-step-section-title">Keuzes</h2>
      {!readOnly ? (
        <button
          type="button"
          data-testid="cms-decision-add-choice"
          className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
          onClick={handleAddChoice}
        >
          + Keuze toevoegen
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="cms-step-options-list" data-testid="cms-step-editor-decision">
      <section className="cms-step-card">
        <div className="cms-step-field">
          <label htmlFor="cms-decision-step-title" className="cms-step-label">
            Staptitel (voor de flowchart)
          </label>
          <input
            id="cms-decision-step-title"
            data-testid="cms-step-title-input"
            type="text"
            value={draft.stepTitle}
            disabled={readOnly}
            placeholder={draft.defaultTitle}
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, stepTitle: event.target.value })}
          />
        </div>

        <div className="cms-step-grid-two">
          <div className="cms-step-field">
            <label htmlFor="cms-decision-question-text" className="cms-step-label">
              Vraagtekst (optioneel)
            </label>
            <input
              id="cms-decision-question-text"
              data-testid="cms-decision-question-text-input"
              type="text"
              value={draft.questionText}
              disabled={readOnly}
              placeholder="Bijv. Wat is je eerste handeling bij mevrouw C.?"
              className="cms-step-input cms-step-input--strong"
              onChange={(event) => onChange({ ...draft, questionText: event.target.value })}
            />
          </div>

          <div className="cms-step-field">
            <label htmlFor="cms-decision-instruction" className="cms-step-label">
              Toelichting / instructie
            </label>
            <input
              id="cms-decision-instruction"
              data-testid="cms-decision-instruction-input"
              type="text"
              value={draft.instruction}
              disabled={readOnly}
              placeholder="Bijv. Kies de optimale eerste handeling in deze situatie."
              className="cms-step-input"
              onChange={(event) => onChange({ ...draft, instruction: event.target.value })}
            />
          </div>
        </div>
      </section>

      {optimalCount === 0 ? (
        <div
          role="status"
          data-testid="cms-decision-no-optimal-banner"
          className="cms-editor-banner cms-editor-banner--warning"
        >
          Let op voor publicatie: er is nog geen keuze gemarkeerd als Optimale handeling. Je kunt
          dit concept wel al opslaan.
        </div>
      ) : null}

      {isDesktop ? (
        <div className="cms-step-beslis-grid" data-testid="cms-decision-master-detail">
          <div className="cms-step-choice-list">
            {choiceListHeader}
            {draft.options.map((option, index) => (
              <DecisionChoiceRow
                key={option.id}
                option={option}
                index={index}
                isSelected={activeOption?.id === option.id}
                mode="desktop"
                onSelect={() => setSelectedId(option.id)}
              />
            ))}
          </div>

          {activeOption && activeIndex >= 0 ? (
            <DecisionChoiceDetail
              option={activeOption}
              index={activeIndex}
              canDelete={draft.options.length > 2}
              readOnly={readOnly}
              onUpdate={(updater) => updateOption(activeOption.id, updater)}
              onRequestDelete={handleRequestDeleteChoice}
            />
          ) : null}
        </div>
      ) : (
        <div className="cms-step-choice-list" data-testid="cms-decision-mobile-list">
          {choiceListHeader}
          {draft.options.map((option, index) => {
            const isExpanded = activeOption?.id === option.id;
            return (
              <div key={option.id} className="cms-step-mobile-choice-wrap">
                <DecisionChoiceRow
                  option={option}
                  index={index}
                  isSelected={isExpanded}
                  mode="mobile"
                  onSelect={() => setSelectedId(option.id)}
                />
                {isExpanded ? (
                  <DecisionChoiceDetail
                    option={option}
                    index={index}
                    canDelete={draft.options.length > 2}
                    readOnly={readOnly}
                    onUpdate={(updater) => updateOption(option.id, updater)}
                    onRequestDelete={handleRequestDeleteChoice}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {pendingDeleteOption ? (
        <DeleteLinkedChoiceDialog
          choiceLetter={pendingDeleteOption.letter}
          linkedTargetTitle={pendingDeleteOption.option.linkedTargetTitle ?? 'een vervolgstap'}
          onCancel={() => setPendingDeleteOption(null)}
          onConfirm={() => deleteChoiceNow(pendingDeleteOption.option.id)}
        />
      ) : null}
    </div>
  );
}
