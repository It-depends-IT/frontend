import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { CmsDepartmentDto, getDepartmentDisplayName } from '../services/moduleService';
import { filterCmsDepartments } from '../utils/cmsCompanies';

type CmsCompanyDepartmentsTabProps = {
  companyId: string;
  departments: CmsDepartmentDto[];
  isLoading: boolean;
  errorMessage: string | null;
  canReadUsers: boolean;
  onRetry: () => void;
};

// Company View Afdelingen tab rendering Figma-style bordered cards with optional Bekijk accounts link (spec 27)
export function CmsCompanyDepartmentsTab({
  companyId,
  departments,
  isLoading,
  errorMessage,
  canReadUsers,
  onRetry,
}: CmsCompanyDepartmentsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const visibleDepartments = useMemo(
    () => filterCmsDepartments(departments, searchQuery),
    [departments, searchQuery],
  );

  if (isLoading) {
    return (
      <div className="cms-section-loading" role="status">
        <div className="spinner" />
        <span>Afdelingen laden</span>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="modules-error" role="alert" data-testid="company-departments-error">
        <p>{errorMessage}</p>
        <button
          type="button"
          data-testid="company-departments-retry-button"
          className="modules-action-button modules-action-button--primary"
          onClick={onRetry}
        >
          Opnieuw proberen
        </button>
      </div>
    );
  }

  if (departments.length === 0) {
    return (
      <div className="cms-empty-card">
        <p className="modules-empty">Er zijn nog geen afdelingen voor deze organisatie.</p>
      </div>
    );
  }

  return (
    <div className="cms-tab-panel-stack">
      <div className="cms-tab-toolbar">
        <input
          type="search"
          data-testid="company-departments-search"
          aria-label="Zoek afdeling"
          placeholder="Zoek afdeling..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="modules-search-input cms-accounts-search"
        />
      </div>

      {visibleDepartments.length === 0 ? (
        <div className="cms-empty-card">
          <p className="modules-empty">Geen afdelingen gevonden.</p>
          <button
            type="button"
            data-testid="company-departments-clear-search"
            className="modules-action-button modules-action-button--outline"
            onClick={() => setSearchQuery('')}
          >
            Zoekopdracht wissen
          </button>
        </div>
      ) : (
        <ul className="cms-card-list" data-testid="company-departments-list">
          {visibleDepartments.map((department) => {
            const displayName = getDepartmentDisplayName(department);
            const description = department.description?.trim() ?? '';
            return (
              <li key={department.uuid} className="cms-card-list-item">
                <article
                  className="cms-entity-card"
                  data-testid={`company-department-card-${department.uuid}`}
                >
                  <div className="cms-entity-card-body">
                    <h2 className="cms-entity-card-title">{displayName}</h2>
                    {description ? (
                      <p className="cms-entity-card-subtitle">{description}</p>
                    ) : (
                      <p className="cms-entity-card-meta-muted">Geen beschrijving ingevuld.</p>
                    )}
                  </div>

                  {canReadUsers ? (
                    <>
                      <div className="cms-entity-card-divider" aria-hidden="true" />
                      <div className="cms-entity-card-action">
                        <Link
                          to={`/cms/users?company=${encodeURIComponent(companyId)}&department=${encodeURIComponent(department.uuid)}`}
                          data-testid={`company-department-users-link-${department.uuid}`}
                          className="cms-entity-card-cta"
                        >
                          Bekijk accounts
                        </Link>
                      </div>
                    </>
                  ) : null}
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
