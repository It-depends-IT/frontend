import { CmsRoleDto } from '../services/cmsRolesService';
import { formatRolePermissionsSummary, formatRoleTypeLabel } from '../utils/cmsFormatting';

type CmsRolesListProps = {
  roles: CmsRoleDto[];
  isLoading: boolean;
  errorMessage: string | null;
  emptyMessage: string;
  onRetry: () => void;
  testIdPrefix?: string;
};

// Reusable read-only list of CMS roles rendered as white bordered cards (spec 25, 27)
export function CmsRolesList({
  roles,
  isLoading,
  errorMessage,
  emptyMessage,
  onRetry,
  testIdPrefix = 'cms-roles',
}: CmsRolesListProps) {
  if (isLoading) {
    return (
      <div className="cms-section-loading" role="status">
        <div className="spinner" />
        <span>Rollen laden</span>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="modules-error" role="alert" data-testid={`${testIdPrefix}-error`}>
        <p>{errorMessage}</p>
        <button
          type="button"
          data-testid={`${testIdPrefix}-retry-button`}
          className="modules-action-button modules-action-button--primary"
          onClick={onRetry}
        >
          Opnieuw proberen
        </button>
      </div>
    );
  }

  if (roles.length === 0) {
    return (
      <div className="cms-empty-card">
        <p className="modules-empty">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ul className="cms-card-list" data-testid={`${testIdPrefix}-list`}>
      {roles.map((role) => {
        const permissionChips = formatRolePermissionsSummary(role);
        return (
          <li key={role.uuid} className="cms-card-list-item">
            <article className="cms-role-card" data-testid={`${testIdPrefix}-card-${role.uuid}`}>
              <div className="cms-role-card-header">
                <h3 className="cms-entity-card-title">{role.name}</h3>
                <div className="cms-role-badges">
                  <span className="cms-role-type-badge">{formatRoleTypeLabel(role.type)}</span>
                  {role.is_default ? (
                    <span className="cms-role-default-badge">Standaardrol bij registratie</span>
                  ) : null}
                </div>
              </div>

              {role.description?.trim() ? (
                <p className="cms-role-description">{role.description.trim()}</p>
              ) : null}

              <ul className="cms-permission-chips" aria-label={`Rechten voor ${role.name}`}>
                {permissionChips.map((chip) => (
                  <li key={chip} className="cms-permission-chip">
                    {chip}
                  </li>
                ))}
              </ul>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
