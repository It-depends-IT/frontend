import { formatDutchDate } from '../utils/cmsFormatting';
import {
  CaseProgressTone,
  filterCaseProgress,
  getCaseProgressLabel,
  getCaseProgressTone,
  USER_PROGRESS_FILTER_OPTIONS,
  UserCaseProgressSummaryItem,
  UserProgressFilter,
} from '../utils/cmsUsers';

type CmsUserProgressSectionProps = {
  items: UserCaseProgressSummaryItem[];
  activeFilter: UserProgressFilter;
  isLoading: boolean;
  errorMessage: string | null;
  onFilterChange: (nextFilter: UserProgressFilter) => void;
  onRetry: () => void;
};

// Render inline status icons matching Figma 219:2606 (grey dot, amber clock, green check-circle)
function ProgressStatusIcon({ tone }: { tone: CaseProgressTone }) {
  if (tone === 'not_started') {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="cms-progress-icon"
      >
        <circle cx="8" cy="8" r="7" fill="currentColor" />
      </svg>
    );
  }

  if (tone === 'in_progress') {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="cms-progress-icon"
      >
        <circle cx="8" cy="8" r="6.75" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M8 4.75V8.15L10.25 9.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="cms-progress-icon"
    >
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path
        d="M5.1 8.15L7.05 10.1L11.0 6.1"
        stroke="#ffffff"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Render Figma 219:2606 color-coded filter buttons and privacy-safe case progress cards (spec 25)
export function CmsUserProgressSection({
  items,
  activeFilter,
  isLoading,
  errorMessage,
  onFilterChange,
  onRetry,
}: CmsUserProgressSectionProps) {
  const visibleItems = filterCaseProgress(items, activeFilter);

  return (
    <section aria-label="Casusvoortgang" className="cms-progress-section">
      <div
        className="cms-progress-filters"
        role="group"
        aria-label="Filter casusvoortgang"
      >
        {USER_PROGRESS_FILTER_OPTIONS.map((option) => {
          const isSelected = activeFilter === option.key;
          const modifierClass = `cms-progress-filter-btn--${option.key}`;
          const activeClass = isSelected ? ' cms-progress-filter-btn--active' : '';
          return (
            <button
              key={option.key}
              type="button"
              data-testid={`progress-filter-${option.key}`}
              aria-pressed={isSelected}
              onClick={() => onFilterChange(option.key)}
              className={`cms-progress-filter-btn ${modifierClass}${activeClass}`}
            >
              {option.key !== 'all' ? (
                <span className={`cms-progress-icon-wrap cms-progress-icon-wrap--${option.key}`}>
                  <ProgressStatusIcon tone={option.key} />
                </span>
              ) : null}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="cms-section-loading" role="status">
          <div className="spinner" />
          <span>Voortgang laden</span>
        </div>
      ) : errorMessage ? (
        <div className="modules-error" role="alert" data-testid="progress-error">
          <p>{errorMessage}</p>
          <button
            type="button"
            data-testid="progress-retry-button"
            className="modules-action-button modules-action-button--primary"
            onClick={onRetry}
          >
            Opnieuw proberen
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="cms-empty-card">
          <p className="modules-empty">Er is nog geen casusvoortgang voor dit account.</p>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="cms-empty-card">
          <p className="modules-empty">Geen casussen gevonden voor dit filter.</p>
          <button
            type="button"
            data-testid="progress-reset-filter-button"
            className="modules-action-button modules-action-button--outline"
            onClick={() => onFilterChange('all')}
          >
            Toon alle casussen
          </button>
        </div>
      ) : (
        <ul className="cms-card-list" data-testid="progress-list">
          {visibleItems.map((item) => {
            const tone = getCaseProgressTone(item.status);
            const statusLabel = getCaseProgressLabel(item.status);
            return (
              <li key={item.caseUuid} className="cms-card-list-item">
                <article
                  className={`cms-progress-card cms-progress-card--${tone}`}
                  data-testid={`progress-card-${item.caseUuid}`}
                >
                  <div className="cms-progress-card-top">
                    <h2 className="cms-entity-card-title">{item.caseTitle}</h2>
                    {item.categoryLabel ? (
                      <span className="cms-category-pill">{item.categoryLabel}</span>
                    ) : null}
                  </div>

                  <div className="cms-progress-card-meta">
                    <span className={`cms-progress-status cms-progress-status--${tone}`}>
                      <ProgressStatusIcon tone={tone} />
                      <span>{statusLabel}</span>
                    </span>

                    {item.startedAt ? (
                      <span className="cms-entity-card-meta-muted">
                        {`Gestart op ${formatDutchDate(item.startedAt)}`}
                      </span>
                    ) : null}
                    {item.completedAt ? (
                      <span className="cms-entity-card-meta-muted">
                        {`Afgerond op ${formatDutchDate(item.completedAt)}`}
                      </span>
                    ) : null}
                    {item.deadline ? (
                      <span className="cms-entity-card-meta-muted">
                        {`Deadline: ${formatDutchDate(item.deadline)}`}
                      </span>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
