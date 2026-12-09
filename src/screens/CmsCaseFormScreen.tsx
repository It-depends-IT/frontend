import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsCaseForm } from '../components/CmsCaseForm';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useAuth } from '../context/AuthContext';
import {
  CmsCaseType,
  CmsItemStatus,
  CmsModuleCaseDto,
  createCmsCase,
  isNotFoundError,
  loadCmsCaseCreateContext,
  loadCmsCaseEditContext,
  mapCmsCasesError,
  updateCmsCase,
} from '../services/cmsCasesService';
import {
  CaseFormErrors,
  CaseFormValues,
  hasErrors,
  parseOptionalStudyTime,
  validateCaseForm,
} from '../utils/validation';

type LoadState = 'loading' | 'ready' | 'not_found' | 'archived' | 'error';

type CmsCaseFormScreenProps = {
  mode: 'create' | 'edit';
};

// Parse optional ?type= query param into CASE or TEST, defaulting to CASE (spec 22)
function parseCaseTypeParam(value: string | null): CmsCaseType {
  return value?.trim().toUpperCase() === 'TEST' ? 'TEST' : 'CASE';
}

// Build the /cms/modules/:id return URL with optional tab and status query params (spec 22)
function buildModuleReturnPath(
  moduleId: string,
  type: CmsCaseType,
  status?: 'concept' | 'gearchiveerd',
): string {
  const params = new URLSearchParams();
  if (type === 'TEST') {
    params.set('tab', 'eindtoets');
  }
  if (status) {
    params.set('status', status);
  }
  const query = params.toString();
  return query.length > 0 ? `/cms/modules/${moduleId}?${query}` : `/cms/modules/${moduleId}`;
}

// Build initial case form values from a loaded CMS case DTO for edit mode (spec 22)
function caseDtoToFormValues(caseData: CmsModuleCaseDto): CaseFormValues {
  return {
    name: caseData.name ?? '',
    type: caseData.type === 'TEST' ? 'TEST' : 'CASE',
    description: caseData.description ?? '',
    backgroundText: caseData.background_text ?? '',
    estimatedStudyTime:
      caseData.estimated_study_time !== null && caseData.estimated_study_time !== undefined
        ? String(caseData.estimated_study_time)
        : '',
  };
}

// Check whether any case form field differs from the initial snapshot (spec 22)
function isCaseFormDirty(current: CaseFormValues, initial: CaseFormValues): boolean {
  return (
    current.name !== initial.name ||
    current.type !== initial.type ||
    current.description !== initial.description ||
    current.backgroundText !== initial.backgroundText ||
    current.estimatedStudyTime !== initial.estimatedStudyTime
  );
}

