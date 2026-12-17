import { ApiError, apiRequest } from './apiClient';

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

export type CmsModuleInput = {
  department_uuid: string;
  title: string | null;
  description: string | null;
  estimated_study_time: number | null;
  certificate_enabled: boolean;
};

export type CmsModuleUpdateInput = CmsModuleInput & {
  issue_existing_certificates: boolean;
};

export const UNTITLED_MODULE_LABEL = 'Naamloze module';
export const UNNAMED_DEPARTMENT_LABEL = 'Naamloze afdeling';

export async function getModules(): Promise<CmsModuleDto[]> {
  const response = await apiRequest<CmsModuleDto[] | null>('/api/cms/modules', {
    method: 'GET',
  });

  return Array.isArray(response) ? response : [];
}

export async function getModuleById(moduleId: string): Promise<CmsModuleDto> {
  return apiRequest<CmsModuleDto>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, {
    method: 'GET',
  });
}

// Fetch existing company departments, optionally scoped to one company UUID, normalizing null to [] (spec 22, 24, 27)
export async function getDepartments(companyUuid?: string): Promise<CmsDepartmentDto[]> {
  const trimmedCompanyId = companyUuid?.trim() ?? '';
  const query = trimmedCompanyId
    ? `?company_uuid=${encodeURIComponent(trimmedCompanyId)}`
    : '';
  const response = await apiRequest<CmsDepartmentDto[] | null>(
    `/api/cms/company-departments${query}`,
    {
      method: 'GET',
    },
  );
  return Array.isArray(response) ? response : [];
}

export async function createModule(payload: CmsModuleInput): Promise<CmsModuleDto> {
  return apiRequest<CmsModuleDto>('/api/cms/modules', {
    method: 'POST',
    body: payload,
  });
}

export async function updateModule(
  moduleId: string,
  payload: CmsModuleUpdateInput,
): Promise<CmsModuleDto> {
  return apiRequest<CmsModuleDto>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deleteModule(moduleId: string): Promise<void> {
  await apiRequest<void>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, {
    method: 'DELETE',
  });
}

// Return a trimmed department name or literal Dutch fallback when missing or blank (spec 22)
export function getDepartmentDisplayName(department: Pick<CmsDepartmentDto, 'name'>): string {
  const trimmedName = department.name?.trim() ?? '';
  return trimmedName.length > 0 ? trimmedName : UNNAMED_DEPARTMENT_LABEL;
}

// Extract unique departments from loaded modules as a fallback when GET /api/cms/company-departments returns 403 (spec 22)
export function extractDepartmentsFromModules(modules: CmsModuleDto[]): CmsDepartmentDto[] {
  const byId = new Map<string, CmsDepartmentDto>();

  for (const module of modules) {
    const departmentId = module.department_uuid.trim();
    if (departmentId.length === 0 || byId.has(departmentId)) {
      continue;
    }

    if (module.department) {
      byId.set(departmentId, module.department);
    } else {
      byId.set(departmentId, {
        uuid: departmentId,
        name: null,
        description: null,
        company_uuid: '',
      });
    }
  }

  return Array.from(byId.values());
}

// Detect HTTP 403 Forbidden errors so screens can gracefully fall back when a resource is restricted (spec 22, 25, 27)
export function isForbiddenError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403;
}

// Detect HTTP 404 Not Found errors for detail screens (spec 25, 27)
export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}

// Map module form API errors into short, literal Dutch messages (spec 22)
export function mapModuleFormError(err: unknown, context: 'load' | 'save'): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return err.message;
    }
    if (err.status === 401) {
      return 'Je sessie is verlopen. Log opnieuw in.';
    }
    if (err.status === 403) {
      return 'Je hebt geen rechten om deze actie uit te voeren.';
    }
    if (err.status === 404) {
      return 'Deze module kon niet worden gevonden.';
    }
    if (err.status === 409) {
      return 'Deze module kan op dit moment niet worden opgeslagen. Probeer het opnieuw.';
    }
    if (err.status === 422) {
      return 'Controleer de ingevulde gegevens.';
    }
    if (err.detail) {
      return err.detail;
    }
  }

  return context === 'load'
    ? 'De gegevens kunnen niet worden geladen.'
    : 'De module kon niet worden opgeslagen. Probeer het opnieuw.';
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
