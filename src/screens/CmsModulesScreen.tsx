import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { DeleteModuleDialog } from '../components/DeleteModuleDialog';
import { useAuth } from '../context/AuthContext';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import { hasModuleWriteAccess } from '../services/authService';
import {
  CmsModuleDto,
  deleteModule,
  filterModules,
  getModuleDepartmentName,
  getModuleDisplayTitle,
  getModules,
  hasMultipleDepartments,
} from '../services/moduleService';

type LoadState = 'loading' | 'ready' | 'error';

type ModuleListRowProps = {
  module: CmsModuleDto;
  showDepartment: boolean;
  canWrite: boolean;
  onEdit: (moduleId: string) => void;
  onRequestDelete: (module: CmsModuleDto, triggerButton: HTMLButtonElement) => void;
};

// Render one divider-separated module row with a stretched link and independent action buttons (spec 19)
function ModuleListRow({
  module,
  showDepartment,
  canWrite,
  onEdit,
  onRequestDelete,
}: ModuleListRowProps) {
  const displayTitle = getModuleDisplayTitle(module);
  const departmentName = showDepartment ? getModuleDepartmentName(module) : null;

  return (
    <li className="modules-row" data-testid={`module-row-${module.uuid}`}>
      <div className="modules-row-main">
        <Link
          to={`/cms/modules/${module.uuid}`}
          data-testid={`module-link-${module.uuid}`}
          className="modules-row-link"
        >
          {displayTitle}
        </Link>
        {departmentName ? (
          <span className="modules-row-department">{departmentName}</span>
        ) : null}
      </div>

      <div className="modules-row-actions">
        {canWrite ? (
          <>
            <button
              type="button"
              data-testid={`module-edit-${module.uuid}`}
              className="modules-action-button modules-action-button--primary"
              onClick={() => onEdit(module.uuid)}
            >
              Bewerk
            </button>
            <button
              type="button"
              data-testid={`module-delete-${module.uuid}`}
              className="modules-action-button modules-action-button--outline"
              onClick={(event) => onRequestDelete(module, event.currentTarget)}
            >
              Archiveren
            </button>
          </>
        ) : null}
        <span className="modules-row-chevron" aria-hidden="true">
          ›
        </span>
      </div>
    </li>
  );
}

