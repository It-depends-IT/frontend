import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsModuleForm } from '../components/CmsModuleForm';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { useAuth } from '../context/AuthContext';
import { isNotFoundError } from '../services/cmsCasesService';
import {
  CmsDepartmentDto,
  CmsModuleDto,
  createModule,
  extractDepartmentsFromModules,
  getDepartments,
  getModuleById,
  getModules,
  isForbiddenError,
  mapModuleFormError,
  updateModule,
} from '../services/moduleService';
import {
  hasErrors,
  ModuleFormErrors,
  ModuleFormValues,
  parseOptionalStudyTime,
  validateModuleForm,
} from '../utils/validation';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

type CmsModuleFormScreenProps = {
  mode: 'create' | 'edit';
};

const EMPTY_MODULE_FORM: ModuleFormValues = {
  title: '',
  departmentUuid: '',
  description: '',
  estimatedStudyTime: '',
  certificateEnabled: false,
  issueExistingCertificates: false,
};

// Build initial form values from a loaded module DTO for edit mode (spec 22)
function moduleDtoToFormValues(moduleData: CmsModuleDto): ModuleFormValues {
  return {
    title: moduleData.title ?? '',
    departmentUuid: moduleData.department_uuid ?? '',
    description: moduleData.description ?? '',
    estimatedStudyTime:
      moduleData.estimated_study_time !== null && moduleData.estimated_study_time !== undefined
        ? String(moduleData.estimated_study_time)
        : '',
    certificateEnabled: Boolean(moduleData.certificate_enabled),
    issueExistingCertificates: false,
  };
}

// Check whether any module form field differs from the initial loaded snapshot (spec 22)
function isModuleFormDirty(current: ModuleFormValues, initial: ModuleFormValues): boolean {
  return (
    current.title !== initial.title ||
    current.departmentUuid !== initial.departmentUuid ||
    current.description !== initial.description ||
    current.estimatedStudyTime !== initial.estimatedStudyTime ||
    current.certificateEnabled !== initial.certificateEnabled ||
    current.issueExistingCertificates !== initial.issueExistingCertificates
  );
}

// Ensure the edited module's current department is always present in the dropdown options (spec 22)
function mergeModuleDepartment(
  departments: CmsDepartmentDto[],
  moduleData: CmsModuleDto,
): CmsDepartmentDto[] {
  const alreadyPresent = departments.some((dept) => dept.uuid === moduleData.department_uuid);
  if (alreadyPresent) {
    return departments;
  }
  const fallback = extractDepartmentsFromModules([moduleData]);
  return [...fallback, ...departments];
}

// Load departments for create mode, falling back to departments embedded in GET /api/cms/modules on 403 (spec 22)
async function loadDepartmentsWithFallback(token?: string): Promise<CmsDepartmentDto[]> {
  try {
    return await getDepartments(token);
  } catch (err) {
    if (isForbiddenError(err)) {
      const modules = await getModules(token);
      return extractDepartmentsFromModules(modules);
    }
    throw err;
  }
}

