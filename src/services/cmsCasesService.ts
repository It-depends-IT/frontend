import { ApiError, apiRequest } from './apiClient';
import { CmsModuleDto, getModuleById } from './moduleService';
import {
  CmsCaseLocalState,
  getCmsCaseLocalState,
  readAllCmsCaseLocalState,
  removeCmsCaseLocalState,
  setCmsCaseLocalState,
} from '../utils/caseLocalStateStorage';
import {
  CmsCaseType,
  CmsItemStatus,
  CmsModuleCaseDto,
  CmsModuleItem,
  CmsModuleTab,
  CmsModuleTheoryDto,
  computeNextCaseSortIndex,
  filterCmsModuleItems,
  formatCaseCategory,
  mapCaseDtoToItem,
  mapTheoryDtoToItem,
  parseStatusQueryParam,
  parseTabQueryParam,
  resolveCmsItemStatus,
} from '../utils/cmsCases';

// Re-export shared types and helpers so callers in other CMS features keep working without churn
export type {
  CmsCaseLocalState,
  CmsCaseType,
  CmsItemStatus,
  CmsModuleCaseDto,
  CmsModuleItem,
  CmsModuleTab,
  CmsModuleTheoryDto,
};
export {
  computeNextCaseSortIndex,
  filterCmsModuleItems,
  formatCaseCategory,
  getCmsCaseLocalState,
  parseStatusQueryParam,
  parseTabQueryParam,
  removeCmsCaseLocalState,
  resolveCmsItemStatus,
  setCmsCaseLocalState,
};

export type CmsCaseInput = {
  module_uuid: string;
  type: CmsCaseType;
  sort_index: number;
  name: string | null;
  description: string | null;
  background_text: string | null;
  estimated_study_time: number | null;
  start_question_uuid: string | null;
};

export type CmsCaseCreateContext = {
  moduleId: string;
  moduleTitle: string;
  nextSortIndex: number;
};

export type CmsCaseEditContext = CmsCaseCreateContext & {
  caseData: CmsModuleCaseDto;
  caseStatus: CmsItemStatus;
};

export type CmsModuleContent = {
  moduleId: string;
  moduleTitle: string;
  items: CmsModuleItem[];
};

// Fetch a CMS list endpoint and normalize a null API response to an empty array (spec 20)
async function listCmsCollection<T>(path: string, token: string): Promise<T[]> {
  const response = await apiRequest<T[] | null>(path, {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Check whether an API error represents a missing resource (HTTP 404) so the screen can show a direct back action (spec 20)
export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}

// Fetch a single CMS module's metadata by ID via moduleService to avoid duplicating the endpoint (spec 20)
export async function getCmsModule(token: string, moduleId: string): Promise<CmsModuleDto> {
  return getModuleById(moduleId, token);
}

// Fetch all CMS cases and final tests (spec 20)
export async function listCmsCases(token: string): Promise<CmsModuleCaseDto[]> {
  return listCmsCollection<CmsModuleCaseDto>('/api/cms/cases', token);
}

// Fetch all CMS theories (spec 20)
export async function listCmsTheories(token: string): Promise<CmsModuleTheoryDto[]> {
  return listCmsCollection<CmsModuleTheoryDto>('/api/cms/theories', token);
}

// Load module metadata, cases, final tests, and theories in parallel and filter them to one module (spec 20)
export async function getCmsModuleContent(
  token: string,
  moduleId: string,
): Promise<CmsModuleContent> {
  const [moduleData, allCases, allTheories] = await Promise.all([
    getCmsModule(token, moduleId),
    listCmsCases(token),
    listCmsTheories(token),
  ]);

  // Read client-side fallback overrides once per load instead of parsing localStorage on every item
  const localCaseStates = readAllCmsCaseLocalState();

  const moduleCases = allCases
    .filter((item) => item.module_uuid === moduleId)
    .map((item) => mapCaseDtoToItem(item, localCaseStates[item.uuid] ?? null));
  const moduleTheories = allTheories
    .filter((item) => item.module_uuid === moduleId)
    .map(mapTheoryDtoToItem);

  // Spec 20: order items by sort_index ascending while keeping stable order on equal indices.
  const items = [...moduleCases, ...moduleTheories].sort(
    (left, right) => left.sortIndex - right.sortIndex,
  );

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    items,
  };
}

// Fetch a single CMS case by UUID for editing (spec 22)
export async function getCmsCaseById(token: string, caseId: string): Promise<CmsModuleCaseDto> {
  return apiRequest<CmsModuleCaseDto>(`/api/cms/cases/${encodeURIComponent(caseId)}`, {
    method: 'GET',
    token,
  });
}

// Load module metadata and next sort_index in parallel before creating a case (spec 22)
export async function loadCmsCaseCreateContext(
  token: string,
  moduleId: string,
): Promise<CmsCaseCreateContext> {
  const [moduleData, allCases] = await Promise.all([
    getCmsModule(token, moduleId),
    listCmsCases(token),
  ]);

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    nextSortIndex: computeNextCaseSortIndex(allCases, moduleId),
  };
}