// CMS module overview screen at /cms/modules using the Option B grouped list layout (spec 19)
export function CmsModulesScreen() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [modules, setModules] = useState<CmsModuleDto[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [modulePendingDelete, setModulePendingDelete] = useState<CmsModuleDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);

  const canWriteModules = hasModuleWriteAccess(user);

  // Fetch all CMS modules for initial load and manual retry
  const loadModules = useCallback(async () => {
    try {
      const fetchedModules = await getModules(token ?? undefined);
      setModules(fetchedModules);
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, [token]);

  // Load modules on mount and when the auth token changes
  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  // Restore the single loading view and re-run the GET /api/cms/modules request
  function handleRetry() {
    setLoadState('loading');
    void loadModules();
  }

  // Open the confirmation dialog and remember the row's Delete button so focus returns on cancel
  function handleOpenDelete(module: CmsModuleDto, triggerButton: HTMLButtonElement) {
    deleteTriggerRef.current = triggerButton;
    setDeleteError(null);
    setModulePendingDelete(module);
  }

  // Close the confirmation dialog without changing data and restore focus to the trigger button
  function handleCancelDelete() {
    if (isDeleting) {
      return;
    }
    setModulePendingDelete(null);
    setDeleteError(null);
    deleteTriggerRef.current?.focus();
  }

  // Soft-delete (archive) the confirmed module via the CMS API and keep the list intact if the request fails (spec 19, spec 22)
  async function handleConfirmDelete() {
    if (!modulePendingDelete || isDeleting) {
      return;
    }

    const targetId = modulePendingDelete.uuid;
    const targetTitle = getModuleDisplayTitle(modulePendingDelete);
    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteModule(targetId, token ?? undefined);
      setModules((previous) => previous.filter((item) => item.uuid !== targetId));
      setModulePendingDelete(null);
      deleteTriggerRef.current = null;
      setStatusMessage(`Module "${targetTitle}" is gearchiveerd.`);
      // Spec 19: move focus to the page heading after archiving so focus does not fall back to body.
      headingRef.current?.focus();
    } catch {
      setDeleteError('De module kon niet worden gearchiveerd. Probeer het opnieuw.');
    } finally {
      setIsDeleting(false);
    }
  }

  // Keep the shared CMS AppHeader identical across loading, error, and ready states so the layout stays still
  const header = (
    <AppHeader
      variant="cms"
      title="Modules"
      activeSection="module"
      onLogoClick={() => navigate('/cms')}
      onModuleClick={() => navigate('/cms/modules')}
      onAccountsClick={() => navigate('/cms/users')}
      {...getCmsCompaniesNavProps(user, navigate)}
      onSettingsClick={() => navigate('/leesinstellingen')}
    />
  );

  if (loadState === 'loading') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="modules-heading" className="modules-title">
            Modules
          </h1>
          <div className="modules-loading" role="status" aria-label="Modules laden">
            <div className="spinner" />
            <span>Modules laden</span>
          </div>
        </main>
      </div>
    );
  }

  if (loadState === 'error') {
    return (
      <div className="modules-shell">
        {header}
        <main className="modules-page">
          <h1 data-testid="modules-heading" className="modules-title">
            Modules
          </h1>
          <div className="modules-error" role="alert">
            <p>De modules kunnen niet worden geladen.</p>
            <button
              type="button"
              data-testid="modules-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={handleRetry}
            >
              Opnieuw proberen
            </button>
          </div>
        </main>
      </div>
    );
  }

  const showDepartments = hasMultipleDepartments(modules);
  const filteredModules = filterModules(modules, searchQuery, showDepartments);

  return (
    <div className="modules-shell">
      {header}
      <main className="modules-page">
        <div className="modules-header-bar">
          <h1 ref={headingRef} tabIndex={-1} data-testid="modules-heading" className="modules-title">
            Modules
          </h1>

          <div className="modules-controls">
            <input
              type="search"
              data-testid="modules-search-input"
              aria-label="Zoek module"
              placeholder="Zoek module..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="modules-search-input"
            />

            {canWriteModules ? (
              <button
                type="button"
                data-testid="add-module-button"
                className="modules-add-button"
                onClick={() => navigate('/cms/modules/nieuw')}
              >
                <span aria-hidden="true">+</span>
                <span>Module toevoegen</span>
              </button>
            ) : null}
          </div>
        </div>

        {statusMessage ? (
          <div data-testid="modules-status" role="status" className="alert-info">
            {statusMessage}
          </div>
        ) : null}

        <section
          className="modules-list-card"
          data-testid="modules-list"
          aria-label="Modules overzicht"
        >
          {modules.length === 0 ? (
            <p className="modules-empty">Er zijn nog geen modules.</p>
          ) : filteredModules.length === 0 ? (
            <p className="modules-empty">Geen modules gevonden.</p>
          ) : (
            <ul className="modules-list">
              {filteredModules.map((module) => (
                <ModuleListRow
                  key={module.uuid}
                  module={module}
                  showDepartment={showDepartments}
                  canWrite={canWriteModules}
                  onEdit={(moduleId) => navigate(`/cms/modules/${moduleId}/bewerken`)}
                  onRequestDelete={handleOpenDelete}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      {modulePendingDelete ? (
        <DeleteModuleDialog
          moduleTitle={getModuleDisplayTitle(modulePendingDelete)}
          isDeleting={isDeleting}
          errorMessage={deleteError}
          onCancel={handleCancelDelete}
          onConfirm={() => void handleConfirmDelete()}
        />
      ) : null}
    </div>
  );
}
