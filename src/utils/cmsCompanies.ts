import {
  CmsCompanyBrandingDto,
  CmsCompanyDto,
  CmsCourseReminderSettingDto,
} from '../services/cmsCompaniesService';
import { CmsDepartmentDto, getDepartmentDisplayName } from '../services/moduleService';

export const UNNAMED_COMPANY_LABEL = 'Naamloze organisatie';
export const NO_DOMAIN_LABEL = 'Geen e-maildomein';

// Return a trimmed organization name or literal Dutch fallback when missing or blank (spec 24, 26, 27)
export function getCompanyDisplayName(company: Pick<CmsCompanyDto, 'name'>): string {
  const trimmedName = company.name?.trim() ?? '';
  return trimmedName.length > 0 ? trimmedName : UNNAMED_COMPANY_LABEL;
}

// Return the organization's email domain or literal Dutch fallback when unconfigured (spec 26)
export function getCompanyDomainLabel(company: Pick<CmsCompanyDto, 'domain'>): string {
  const trimmedDomain = company.domain?.trim() ?? '';
  return trimmedDomain.length > 0 ? trimmedDomain : NO_DOMAIN_LABEL;
}

// Return a trimmed organization description preview or null when empty (spec 26)
export function getCompanyDescriptionPreview(
  company: Pick<CmsCompanyDto, 'description'>,
): string | null {
  const trimmed = company.description?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

// Filter organizations client-side by name, domain, or description (spec 26)
export function filterCmsCompanies(companies: CmsCompanyDto[], query: string): CmsCompanyDto[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length === 0) {
    return companies;
  }

  return companies.filter((company) => {
    const nameMatch = getCompanyDisplayName(company).toLowerCase().includes(normalizedQuery);
    if (nameMatch) {
      return true;
    }

    const domainMatch = (company.domain?.trim().toLowerCase() ?? '').includes(normalizedQuery);
    if (domainMatch) {
      return true;
    }

    const descriptionMatch = (company.description?.trim().toLowerCase() ?? '').includes(
      normalizedQuery,
    );
    return descriptionMatch;
  });
}

export type CompanyDetailTab = 'afdelingen' | 'accounts' | 'rollen' | 'instellingen';

// Parse optional ?tab= query param into a valid Company View tab or null when omitted/invalid (spec 27)
export function parseCompanyDetailTabParam(value: string | null): CompanyDetailTab | null {
  const normalized = value?.trim().toLowerCase();
  if (
    normalized === 'afdelingen' ||
    normalized === 'accounts' ||
    normalized === 'rollen' ||
    normalized === 'instellingen'
  ) {
    return normalized;
  }
  return null;
}

// Filter a company's departments client-side by name or description (spec 27)
export function filterCmsDepartments(
  departments: CmsDepartmentDto[],
  query: string,
): CmsDepartmentDto[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length === 0) {
    return departments;
  }

  return departments.filter((dept) => {
    const nameMatch = getDepartmentDisplayName(dept).toLowerCase().includes(normalizedQuery);
    if (nameMatch) {
      return true;
    }
    const descriptionMatch = (dept.description?.trim().toLowerCase() ?? '').includes(
      normalizedQuery,
    );
    return descriptionMatch;
  });
}

// Spec 27: GET /api/cms/company-brandings has no company_uuid query param, so select the matching record client-side
export function findCompanyBranding(
  brandings: CmsCompanyBrandingDto[],
  companyId: string,
): CmsCompanyBrandingDto | null {
  return brandings.find((item) => item.company_uuid === companyId) ?? null;
}

// Spec 27: GET /api/cms/course-reminder-settings has no company_uuid query param, so select the matching record client-side
export function findCompanyReminderSetting(
  settings: CmsCourseReminderSettingDto[],
  companyId: string,
): CmsCourseReminderSettingDto | null {
  return settings.find((item) => item.company_uuid === companyId) ?? null;
}

// Format reminder send hour (0-23, Dutch time) into literal Dutch copy (spec 27)
export function formatReminderSendHour(hour: number): string {
  return `Vanaf ${hour}:00 uur (Nederlandse tijd)`;
}

// Allow only http(s) or root-relative image URLs before rendering branding logos (spec 27)
export function isSafeImageUrl(value?: string | null): boolean {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length === 0) {
    return false;
  }
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}