// CMS screen for creating (/cms/modules/nieuw) and editing (/cms/modules/:id/bewerken) a learning module (spec 22)
export function CmsModuleFormScreen({ mode }: CmsModuleFormScreenProps) {
  const { id: moduleId } = useParams<{ id: string }>();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<CmsDepartmentDto[]>([]);
  const [values, setValues] = useState<ModuleFormValues>(EMPTY_MODULE_FORM);
  const [initialValues, setInitialValues] = useState<ModuleFormValues>(EMPTY_MODULE_FORM);
  const [fieldErrors, setFieldErrors] = useState<ModuleFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const leaveTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Load initial departments (and module data in edit mode) for mount and manual retry (spec 22)
  const loadFormData = useCallback(async () => {
    setLoadState('loading');
    setLoadError(null);
    setSubmitError(null);
    setFieldErrors({});

    try {
      if (mode === 'create') {
        const fetchedDepartments = await loadDepartmentsWithFallback(token ?? undefined);
        const preselectedDepartmentId =
          fetchedDepartments.length === 1 ? fetchedDepartments[0].uuid : '';
        const nextInitial: ModuleFormValues = {
          ...EMPTY_MODULE_FORM,
          departmentUuid: preselectedDepartmentId,
        };
        setDepartments(fetchedDepartments);
        setValues(nextInitial);
        setInitialValues(nextInitial);
        setLoadState('ready');
        return;
      }

      if (!moduleId) {
        setLoadState('not_found');
        setLoadError('Deze module kon niet worden gevonden.');
        return;
      }

      const [moduleData, departmentResult] = await Promise.all([
        getModuleById(moduleId, token ?? undefined),
        getDepartments(token ?? undefined).catch((err: unknown) => {
          if (isForbiddenError(err)) {
            return null;
          }
          throw err;
        }),
      ]);

      const resolvedDepartments =
        departmentResult === null
          ? extractDepartmentsFromModules([moduleData])
          : mergeModuleDepartment(departmentResult, moduleData);

      const nextInitial = moduleDtoToFormValues(moduleData);
      setDepartments(resolvedDepartments);
      setValues(nextInitial);
      setInitialValues(nextInitial);
      setLoadState('ready');
    } catch (err) {
      if (mode === 'edit' && isNotFoundError(err)) {
        setLoadState('not_found');
        setLoadError('Deze module kon niet worden gevonden.');
        return;
      }
      setLoadState('error');
      setLoadError(mapModuleFormError(err, 'load'));
    }
  }, [mode, moduleId, token]);

  useEffect(() => {
    void loadFormData();
  }, [loadFormData]);

  // Update one field and clear its inline error immediately while preserving other values
  function handleFieldChange<K extends keyof ModuleFormValues>(
    field: K,
    nextValue: ModuleFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [field]: nextValue }));
    if (field === 'title' || field === 'departmentUuid' || field === 'estimatedStudyTime') {
      setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  }

  // Navigate back immediately when untouched, or ask for confirmation when unsaved edits exist (spec 22)
  function handleRequestLeave(triggerButton: HTMLButtonElement) {
    if (isSubmitting) {
      return;
    }
    if (isModuleFormDirty(values, initialValues)) {
      leaveTriggerRef.current = triggerButton;
      setShowUnsavedDialog(true);
      return;
    }
    navigate('/cms/modules');
  }

  // Close the unsaved-changes dialog and restore focus to the button that opened it (spec 22)
  function handleStayOnForm() {
    setShowUnsavedDialog(false);
    leaveTriggerRef.current?.focus();
  }

  // Discard unsaved edits and return to /cms/modules (spec 22)
  function handleDiscardChanges() {
    setShowUnsavedDialog(false);
    navigate('/cms/modules');
  }

  // Validate and submit POST /api/cms/modules or PUT /api/cms/modules/{id} (spec 22)
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validationErrors = validateModuleForm(values);
    setFieldErrors(validationErrors);
    if (hasErrors(validationErrors)) {
      return;
    }

    const studyTimeResult = parseOptionalStudyTime(values.estimatedStudyTime);
    if (!studyTimeResult.valid) {
      setFieldErrors({ estimatedStudyTime: studyTimeResult.error });
      return;
    }

    const trimmedDescription = values.description.trim();
    const basePayload = {
      department_uuid: values.departmentUuid.trim(),
      title: values.title.trim(),
      description: trimmedDescription.length > 0 ? trimmedDescription : null,
      estimated_study_time: studyTimeResult.value,
      certificate_enabled: values.certificateEnabled,
    };

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (mode === 'edit' && moduleId) {
        await updateModule(
          moduleId,
          {
            ...basePayload,
            issue_existing_certificates: values.certificateEnabled
              ? values.issueExistingCertificates
              : false,
          },
          token ?? undefined,
        );
      } else {
        await createModule(basePayload, token ?? undefined);
      }
      navigate('/cms/modules');
    } catch (err) {
      setSubmitError(mapModuleFormError(err, 'save'));
    } finally {
      setIsSubmitting(false);
    }
  }

  const heading = mode === 'edit' ? 'Module bewerken' : 'Module toevoegen';

  // Keep shared CMS AppHeader identical across loading, 404, error, and ready states (spec 22)
  const header = (
    <AppHeader
      variant="cms"
      title="Modules"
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
          <h1 data-testid="module-form-heading" className="modules-title">
            {heading}
          </h1>
          <div
            data-testid="module-form-loading"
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
    return (
      <div className="modules-shell">
        {header}
        <main id="main-content" tabIndex={-1} className="cms-form-page">
          <h1 data-testid="module-form-heading" className="modules-title">
            {heading}
          </h1>
          <div data-testid="module-form-not-found" className="modules-error" role="alert">
            <p>{loadError || 'Deze module kon niet worden gevonden.'}</p>
            <button
              type="button"
              data-testid="module-form-back-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => navigate('/cms/modules')}
            >
              Terug naar modules
            </button>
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
          <h1 data-testid="module-form-heading" className="modules-title">
            {heading}
          </h1>
          <div data-testid="module-form-load-error" className="modules-error" role="alert">
            <p>{loadError || 'De gegevens kunnen niet worden geladen.'}</p>
            <button
              type="button"
              data-testid="module-form-retry-button"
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

  return (
    <div className="modules-shell">
      {header}
      <main id="main-content" tabIndex={-1} className="cms-form-page">
        <button
          type="button"
          data-testid="module-form-back-button"
          className="cms-form-back-link"
          onClick={(event) => handleRequestLeave(event.currentTarget)}
        >
          <span aria-hidden="true">←</span>
          <span>Terug naar modules</span>
        </button>

        <h1 data-testid="module-form-heading" className="modules-title">
          {heading}
        </h1>

        <CmsModuleForm
          mode={mode}
          values={values}
          errors={fieldErrors}
          departments={departments}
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
