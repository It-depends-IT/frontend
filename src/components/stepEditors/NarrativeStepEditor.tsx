import {
  IntroStepDraft,
  SituationStepDraft,
  TerminalStepDraft,
} from '../../utils/stepEditorState';
import { RichTextEditor } from '../RichTextEditor';
import { StepImageUploadField } from '../StepImageUploadField';

type NarrativeStepEditorProps = {
  token: string;
  caseTitle: string;
  draft: IntroStepDraft | SituationStepDraft | TerminalStepDraft;
  readOnly: boolean;
  onChange: (nextDraft: IntroStepDraft | SituationStepDraft | TerminalStepDraft) => void;
};

// Single-column editors for Introductie, Situatie, Casus Afgerond, and Casus Beëindigd (spec 23)
export function NarrativeStepEditor({
  token,
  caseTitle,
  draft,
  readOnly,
  onChange,
}: NarrativeStepEditorProps) {
  if (draft.kind === 'INTRO') {
    return (
      <section className="cms-step-card" data-testid="cms-step-editor-intro">
        <div className="cms-step-field">
          <label htmlFor="cms-intro-case-title" className="cms-step-label">
            Casustitel (alleen-lezen)
          </label>
          <input
            id="cms-intro-case-title"
            type="text"
            value={caseTitle}
            readOnly
            className="cms-step-input"
          />
          <p className="cms-step-hint">
            Pas de casustitel aan via &ldquo;Gegevens bewerken&rdquo; op het overzichtsscherm.
          </p>
        </div>

        <div className="cms-step-field">
          <label htmlFor="cms-intro-subtitle" className="cms-step-label">
            Korte subtitel (optioneel)
          </label>
          <input
            id="cms-intro-subtitle"
            data-testid="cms-intro-subtitle-input"
            type="text"
            value={draft.subtitle}
            disabled={readOnly}
            placeholder="Bijv. Oefen het herkennen van acuut bloedverlies op de kraamafdeling."
            className="cms-step-input"
            onChange={(event) => onChange({ ...draft, subtitle: event.target.value })}
          />
        </div>

        <RichTextEditor
          label="Introductietekst"
          hint="Beschrijf kort wat de verpleegkundige in deze casus gaat oefenen."
          value={draft.bodyHtml}
          readOnly={readOnly}
          testId="cms-intro-body-editor"
          onChange={(nextHtml) => onChange({ ...draft, bodyHtml: nextHtml })}
        />
      </section>
    );
  }

  if (draft.kind === 'SITUATION') {
    return (
      <section className="cms-step-card" data-testid="cms-step-editor-situation">
        <div className="cms-step-field">
          <label htmlFor="cms-situation-heading" className="cms-step-label">
            Kop boven de situatie (optioneel)
          </label>
          <input
            id="cms-situation-heading"
            data-testid="cms-situation-heading-input"
            type="text"
            value={draft.heading}
            disabled={readOnly}
            placeholder="Bijv. Maak kennis met mevrouw C."
            className="cms-step-input cms-step-input--strong"
            onChange={(event) => onChange({ ...draft, heading: event.target.value })}
          />
        </div>

        <RichTextEditor
          label="Achtergrond & actuele situatie"
          hint="Deze tekst ziet de verpleegkundige vóór de eerste vraag en via 'Casus teruglezen'."
          value={draft.bodyHtml}
          readOnly={readOnly}
          testId="cms-situation-body-editor"
          onChange={(nextHtml) => onChange({ ...draft, bodyHtml: nextHtml })}
        />

        <div className="cms-step-field">
          <span className="cms-step-label">Afbeelding bij situatie (optioneel)</span>
          <StepImageUploadField
            token={token}
            label="Afbeelding bij situatie"
            imageUuid={draft.imageUuid}
            imageUrl={draft.imageUrl}
            imageFilename={draft.imageFilename}
            altText={draft.heading.trim() || 'Situatie-afbeelding'}
            readOnly={readOnly}
            testId="cms-situation-image-upload"
            onUploaded={(asset) =>
              onChange({
                ...draft,
                imageUuid: asset.uuid,
                imageUrl: asset.path ?? null,
                imageFilename: asset.filename ?? null,
              })
            }
            onRemove={() =>
              onChange({
                ...draft,
                imageUuid: null,
                imageUrl: null,
                imageFilename: null,
              })
            }
          />
        </div>
      </section>
    );
  }

  const isFinish = draft.kind === 'FINISH';
  return (
    <section
      className={`cms-step-card ${isFinish ? 'cms-step-card--finish' : 'cms-step-card--retry'}`}
      data-testid={isFinish ? 'cms-step-editor-finish' : 'cms-step-editor-retry'}
    >
      <div className="cms-step-field">
        <label htmlFor="cms-terminal-heading" className="cms-step-label">
          Koptekst
        </label>
        <input
          id="cms-terminal-heading"
          data-testid="cms-terminal-heading-input"
          type="text"
          value={draft.heading}
          disabled={readOnly}
          className="cms-step-input cms-step-input--strong"
          onChange={(event) => onChange({ ...draft, heading: event.target.value })}
        />
      </div>

      <div className="cms-step-field">
        <label htmlFor="cms-terminal-subtitle" className="cms-step-label">
          Korte subtitel (optioneel)
        </label>
        <input
          id="cms-terminal-subtitle"
          data-testid="cms-terminal-subtitle-input"
          type="text"
          value={draft.subtitle}
          disabled={readOnly}
          className="cms-step-input"
          onChange={(event) => onChange({ ...draft, subtitle: event.target.value })}
        />
      </div>

      <RichTextEditor
        label={isFinish ? 'Afrondingstekst & reflectievragen' : 'Toelichting waarom deze route stopt'}
        hint={
          isFinish
            ? 'Bijvoorbeeld reflectievragen ("Wat neem je mee?") voor het gesprek met de begeleider.'
            : 'Gebruik rustige, neutrale tekst zonder schuldgevoel.'
        }
        value={draft.bodyHtml}
        readOnly={readOnly}
        testId="cms-terminal-body-editor"
        onChange={(nextHtml) => onChange({ ...draft, bodyHtml: nextHtml })}
      />
    </section>
  );
}
