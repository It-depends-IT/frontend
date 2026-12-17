import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AppHeader } from '../components/AppHeader';
import { CmsArchiveDialog } from '../components/CmsArchiveDialog';
import { CmsModuleCasesToolbar } from '../components/CmsModuleCasesToolbar';
import { CmsModuleItemRow } from '../components/CmsModuleItemRow';
import { useAuth } from '../context/AuthContext';
import { getCmsCompaniesNavProps } from '../utils/cmsHeaderNav';
import { hasCaseWriteAccess, hasTheoryWriteAccess } from '../services/authService';
import {
  archiveCmsItem,
  getCmsModuleContent,
  isNotFoundError,
  mapCmsCasesError,
} from '../services/cmsCasesService';
import {
  CMS_CASES_STATUS_OPTIONS,
  CMS_CASES_TAB_CONFIGS,
  CmsItemStatus,
  CmsModuleItem,
  CmsModuleTab,
  filterCmsModuleItems,
  parseStatusQueryParam,
  parseTabQueryParam,
} from '../utils/cmsCases';

type LoadState = 'loading' | 'ready' | 'not_found' | 'error';

// Return the target create route for the active tab inside a CMS module (spec 20)
function getAddRoute(moduleId: string, tab: CmsModuleTab): string {
  if (tab === 'theorie') {
    return `/cms/modules/${moduleId}/theories/new`;
  }
  if (tab === 'eindtoets') {
    return `/cms/modules/${moduleId}/cases/new?type=TEST`;
  }
  return `/cms/modules/${moduleId}/cases/new`;
}

// Return the edit route for active cases/final tests; theory editing is out of scope (spec 22)
function getCaseEditRoute(moduleId: string, item: CmsModuleItem): string | null {
  if (item.tab === 'theorie' || item.status === 'archived') {
    return null;
  }
  return `/cms/modules/${moduleId}/cases/${item.uuid}/edit`;
}

