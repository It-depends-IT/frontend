import { apiRequest } from './apiClient';
import { PermissionAccess, PermissionResource } from './authService';

export type CmsRoleType = 'GENERAL_ADMIN' | 'COMPANY_ADMIN' | 'CUSTOM';

export type CmsRolePermissionItem = {
  resource: PermissionResource;
  access: PermissionAccess;
};

export type CmsRoleDto = {
  uuid: string;
  company_uuid: string | null;
  name: string;
  description: string | null;
  type: CmsRoleType;
  is_default: boolean;
  permissions?: CmsRolePermissionItem[] | null;
  created_at: string;
  updated_at: string;
};

// Fetch roles assigned to a specific user in their organization, normalizing null to [] (spec 25)
export async function getCmsUserRoles(
  companyId: string,
  userId: string,
  token?: string,
): Promise<CmsRoleDto[]> {
  const path = `/api/auth/companies/${encodeURIComponent(companyId)}/users/${encodeURIComponent(userId)}/roles`;
  const response = await apiRequest<CmsRoleDto[] | null>(path, {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Fetch built-in and custom roles for an organization, normalizing null to [] (spec 27)
export async function getCmsCompanyRoles(
  companyId: string,
  token?: string,
): Promise<CmsRoleDto[]> {
  const path = `/api/auth/companies/${encodeURIComponent(companyId)}/roles`;
  const response = await apiRequest<CmsRoleDto[] | null>(path, {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}
