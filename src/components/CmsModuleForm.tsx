import { FormEvent, useId } from 'react';

import { FormField } from './FormField';
import { CmsDepartmentDto, getDepartmentDisplayName } from '../services/moduleService';
import { MAX_FIELD_LENGTH, ModuleFormErrors, ModuleFormValues } from '../utils/validation';

type CmsModuleFormProps = {
  mode: 'create' | 'edit';
  values: ModuleFormValues;
  errors: ModuleFormErrors;
  departments: CmsDepartmentDto[];
  isSubmitting: boolean;
  submitError: string | null;
  onChange: <K extends keyof ModuleFormValues>(field: K, value: ModuleFormValues[K]) => void;
  onCancel: (triggerButton: HTMLButtonElement) => void;
  onSubmit: (event: FormEvent) => void;
};

// Presentational form card shared by module create and edit screens (spec 22)
export function CmsModuleForm({
  mode,
  values,
  errors,
  departments,
  isSubmitting,
  submitError,
  onChange,
  onCancel,
  onSubmit,
}: CmsModuleFormProps) {
  const departmentSelectId = useId();
  const departmentErrorId = `${departmentSelectId}-error`;
  const descriptionId = useId();

  const hasDepartments = departments.length > 0;
  const hasDepartmentError = Boolean(errors.departmentUuid);
  const submitLabel = isSubmitting
    ? 'Opslaan...'
    : mode === 'edit'
      ? 'Wijzigingen opslaan'
      : 'Module opslaan';

  // Toggle certificate_enabled and always reset issueExistingCertificates when certificates are turned off (spec 22)
  function handleCertificateChange(checked: boolean) {
    onChange('certificateEnabled', checked);
    if (!checked) {
      onChange('issueExistingCertificates', false);
    }
  }

  return (
    <form className="cms-form-card" onSubmit={onSubmit} noValidate>
      <FormField
        testID="module-title-input"
        label="Titel"
        placeholder="Bijvoorbeeld: Inwerken kraamafdeling"
        value={values.title}
        maxLength={MAX_FIELD_LENGTH}
        error={errors.title}
        onChangeText={(text) => onChange('title', text)}
      />

      <div className="field-wrapper">
        <label htmlFor={departmentSelectId} className="field-label">
          Afdeling
        </label>
        <select
          id={departmentSelectId}
          data-testid="module-department-select"
          value={values.departmentUuid}
          disabled={!hasDepartments || isSubmitting}
          aria-invalid={hasDepartmentError}
          aria-describedby={hasDepartmentError ? departmentErrorId : undefined}
          onChange={(event) => onChange('departmentUuid', event.target.value)}
          className={`cms-form-select ${hasDepartmentError ? 'cms-form-select--error' : ''}`}
        >
          {departments.length !== 1 ? <option value="">Kies een afdeling</option> : null}
          {departments.map((department) => (
            <option key={department.uuid} value={department.uuid}>
              {getDepartmentDisplayName(department)}
            </option>
          ))}
        </select>
        {!hasDepartments ? (
          <p data-testid="module-no-departments" className="cms-form-helper">
            Er zijn geen afdelingen beschikbaar om een module aan te koppelen.
          </p>
        ) : null}
        {hasDepartmentError ? (
          <p
            id={departmentErrorId}
            data-testid="module-department-select-error"
            role="alert"
            className="field-error"
          >
            {errors.departmentUuid}
          </p>
        ) : null}
      </div>

      <div className="field-wrapper">
        <label htmlFor={descriptionId} className="field-label">
          Beschrijving
        </label>
        <textarea
          id={descriptionId}
          data-testid="module-description-input"
          placeholder="Korte toelichting over deze module (optioneel)"
          value={values.description}
          disabled={isSubmitting}
          onChange={(event) => onChange('description', event.target.value)}
          className="cms-form-textarea"
        />
      </div>

      <FormField
        testID="module-study-time-input"
        label="Geschatte studietijd (minuten)"
        type="number"
        inputMode="numeric"
        placeholder="Bijvoorbeeld: 45"
        value={values.estimatedStudyTime}
        error={errors.estimatedStudyTime}
        onChangeText={(text) => onChange('estimatedStudyTime', text)}
      />

      <div className="cms-form-checkbox-group">
        <label className="cms-form-checkbox-row">
          <input
            type="checkbox"
            data-testid="module-certificate-checkbox"
            checked={values.certificateEnabled}
            disabled={isSubmitting}
            onChange={(event) => handleCertificateChange(event.target.checked)}
            className="cms-form-checkbox-input"
          />
          <span className="cms-form-checkbox-text">
            <span className="cms-form-checkbox-label">Certificaat inschakelen</span>
            <span className="cms-form-helper">
              Verpleegkundigen ontvangen een certificaat per e-mail zodra alle casussen van deze
              module zijn afgerond.
            </span>
          </span>
        </label>

        {mode === 'edit' && values.certificateEnabled ? (
          <label className="cms-form-checkbox-row cms-form-checkbox-sub">
            <input
              type="checkbox"
              data-testid="module-issue-existing-checkbox"
              checked={values.issueExistingCertificates}
              disabled={isSubmitting}
              onChange={(event) => onChange('issueExistingCertificates', event.target.checked)}
              className="cms-form-checkbox-input"
            />
            <span className="cms-form-checkbox-text">
              <span className="cms-form-checkbox-label">
                Certificaat ook uitreiken aan al afgeronde verpleegkundigen
              </span>
              <span className="cms-form-helper">
                Verpleegkundigen die alle casussen al hebben afgerond ontvangen alsnog een
                certificaat.
              </span>
            </span>
          </label>
        ) : null}
      </div>

      {submitError ? (
        <div data-testid="module-form-error" role="alert" className="alert-error">
          {submitError}
        </div>
      ) : null}

      <div className="cms-form-actions">
        <button
          type="button"
          data-testid="module-form-cancel-button"
          disabled={isSubmitting}
          onClick={(event) => onCancel(event.currentTarget)}
          className="modules-action-button modules-action-button--outline"
        >
          Annuleren
        </button>
        <button
          type="submit"
          data-testid="module-form-submit-button"
          disabled={isSubmitting || !hasDepartments}
          className="modules-action-button modules-action-button--primary cms-form-submit-button"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