// Load module metadata, target case, and next sort_index in parallel for editing a case (spec 22)
export async function loadCmsCaseEditContext(
  token: string,
  moduleId: string,
  caseId: string,
): Promise<CmsCaseEditContext> {
  const [moduleData, caseData, allCases] = await Promise.all([
    getCmsModule(token, moduleId),
    getCmsCaseById(token, caseId),
    listCmsCases(token),
  ]);

  // Spec 22: treat a case belonging to a different module as 404 for this module route.
  if (caseData.module_uuid !== moduleId) {
    throw new ApiError(404, 'Not Found');
  }

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    nextSortIndex: computeNextCaseSortIndex(allCases, moduleId),
    caseData,
    caseStatus: resolveCmsItemStatus(caseData),
  };
}

// Create a new CMS case or Concept copy via POST /api/cms/cases (spec 22)
export async function createCmsCase(
  token: string,
  payload: CmsCaseInput,
): Promise<CmsModuleCaseDto> {
  const created = await apiRequest<CmsModuleCaseDto>('/api/cms/cases', {
    method: 'POST',
    body: payload,
    token,
  });
  // Persist draft status locally when creating a new Concept case so adding questions later does not flip it to Published
  if (created?.uuid && payload.start_question_uuid === null) {
    setCmsCaseLocalState(created.uuid, { status: 'draft' });
  }
  return created;
}

// Update an existing Concept case in place via PUT /api/cms/cases/{id} (spec 22)
export async function updateCmsCase(
  token: string,
  caseId: string,
  payload: CmsCaseInput,
): Promise<CmsModuleCaseDto> {
  return apiRequest<CmsModuleCaseDto>(`/api/cms/cases/${encodeURIComponent(caseId)}`, {
    method: 'PUT',
    body: payload,
    token,
  });
}

// Soft-delete (archive) a CMS case, final test, or theory item so it moves to Gearchiveerd (spec 20)
export async function archiveCmsItem(
  token: string,
  item: Pick<CmsModuleItem, 'uuid' | 'tab'>,
): Promise<void> {
  const resource = item.tab === 'theorie' ? 'theories' : 'cases';
  await apiRequest<void>(`/api/cms/${resource}/${encodeURIComponent(item.uuid)}`, {
    method: 'DELETE',
    token,
  });
  if (item.tab !== 'theorie') {
    removeCmsCaseLocalState(item.uuid);
  }
}

// Map API and network errors into short, literal Dutch error messages (spec 20)
export function mapCmsCasesError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return err.message;
    }
    if (err.status === 401) {
      return 'Je sessie is verlopen. Log opnieuw in.';
    }
    if (err.status === 403) {
      return 'Je hebt geen toegang tot deze module.';
    }
    if (err.status === 404) {
      return 'Deze module kon niet worden gevonden.';
    }
    if (err.status === 409) {
      return 'Deze actie kan op dit moment niet worden uitgevoerd. Probeer het opnieuw.';
    }
    return err.detail || err.message || 'Er is een onbekende fout opgetreden.';
  }
  return 'Er is een onbekende fout opgetreden. Probeer het opnieuw.';
}
