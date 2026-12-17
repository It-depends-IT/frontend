import { apiRequest } from './apiClient';

export type CmsCompanyDto = {
  uuid: string;
  name: string | null;
  description: string | null;
  domain: string | null;
  created_at: string;
  updated_at: string;
};

export type CmsCompanyAssetDto = {
  uuid: string;
  filename: string | null;
  mimetype: string | null;
  url?: string;
};

export type CmsCompanyBrandingDto = {
  uuid: string;
  company_uuid: string;
  primary_color: string;
  secondary_color: string;
  logo_asset_uuid: string | null;
  logo_asset?: CmsCompanyAssetDto | null;
  created_at: string;
  updated_at: string;
};

export type CmsCourseReminderSettingDto = {
  uuid: string;
  company_uuid: string;
  enabled: boolean;
  send_hour: number;
  inactivity_days: number;
  interval_days: number;
  max_reminders: number;
  created_at: string;
  updated_at: string;
};

// Fetch all organizations available to a general_admin, normalizing a null API body to [] (spec 24, 26)
export async function getCmsCompanies(): Promise<CmsCompanyDto[]> {
  const response = await apiRequest<CmsCompanyDto[] | null>('/api/cms/companies', {
    method: 'GET',
  });
  return Array.isArray(response) ? response : [];
}

// Fetch a single organization by UUID for the Company View screen (spec 27)
export async function getCmsCompanyById(companyId: string): Promise<CmsCompanyDto> {
  return apiRequest<CmsCompanyDto>(`/api/cms/companies/${encodeURIComponent(companyId)}`, {
    method: 'GET',
  });
}

// Fetch all visible company brandings; caller filters client-side by company_uuid (spec 27)
export async function getCmsCompanyBrandings(): Promise<CmsCompanyBrandingDto[]> {
  const response = await apiRequest<CmsCompanyBrandingDto[] | null>('/api/cms/company-brandings', {
    method: 'GET',
  });
  return Array.isArray(response) ? response : [];
}

// Fetch all visible course reminder settings; caller filters client-side by company_uuid (spec 27)
export async function getCmsCourseReminderSettings(): Promise<CmsCourseReminderSettingDto[]> {
  const response = await apiRequest<CmsCourseReminderSettingDto[] | null>(
    '/api/cms/course-reminder-settings',
    {
      method: 'GET',
    },
  );
  return Array.isArray(response) ? response : [];
}
