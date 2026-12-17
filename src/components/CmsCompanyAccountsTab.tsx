import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import { CmsUserDto } from '../services/cmsUsersService';
import { countUsersByStatus, getUserDisplayName } from '../utils/cmsUsers';
import { CmsUserCard } from './CmsUserCard';

type CmsCompanyAccountsTabProps = {
  companyId: string;
  users: CmsUserDto[];
  departmentNamesByUser: Map<string, string[]>;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
};

// Company View Accounts tab showing status summary counts, search, and reused CmsUserCard items (spec 27)
export function CmsCompanyAccountsTab({
  companyId,
  users,
  departmentNamesByUser,
  isLoading,
  errorMessage,
  onRetry,
}: CmsCompanyAccountsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const counts = useMemo(() => countUsersByStatus(users), [users]);

  const visibleUsers = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (normalized.length === 0) {
      return users;
    }

    return users.filter((account) => {
      if (getUserDisplayName(account).toLowerCase().includes(normalized)) {
        return true;
      }
      if (account.email.toLowerCase().includes(normalized)) {
        return true;
      }
      const departments = departmentNamesByUser.get(account.uuid) ?? [];
      return departments.some((name) => name.toLowerCase().includes(normalized));
    });
  }, [users, searchQuery, departmentNamesByUser]);

  if (isLoading) {
    return (
      <div className="cms-section-loading" role="status">
        <div className="spinner" />
        <span>Accounts laden</span>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="modules-error" role="alert" data-testid="company-accounts-error">
        <p>{errorMessage}</p>
        <button
          type="button"
          data-testid="company-accounts-retry-button"
          className="modules-action-button modules-action-button--primary"
          onClick={onRetry}
        >
          Opnieuw proberen
        </button>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="cms-empty-card">
        <p className="modules-empty">Er zijn nog geen accounts voor deze organisatie.</p>
      </div>
    );
  }

  return (
    <div className="cms-tab-panel-stack">
      <div className="cms-summary-counts" data-testid="company-accounts-counts">
        <span className="cms-summary-count-chip">{`Totaal: ${counts.total}`}</span>
        <span className="cms-summary-count-chip">{`Actief: ${counts.active}`}</span>
        <span className="cms-summary-count-chip">{`Inwerken: ${counts.onboarding}`}</span>
        <span className="cms-summary-count-chip">{`Verlengd: ${counts.extended}`}</span>
        <span className="cms-summary-count-chip">{`Inactief: ${counts.inactive}`}</span>
      </div>

      <div className="cms-tab-toolbar">
        <Link
          to={`/cms/users?company=${encodeURIComponent(companyId)}`}
          data-testid="company-all-accounts-link"
          className="cms-detail-back-link"
        >
          Alle accounts bekijken →
        </Link>

        <input
          type="search"
          data-testid="company-accounts-search"
          aria-label="Zoek account binnen organisatie"
          placeholder="Zoek account..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          className="modules-search-input cms-accounts-search"
        />
      </div>

      {visibleUsers.length === 0 ? (
        <div className="cms-empty-card">
          <p className="modules-empty">Geen accounts gevonden.</p>
          <button
            type="button"
            data-testid="company-accounts-clear-search"
            className="modules-action-button modules-action-button--outline"
            onClick={() => setSearchQuery('')}
          >
            Zoekopdracht wissen
          </button>
        </div>
      ) : (
        <ul className="cms-card-list" data-testid="company-accounts-list">
          {visibleUsers.map((account) => (
            <CmsUserCard
              key={account.uuid}
              user={account}
              departmentNames={departmentNamesByUser.get(account.uuid) ?? []}
              showCompany={false}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