// CMS screen for creating (/cms/modules/:id/cases/new) and editing (/cms/modules/:id/cases/:caseId/edit) cases (spec 22)
export function CmsCaseFormScreen({ mode }: CmsCaseFormScreenProps) {
  const { id: moduleId, caseId } = useParams<{ id: string; caseId?: string }>();
  const [searchParams] = useSearchParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const initialQueryType = parseCaseTypeParam(searchParams.get('type'));

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [moduleTitle, setModuleTitle] = useState('');
  const [nextSortIndex, setNextSortIndex] = useState(0);
  const [loadedCase, setLoadedCase] = useState<CmsModuleCaseDto | null>(null);
  const [loadedCaseStatus, setLoadedCaseStatus] = useState<CmsItemStatus>('draft');

  const [values, setValues] = useState<CaseFormValues>({
    name: '',
    type: initialQueryType,
    description: '',
    backgroundText: '',
    estimatedStudyTime: '',
  });
  const [initialValues, setInitialValues] = useState<CaseFormValues>({
    name: '',
    type: initialQueryType,
    description: '',
    backgroundText: '',
    estimatedStudyTime: '',
  });
  const [fieldErrors, setFieldErrors] = useState<CaseFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const leaveTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Load module context (and case details in edit mode) for initial mount and retry (spec 22)
  const loadFormData = useCallback(async () => {
    if (!token || !moduleId) {
      setLoadState('not_found');
      setLoadError(
        mode === 'edit'
          ? 'Deze casus kon niet worden gevonden.'
          : 'Deze module kon niet worden gevonden.',
      );
      return;
    }

    setLoadState('loading');
    setLoadError(null);
    setSubmitError(null);
    setFieldErrors({});

    try {
      if (mode === 'create') {
        const context = await loadCmsCaseCreateContext(token, moduleId);
        const createInitial: CaseFormValues = {
          name: '',
          type: initialQueryType,
          description: '',
          backgroundText: '',
          estimatedStudyTime: '',
        };
        setModuleTitle(context.moduleTitle);
        setNextSortIndex(context.nextSortIndex);
        setLoadedCase(null);
        setLoadedCaseStatus('draft');
        setValues(createInitial);
        setInitialValues(createInitial);
        setLoadState('ready');
        return;
      }

      if (!caseId) {
        setLoadState('not_found');
        setLoadError('Deze casus kon niet worden gevonden.');
        return;
      }

      const context = await loadCmsCaseEditContext(token, moduleId, caseId);
      setModuleTitle(context.moduleTitle);
      setNextSortIndex(context.nextSortIndex);
      setLoadedCase(context.caseData);
      setLoadedCaseStatus(context.caseStatus);

      // Spec 22: archived cases cannot be modified even when visiting the edit URL directly.
      if (context.caseStatus === 'archived') {
        setLoadState('archived');
        return;
      }

      const editInitial = caseDtoToFormValues(context.caseData);
      setValues(editInitial);
      setInitialValues(editInitial);
      setLoadState('ready');
    } catch (err) {
      if (isNotFoundError(err)) {
        setLoadState('not_found');
        setLoadError(
          mode === 'edit'
            ? 'Deze casus kon niet worden gevonden.'
            : 'Deze module kon niet worden gevonden.',
        );
        return;
      }
      setLoadState('error');
      setLoadError(mapCmsCasesError(err));
    }
  }, [token, moduleId, caseId, mode, initialQueryType]);

  useEffect(() => {
    void loadFormData();
  }, [loadFormData]);

  // Update one form field and clear its inline error while keeping other user input intact
  function handleFieldChange<K extends keyof CaseFormValues>(
    field: K,
    nextValue: CaseFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: nextValue }));
    if (field === 'name' || field === 'estimatedStudyTime') {
      setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  const cancelTargetPath = moduleId
    ? buildModuleReturnPath(
        moduleId,
        initialValues.type,
        mode === 'edit' && loadedCaseStatus === 'draft' ? 'concept' : undefined,
      )
    : '/cms/modules';

  // Return immediately when untouched, or open UnsavedChangesDialog when edits exist (spec 22)
  function handleRequestLeave(triggerButton: HTMLButtonElement) {
    if (isSubmitting) {
      return;
    }
    if (isCaseFormDirty(values, initialValues)) {
      leaveTriggerRef.current = triggerButton;
      setShowUnsavedDialog(true);
      return;
    }
    navigate(cancelTargetPath);
  }

  // Close the unsaved-changes dialog and return focus to the triggering button (spec 22)
  function handleStayOnForm() {
    setShowUnsavedDialog(false);
    leaveTriggerRef.current?.focus();
  }

  // Discard unsaved edits and return to the module overview (spec 22)
  function handleDiscardChanges() {
    setShowUnsavedDialog(false);
    navigate(cancelTargetPath);
  }

  // Validate and submit POST (create or published copy-as-concept) or PUT (concept update) (spec 22)
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token || !moduleId || isSubmitting) {
      return;
    }

    const validationErrors = validateCaseForm(values);
    setFieldErrors(validationErrors);
    if (hasErrors(validationErrors)) {
      return;
    }

    const studyTimeResult = parseOptionalStudyTime(values.estimatedStudyTime);
    if (!studyTimeResult.valid) {
      setFieldErrors({ estimatedStudyTime: studyTimeResult.error });
      return;
    }

    const trimmedName = values.name.trim();
    const trimmedDescription = values.description.trim();
    const trimmedBackground = values.backgroundText.trim();

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (mode === 'edit' && loadedCase && loadedCaseStatus === 'draft') {
        await updateCmsCase(token, loadedCase.uuid, {
          module_uuid: moduleId,
          type: values.type,
          sort_index:
            typeof loadedCase.sort_index === 'number' && Number.isFinite(loadedCase.sort_index)
              ? loadedCase.sort_index
              : nextSortIndex,
          name: trimmedName,
          description: trimmedDescription.length > 0 ? trimmedDescription : null,
          background_text: trimmedBackground.length > 0 ? trimmedBackground : null,
          estimated_study_time: studyTimeResult.value,
          start_question_uuid: loadedCase.start_question_uuid ?? null,
        });
      } else {
        // Spec 22: both creating a new case and editing a published case create a new Concept via POST.
        await createCmsCase(token, {
          module_uuid: moduleId,
          type: values.type,
          sort_index: nextSortIndex,
          name: trimmedName,
          description: trimmedDescription.length > 0 ? trimmedDescription : null,
          background_text: trimmedBackground.length > 0 ? trimmedBackground : null,
          estimated_study_time: studyTimeResult.value,
          start_question_uuid: null,
        });
      }

      navigate(buildModuleReturnPath(moduleId, values.type, 'concept'));
    } catch (err) {
      setSubmitError(mapCmsCasesError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const isTest = values.type === 'TEST';
  const heading =
    mode === 'edit'
      ? isTest
        ? 'Eindtoets bewerken'
        : 'Casus bewerken'
      : isTest
        ? 'Eindtoets toevoegen'
        : 'Casus toevoegen';
  const headerTitle = moduleTitle ? `Module - ${moduleTitle}` : 'Module';

  const header = (
    <AppHeader
      variant="cms"
      title={headerTitle}
      activeSection="module"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-form-page">
          <h1 data-testid="case-form-heading" className="modules-title">
            {heading}
          </h1>
          <div
            data-testid="case-form-loading"
            className="modules-loading"
            role="status"
            aria-label="Gegevens laden"
          >
            <div className="spinner" />
            <span>Gegevens laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'not_found') {
    const backPath = mode === 'edit' && moduleId ? `/cms/modules/${moduleId}` : '/cms/modules';
    const backLabel = mode === 'edit' && moduleId ? 'Terug naar module' : 'Terug naar modules';

    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-form-page">
          <h1 data-testid="case-form-heading" className="modules-title">
            {heading}
          </h1>
          <div data-testid="case-form-not-found" className="modules-error" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              data-testid="case-form-back-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => navigate(backPath)}
            >
              {backLabel}
            </button>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'archived') {
    const archivedReturnPath = moduleId
      ? `/cms/modules/${moduleId}?status=gearchiveerd`
      : '/cms/modules';

    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-form-page">
          <h1 data-testid="case-form-heading" className="modules-title">
            {heading}
          </h1>
          <div data-testid="case-form-archived-notice" className="cms-form-card" role="status">
            <p className="modules-dialog-body">
              Gearchiveerde casussen kunnen niet worden bewerkt.
            </p>
            <div className="cms-form-actions">
              <button
                type="button"
                data-testid="case-form-back-button"
                className="modules-action-button modules-action-button--primary"
                onClick={() => navigate(archivedReturnPath)}
              >
                Terug naar module
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-form-page">
          <h1 data-testid="case-form-heading" className="modules-title">
            {heading}
          </h1>
          <div data-testid="case-form-load-error" className="modules-error" role="alert">
            <p>{loadError || 'De gegevens kunnen niet worden geladen.'}</p>
            <button
              type="button"
              data-testid="case-form-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => void loadFormData()}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  const isPublishedCopy = mode === 'edit' && loadedCaseStatus === 'published';

  return (
    <div className="modules-shell">
      {header}
      <main id="main-content" tabIndex={-1} className="cms-form-page">
        <button
          type="button"
          data-testid="case-form-back-button"
          className="cms-form-back-link"
          onClick={(event) => handleRequestLeave(event.currentTarget)}
        >
          <span aria-hidden="true">←</span>
          <span>Terug naar module</span>
        </button>

        <h1 data-testid="case-form-heading" className="modules-title">
          {heading}
        </h1>

        <CmsCaseForm
          mode={mode}
          isPublishedCopy={isPublishedCopy}
          values={values}
          errors={fieldErrors}
          isSubmitting={isSubmitting}
          submitError={submitError}
          onChange={handleFieldChange}
          onCancel={handleRequestLeave}
          onSubmit={(event) => void handleSubmit(event)}
        />
      </main>

      {showUnsavedDialog ? (
        <UnsavedChangesDialog onStay={handleStayOnForm} onDiscard={handleDiscardChanges} />
      ) : null}
    </div>
  );
}
