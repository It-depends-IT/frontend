import { apiRequest } from './apiClient';

export type CmsDepartmentDto = {
  uuid: string;
  name: string | null;
  description: string | null;
  company_uuid: string;
};

export type CmsModuleDto = {
  uuid: string;
  department_uuid: string;
  department?: CmsDepartmentDto | null;
  title: string | null;
  description: string | null;
  estimated_study_time: number | null;
  certificate_enabled: boolean;
};

export const UNTITLED_MODULE_LABEL = 'Naamloze module';

// Fetch all CMS modules for the current user, normalizing a null API body to an empty array (spec 19)
export async function getModules(token?: string): Promise<CmsModuleDto[]> {
  const response = await apiRequest<CmsModuleDto[] | null>('/api/cms/modules', {
    method: 'GET',
    token,
  });

  // Spec 19: preserve the exact order returned by GET /api/cms/modules without client-side re-sorting.
  return Array.isArray(response) ? response : [];
}

// Delete a module by UUID via the CMS API (spec 19)
export async function deleteModule(moduleId: string, token?: string): Promise<void> {
  await apiRequest<void>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, {
    method: 'DELETE',
    token,
  });
}

// Return a trimmed module title or a literal Dutch fallback when title is null or blank (spec 19)
export function getModuleDisplayTitle(module: Pick<CmsModuleDto, 'title'>): string {
  const trimmedTitle = module.title?.trim() ?? '';
  return trimmedTitle.length > 0 ? trimmedTitle : UNTITLED_MODULE_LABEL;
}

// Return the trimmed department name if present, or null when missing or blank
export function getModuleDepartmentName(module: Pick<CmsModuleDto, 'department'>): string | null {
  const trimmedName = module.department?.name?.trim() ?? '';
  return trimmedName.length > 0 ? trimmedName : null;
}

// Show department labels in the module list only when loaded modules span multiple departments (spec 19)
export function hasMultipleDepartments(modules: Pick<CmsModuleDto, 'department_uuid'>[]): boolean {
  const uniqueDepartmentIds = new Set<string>();

  for (const module of modules) {
    const departmentId = module.department_uuid.trim();
    if (departmentId.length > 0) {
      uniqueDepartmentIds.add(departmentId);
    }
  }

  return uniqueDepartmentIds.size > 1;
}

// Filter modules client-side by title, and also by department name when multiple departments are visible (spec 19)
export function filterModules(
  modules: CmsModuleDto[],
  query: string,
  includeDepartment: boolean,
): CmsModuleDto[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery.length === 0) {
    return modules;
  }

  return modules.filter((module) => {
    const titleMatches = getModuleDisplayTitle(module).toLowerCase().includes(normalizedQuery);
    if (titleMatches) {
      return true;
    }

    if (!includeDepartment) {
      return false;
    }

    const departmentName = getModuleDepartmentName(module);
    return departmentName !== null && departmentName.toLowerCase().includes(normalizedQuery);
  });
}
