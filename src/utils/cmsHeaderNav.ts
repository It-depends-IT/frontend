import { NavigateFunction } from 'react-router-dom';

import { AuthUser, canAccessAnyCompanyView, isGeneralAdmin } from '../services/authService';

export type CmsCompaniesNavProps = {
  onCompaniesClick?: () => void;
  companiesLabel?: string;
};

// Build optional AppHeader companies nav props so role checks stay out of AppHeader (spec 26)
export function getCmsCompaniesNavProps(
  user: AuthUser | null,
  navigate: NavigateFunction,
): CmsCompaniesNavProps {
  if (isGeneralAdmin(user)) {
    return {
      onCompaniesClick: () => navigate('/cms/companies'),
      companiesLabel: 'Organisaties',
    };
  }

  if (user && canAccessAnyCompanyView(user)) {
    return {
      onCompaniesClick: () => navigate(`/cms/companies/${encodeURIComponent(user.company_uuid)}`),
      companiesLabel: 'Organisatie',
    };
  }

  return {};
}
