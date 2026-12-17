import { apiRequest } from './apiClient';
import { UserStatus } from './authService';
import { CmsCompanyDto } from './cmsCompaniesService';
import { CaseProgressStatus } from './coursesService';
import { CmsDepartmentDto } from './moduleService';

export type CmsUserDto = {
  uuid: string;
  name_first: string | null;
  name_last: string | null;
  email: string;
  status: UserStatus;
  company_uuid: string;
  company?: CmsCompanyDto | null;
  created_at: string;
  updated_at: string;
  email_verified_at: string | null;
  totp_enabled: boolean;
};

export type CmsUserDepartmentDto = {
  user_uuid: string;
  department_uuid: string;
  created_at: string;
  department?: CmsDepartmentDto | null;
};

export type CmsUserListFilters = {
  companyUuid?: string;
  departmentUuid?: string;
};

export type CmsUserCaseProgressCaseDto = {
  uuid: string;
  name: string | null;
  category?: string | null;
};

// Matches /api/docs/CMS/openapi.json UserCaseProgress; current_question fields are stripped before rendering (spec 25)
export type CmsUserCaseProgressDto = {
  user_uuid: string;
  case_uuid: string;
  status: CaseProgressStatus;
  started_at: string | null;
  completed_at: string | null;
  deadline: string | null;
  current_question_uuid?: string | null;
  current_question?: unknown;
  case?: CmsUserCaseProgressCaseDto | null;
};

// Fetch CMS accounts with optional company and department server filters, normalizing null to [] (spec 24, 27)
export async function getCmsUsers(
  filters: CmsUserListFilters = {},
  token?: string,
): Promise<CmsUserDto[]> {
  const params = new URLSearchParams();
  const companyUuid = filters.companyUuid?.trim();
  const departmentUuid = filters.departmentUuid?.trim();

  if (companyUuid) {
    params.set('company_uuid', companyUuid);
  }
  if (departmentUuid) {
    params.set('department_uuid', departmentUuid);
  }

  const queryString = params.toString();
  const path = queryString ? `/api/cms/users?${queryString}` : '/api/cms/users';

  const response = await apiRequest<CmsUserDto[] | null>(path, {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Fetch user-department memberships (all visible or scoped to one user), normalizing null to [] (spec 24, 25)
export async function getCmsUserDepartments(
  userId?: string,
  token?: string,
): Promise<CmsUserDepartmentDto[]> {
  const trimmedUserId = userId?.trim();
  const query = trimmedUserId ? `?user_uuid=${encodeURIComponent(trimmedUserId)}` : '';
  const response = await apiRequest<CmsUserDepartmentDto[] | null>(
    `/api/cms/user-departments${query}`,
    {
      method: 'GET',
      token,
    },
  );
  return Array.isArray(response) ? response : [];
}

// Fetch a single CMS account by UUID for the Account View screen (spec 25)
export async function getCmsUserById(userId: string, token?: string): Promise<CmsUserDto> {
  return apiRequest<CmsUserDto>(`/api/cms/users/${encodeURIComponent(userId)}`, {
    method: 'GET',
    token,
  });
}

// Fetch a user's case progress entries, normalizing null to [] (spec 25)
export async function getCmsUserCaseProgress(
  userId: string,
  token?: string,
): Promise<CmsUserCaseProgressDto[]> {
  const response = await apiRequest<CmsUserCaseProgressDto[] | null>(
    `/api/cms/user-case-progress?user_uuid=${encodeURIComponent(userId)}`,
    {
      method: 'GET',
      token,
    },
  );
  return Array.isArray(response) ? response : [];
}
