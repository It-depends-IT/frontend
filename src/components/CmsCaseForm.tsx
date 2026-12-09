import { FormEvent, useId } from 'react';

import { FormField } from './FormField';
import { CaseFormErrors, CaseFormValues, MAX_FIELD_LENGTH } from '../utils/validation';

type CmsCaseFormProps = {
  mode: 'create' | 'edit';
  isPublishedCopy: boolean;
  values: CaseFormValues;
  errors: CaseFormErrors;
  isSubmitting: boolean;
  submitError: string | null;
  onChange: <K extends keyof CaseFormValues>(field: K, value: CaseFormValues[K]) => void;
  onCancel: (triggerButton: HTMLButtonElement) => void;
  onSubmit: (event: FormEvent) => void;
};

// Presentational form card shared by case create and edit screens, including published copy-as-concept notice (spec 22)
export function CmsCaseForm({
  mode,
  isPublishedCopy,
  values,
  errors,
  isSubmitting,
  submitError,
  onChange,
  onCancel,
  onSubmit,
}: CmsCaseFormProps) {
  const typeSelectId = useId();
  const descriptionId = useId();
  const backgroundId = useId();

  const submitLabel = isSubmitting
    ? 'Opslaan...'
    : mode === 'edit'
      ? isPublishedCopy
        ? 'Opslaan als concept'
        : 'Wijzigingen opslaan'
      : values.type === 'TEST'
        ? 'Eindtoets opslaan'
        : 'Casus opslaan';

  return (
    <form className="cms-form-card" onSubmit={onSubmit} noValidate>
      {isPublishedCopy ? (
        <div data-testid="case-form-published-notice" role="status" className="alert-info">
          Deze casus is gepubliceerd. Bij het opslaan wordt een kopie als concept aangemaakt; de
          gepubliceerde casus blijft ongewijzigd.
        </div>
      ) : null}

      <FormField
        testID="case-name-input"
        label="Naam"
        placeholder="Bijvoorbeeld: Haemorrhagia postpartum"
        value={values.name}
        maxLength={MAX_FIELD_LENGTH}
        error={errors.name}
        onChangeText={(text) => onChange('name', text)}
      />

      <div className="field-wrapper">
        <label htmlFor={typeSelectId} className="field-label">
          Type
        </label>
        <select
          id={typeSelectId}
          data-testid="case-type-select"
          value={values.type}
          disabled={isSubmitting}
          onChange={(event) => onChange('type', event.target.value as CaseFormValues['type'])}
          className="cms-form-select cms-form-select--narrow"
        >
          <option value="CASE">Casus</option>
          <option value="TEST">Eindtoets</option>
        </select>
      </div>

      <div className="field-wrapper">
        <label htmlFor={descriptionId} className="field-label">
          Beschrijving
        </label>
        <textarea
          id={descriptionId}
          data-testid="case-description-input"
          placeholder="Korte samenvatting van de casus (optioneel)"
          value={values.description}
          disabled={isSubmitting}
          onChange={(event) => onChange('description', event.target.value)}
          className="cms-form-textarea"
        />
      </div>

      <div className="field-wrapper">
        <label htmlFor={backgroundId} className="field-label">
          Achtergrondtekst
        </label>
        <textarea
          id={backgroundId}
          data-testid="case-background-input"
          placeholder="Patiënt- en situatiecontext (optioneel)"
          value={values.backgroundText}
          disabled={isSubmitting}
          onChange={(event) => onChange('backgroundText', event.target.value)}
          className="cms-form-textarea"
        />
      </div>

      <FormField
        testID="case-study-time-input"
        label="Geschatte studietijd (minuten)"
        type="number"
        inputMode="numeric"
        placeholder="Bijvoorbeeld: 15"
        value={values.estimatedStudyTime}
        error={errors.estimatedStudyTime}
        onChangeText={(text) => onChange('estimatedStudyTime', text)}
      />

      {submitError ? (
        <div data-testid="case-form-error" role="alert" className="alert-error">
          {submitError}
        </div>
      ) : null}

      <div className="cms-form-actions">
        <button
          type="button"
          data-testid="case-form-cancel-button"
          disabled={isSubmitting}
          onClick={(event) => onCancel(event.currentTarget)}
          className="modules-action-button modules-action-button--outline"
        >
          Annuleren
        </button>
        <button
          type="submit"
          data-testid="case-form-submit-button"
          disabled={isSubmitting}
          className="modules-action-button modules-action-button--primary cms-form-submit-button"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
