import {
  CMS_CASES_STATUS_OPTIONS,
  CMS_CASES_TAB_CONFIGS,
  CmsItemStatus,
  CmsModuleTab,
} from '../utils/cmsCases';

type CmsModuleCasesToolbarProps = {
  activeTab: CmsModuleTab;
  activeStatus: CmsItemStatus;
  addButtonLabel: string;
  canAdd: boolean;
  onTabChange: (nextTab: CmsModuleTab) => void;
  onStatusChange: (nextStatus: CmsItemStatus) => void;
  onAddClick: () => void;
};

// Render the shared 3-group toolbar (tabs, status filter pills, and write-gated add CTA) across all module tabs (spec 20)
export function CmsModuleCasesToolbar({
  activeTab,
  activeStatus,
  addButtonLabel,
  canAdd,
  onTabChange,
  onStatusChange,
  onAddClick,
}: CmsModuleCasesToolbarProps) {
  return (
    <div className="cms-cases-toolbar">
      <div className="cms-cases-pill-group" role="tablist" aria-label="Onderdelen van module">
        {CMS_CASES_TAB_CONFIGS.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`cms-tab-${tab.key}`}
              onClick={() => onTabChange(tab.key)}
              className={isSelected ? 'cms-cases-pill cms-cases-pill--active' : 'cms-cases-pill'}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="cms-cases-pill-group" role="group" aria-label="Filter op status">
        {CMS_CASES_STATUS_OPTIONS.map((option) => {
          const isSelected = activeStatus === option.key;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={isSelected}
              data-testid={`cms-status-${option.key}`}
              onClick={() => onStatusChange(option.key)}
              className={isSelected ? 'cms-cases-pill cms-cases-pill--active' : 'cms-cases-pill'}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {canAdd ? (
        <button
          type="button"
          data-testid="cms-add-item-button"
          className="modules-add-button"
          onClick={onAddClick}
        >
          <span aria-hidden="true">+</span>
          <span>{addButtonLabel}</span>
        </button>
      ) : null}
    </div>
  );
}
