import { Link } from 'react-router-dom';

import { CmsUserDto } from '../services/cmsUsersService';
import {
  AccountStatusTone,
  getUserDisplayName,
  getUserStatusLabel,
  getUserStatusTone,
} from '../utils/cmsUsers';

type CmsUserCardProps = {
  user: CmsUserDto;
  departmentNames: string[];
  showCompany: boolean;
};

// Render an inline status icon matching Figma 489:4073 (green check) and 493:5035 (red cross)
function AccountStatusIcon({ tone }: { tone: AccountStatusTone }) {
  if (tone === 'active') {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="cms-account-status-icon"
      >
        <circle cx="8" cy="8" r="6.75" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M5.25 8.1L7.1 9.95L10.9 6.15"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (tone === 'inactive') {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        className="cms-account-status-icon"
      >
        <circle cx="8" cy="8" r="6.75" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M5.75 5.75L10.25 10.25M10.25 5.75L5.75 10.25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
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
      className="cms-account-status-icon"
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

// Reusable Figma-style account card with vertical divider and Ga Naar Profiel CTA (spec 24, 27)
export function CmsUserCard({ user, departmentNames, showCompany }: CmsUserCardProps) {
  const displayName = getUserDisplayName(user);
  const showSeparateEmail = displayName !== user.email;
  const statusLabel = getUserStatusLabel(user.status);
  const statusTone = getUserStatusTone(user.status);
  const companyName = showCompany ? user.company?.name?.trim() ?? null : null;
  const departmentLabel = departmentNames.length > 0 ? departmentNames.join(', ') : null;

  return (
    <li className="cms-card-list-item">
      <article className="cms-entity-card" data-testid={`account-card-${user.uuid}`}>
        <div className="cms-entity-card-body">
          <h2 className="cms-entity-card-title">{displayName}</h2>
          {showSeparateEmail ? <p className="cms-entity-card-subtitle">{user.email}</p> : null}

          <div className="cms-entity-card-meta">
            {departmentLabel ? (
              <span className="cms-entity-card-meta-item">{departmentLabel}</span>
            ) : null}
            {companyName ? (
              <span className="cms-entity-card-meta-item cms-entity-card-meta-muted">
                {companyName}
              </span>
            ) : null}
            <span className={`cms-account-status cms-account-status--${statusTone}`}>
              <AccountStatusIcon tone={statusTone} />
              <span>{statusLabel}</span>
            </span>
            {user.email_verified_at === null ? (
              <span className="cms-entity-card-meta-muted">E-mail niet bevestigd</span>
            ) : null}
          </div>
        </div>

        <div className="cms-entity-card-divider" aria-hidden="true" />

        <div className="cms-entity-card-action">
          <Link
            to={`/cms/users/${encodeURIComponent(user.uuid)}`}
            data-testid={`account-profile-link-${user.uuid}`}
            className="cms-entity-card-cta"
          >
            Ga Naar Profiel
          </Link>
        </div>
      </article>
    </li>
  );
}
