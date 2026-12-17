import { Link } from 'react-router-dom';

import { CmsCompanyDto } from '../services/cmsCompaniesService';
import {
  getCompanyDescriptionPreview,
  getCompanyDisplayName,
  getCompanyDomainLabel,
} from '../utils/cmsCompanies';
import { formatDutchDate } from '../utils/cmsFormatting';

type CmsCompanyCardProps = {
  company: CmsCompanyDto;
};

// Organization card mirroring Figma 489:4073 Accounts card style with Ga Naar Organisatie CTA (spec 26)
export function CmsCompanyCard({ company }: CmsCompanyCardProps) {
  const displayName = getCompanyDisplayName(company);
  const domainLabel = getCompanyDomainLabel(company);
  const description = getCompanyDescriptionPreview(company);

  return (
    <li className="cms-card-list-item">
      <article className="cms-entity-card" data-testid={`company-card-${company.uuid}`}>
        <div className="cms-entity-card-body">
          <h2 className="cms-entity-card-title">{displayName}</h2>
          <p className="cms-entity-card-subtitle">{domainLabel}</p>

          <div className="cms-entity-card-meta">
            {description ? (
              <p className="cms-company-description">{description}</p>
            ) : (
              <span className="cms-entity-card-meta-muted">
                {`Aangemaakt op ${formatDutchDate(company.created_at)}`}
              </span>
            )}
          </div>
        </div>

        <div className="cms-entity-card-divider" aria-hidden="true" />

        <div className="cms-entity-card-action">
          <Link
            to={`/cms/companies/${encodeURIComponent(company.uuid)}`}
            data-testid={`company-detail-link-${company.uuid}`}
            className="cms-entity-card-cta"
          >
            Ga Naar Organisatie
          </Link>
        </div>
      </article>
    </li>
  );
}