// CMS module case list screen at /cms/modules/:id using Spec 19 grouped-list layout and in-place tabs (spec 20)
export function CmsModuleCasesScreen() {
  const { id: moduleId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [moduleTitle, setModuleTitle] = useState('');
  const [items, setItems] = useState<CmsModuleItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<CmsModuleTab>(() =>
    parseTabQueryParam(searchParams.get('tab')),
  );
  const [activeStatus, setActiveStatus] = useState<CmsItemStatus>(() =>
    parseStatusQueryParam(searchParams.get('status')),
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [itemPendingArchive, setItemPendingArchive] = useState<CmsModuleItem | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const archiveTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Spec 20: check write permission per active tab (CASES for Casussen/Eindtoets, THEORIES for Theorie)
  const canWriteForActiveTab =
    activeTab === 'theorie' ? hasTheoryWriteAccess(user) : hasCaseWriteAccess(user);

  // Fetch module metadata, cases, final tests, and theories in parallel for initial load and retry (spec 20)
  const loadModuleContent = useCallback(async () => {
    if (!token || !moduleId) {
      setLoadState('not_found');
      setErrorMessage('Deze module kon niet worden gevonden.');
      return;
    }

    setLoadState('loading');
    setErrorMessage(null);
    try {
      const content = await getCmsModuleContent(token, moduleId);
      setModuleTitle(content.moduleTitle);
      setItems(content.items);
      setLoadState('ready');
    } catch (err) {
      if (isNotFoundError(err)) {
        setLoadState('not_found');
        setErrorMessage('Deze module kon niet worden gevonden.');
        return;
      }
      setLoadState('error');
      setErrorMessage(mapCmsCasesError(err));
    }
  }, [token, moduleId]);

  // Reload content and clear stale status notices whenever the module route ID or token changes
  useEffect(() => {
    setStatusMessage(null);
    void loadModuleContent();
  }, [loadModuleContent]);

  // Keep active tab and status synchronized when ?tab= or ?status= query params change (spec 22)
  const tabQueryParam = searchParams.get('tab');
  const statusQueryParam = searchParams.get('status');
  useEffect(() => {
    if (tabQueryParam !== null) {
      setActiveTab(parseTabQueryParam(tabQueryParam));
    }
    if (statusQueryParam !== null) {
      setActiveStatus(parseStatusQueryParam(statusQueryParam));
    }
  }, [tabQueryParam, statusQueryParam]);

  const currentTabConfig =
    CMS_CASES_TAB_CONFIGS.find((tab) => tab.key === activeTab) ?? CMS_CASES_TAB_CONFIGS[0];
  const activeStatusLabel =
    CMS_CASES_STATUS_OPTIONS.find((option) => option.key === activeStatus)?.label.toLowerCase() ??
    'gepubliceerd';

  const visibleItems = useMemo(
    () => filterCmsModuleItems(items, activeTab, activeStatus, searchQuery),
    [items, activeTab, activeStatus, searchQuery],
  );

  // Switch active tab in-place, clearing the search query while preserving the active status filter (spec 20)
  function handleTabChange(nextTab: CmsModuleTab) {
    setActiveTab(nextTab);
    setSearchQuery('');
    setStatusMessage(null);
  }

  // Switch publication status filter and clear any previous archive confirmation banner (spec 20)
  function handleStatusChange(nextStatus: CmsItemStatus) {
    setActiveStatus(nextStatus);
    setStatusMessage(null);
  }

  // Open the archive confirmation modal and remember the triggering button so focus returns on cancel (spec 20)
  function handleOpenArchive(item: CmsModuleItem, triggerButton: HTMLButtonElement) {
    archiveTriggerRef.current = triggerButton;
    setArchiveError(null);
    setItemPendingArchive(item);
  }

  // Close the archive dialog without modifying data and restore focus to the row's Archiveren button (spec 20)
  function handleCancelArchive() {
    if (isArchiving) {
      return;
    }
    setItemPendingArchive(null);
    setArchiveError(null);
    archiveTriggerRef.current?.focus();
  }

  // Soft-delete the confirmed item via DELETE and move it into Gearchiveerd in local state (spec 20)
  async function handleConfirmArchive() {
    if (!token || !itemPendingArchive || isArchiving) {
      return;
    }

    const targetItem = itemPendingArchive;
    setIsArchiving(true);
    setArchiveError(null);

    try {
      await archiveCmsItem(token, targetItem);
      setItems((previous) =>
        previous.map((item) =>
          item.uuid === targetItem.uuid ? { ...item, status: 'archived' } : item,
        ),
      );
      setItemPendingArchive(null);
      archiveTriggerRef.current = null;
      setStatusMessage(`"${targetItem.title}" is verplaatst naar Gearchiveerd.`);
      // Move focus to the page heading because the archived row leaves the active list (spec 20)
      headingRef.current?.focus();
    } catch (err) {
      setArchiveError(mapCmsCasesError(err));
    } finally {
      setIsArchiving(false);
    }
  }

  // Navigate to the case editor when the user clicks Bewerk on an editable case or final test
  function handleEditItem(selected: CmsModuleItem) {
    const editRoute = moduleId ? getCaseEditRoute(moduleId, selected) : null;
    if (editRoute) {
      navigate(editRoute);
    }
  }

  const headerTitle = moduleTitle ? `Module - ${moduleTitle}` : 'Module';
  const trimmedQuery = searchQuery.trim();

  // Render the inner page content for loading, 404, error, or ready states inside one shared shell
  function renderPageBody() {
    if (loadState === 'loading') {
      return (
        <>
          <h1 data-testid="cms-cases-heading" className="modules-title">
            {currentTabConfig.label}
          </h1>
          <div
            data-testid="cms-cases-loading"
            className="modules-loading"
            role="status"
            aria-label="Gegevens laden"
          >
            <div className="spinner" />
            <span>Gegevens laden</span>
          </div>
        </>
      );
    }

    if (loadState === 'not_found') {
      return (
        <>
          <h1 data-testid="cms-cases-heading" className="modules-title">
            {currentTabConfig.label}
          </h1>
          <div data-testid="cms-cases-not-found" className="modules-error" role="alert">
            <p>{errorMessage || 'Deze module kon niet worden gevonden.'}</p>
            <button
              type="button"
              data-testid="cms-cases-back-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => navigate('/cms/modules')}
            >
              Terug naar modules
            </button>
          </div>
        </>
      );
    }

    if (loadState === 'error') {
      return (
        <>
          <h1 data-testid="cms-cases-heading" className="modules-title">
            {currentTabConfig.label}
          </h1>
          <div data-testid="cms-cases-error" className="modules-error" role="alert">
            <p>{errorMessage || 'De gegevens kunnen niet worden geladen.'}</p>
            <button
              type="button"
              data-testid="cms-cases-retry-button"
              className="modules-action-button modules-action-button--primary"
              onClick={() => void loadModuleContent()}
            >
              Opnieuw proberen
            </button>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="modules-header-bar">
          <h1
            ref={headingRef}
            tabIndex={-1}
            data-testid="cms-cases-heading"
            className="modules-title"
          >
            {currentTabConfig.label}
          </h1>

          <div className="modules-controls">
            <input
              type="search"
              data-testid="cms-cases-search-input"
              aria-label={currentTabConfig.searchPlaceholder}
              placeholder={currentTabConfig.searchPlaceholder}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="modules-search-input"
            />
          </div>
        </div>

        <CmsModuleCasesToolbar
          activeTab={activeTab}
          activeStatus={activeStatus}
          addButtonLabel={currentTabConfig.addButtonLabel}
          canAdd={Boolean(canWriteForActiveTab && moduleId)}
          onTabChange={handleTabChange}
          onStatusChange={handleStatusChange}
          onAddClick={() => {
            if (moduleId) {
              navigate(getAddRoute(moduleId, activeTab));
            }
          }}
        />

        {statusMessage ? (
          <div data-testid="cms-cases-status" role="status" className="alert-info">
            {statusMessage}
          </div>
        ) : null}

        <section
          className="modules-list-card"
          data-testid="cms-cases-list"
          aria-label={currentTabConfig.label}
        >
          {visibleItems.length === 0 ? (
            <div data-testid="cms-cases-empty" className="cms-cases-empty-wrap">
              <p className="modules-empty">
                {trimmedQuery
                  ? `Geen ${currentTabConfig.emptyLabel} gevonden voor "${trimmedQuery}".`
                  : `Er zijn geen ${currentTabConfig.emptyLabel} met status ${activeStatusLabel} in deze module.`}
              </p>
              {trimmedQuery ? (
                <button
                  type="button"
                  data-testid="cms-cases-clear-search-button"
                  className="cms-cases-pill"
                  onClick={() => setSearchQuery('')}
                >
                  Zoekopdracht wissen
                </button>
              ) : null}
            </div>
          ) : (
            <ul className="modules-list">
              {visibleItems.map((item) => (
                <CmsModuleItemRow
                  key={item.uuid}
                  item={item}
                  moduleId={moduleId ?? ''}
                  canWrite={canWriteForActiveTab}
                  onEdit={handleEditItem}
                  onRequestArchive={handleOpenArchive}
                />
              ))}
            </ul>
          )}
        </section>
      </>
    );
  }

  // Keep the shared CMS AppHeader identical across loading, 404, error, and ready states so layout stays still
  return (
    <div className="modules-shell">
      <AppHeader
        variant="cms"
        title={headerTitle}
        activeSection="module"
        onLogoClick={() => navigate('/cms')}
        onModuleClick={() => navigate('/cms/modules')}
        onAccountsClick={() => navigate('/cms/users')}
        {...getCmsCompaniesNavProps(user, navigate)}
        onSettingsClick={() => navigate('/leesinstellingen')}
      />
      <main className="modules-page">{renderPageBody()}</main>

      {itemPendingArchive ? (
        <CmsArchiveDialog
          item={itemPendingArchive}
          isArchiving={isArchiving}
          errorMessage={archiveError}
          onCancel={handleCancelArchive}
          onConfirm={() => void handleConfirmArchive()}
        />
      ) : null}
    </div>
  );
}
