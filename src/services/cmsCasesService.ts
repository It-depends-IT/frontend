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

async function listCmsCollection<T>(path: string): Promise<T[]> {
  const response = await apiRequest<T[] | null>(path, {
    method: 'GET',
  });
  return Array.isArray(response) ? response : [];
}

export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}

export async function getCmsModule(moduleId: string): Promise<CmsModuleDto> {
  return getModuleById(moduleId);
}

export async function listCmsCases(): Promise<CmsModuleCaseDto[]> {
  return listCmsCollection<CmsModuleCaseDto>('/api/cms/cases');
}

export async function listCmsTheories(): Promise<CmsModuleTheoryDto[]> {
  return listCmsCollection<CmsModuleTheoryDto>('/api/cms/theories');
}

export async function getCmsModuleContent(moduleId: string): Promise<CmsModuleContent> {
  const [moduleData, allCases, allTheories] = await Promise.all([
    getCmsModule(moduleId),
    listCmsCases(),
    listCmsTheories(),
  ]);

  const localCaseStates = readAllCmsCaseLocalState();

  const moduleCases = allCases
    .filter((item) => item.module_uuid === moduleId)
    .map((item) => mapCaseDtoToItem(item, localCaseStates[item.uuid] ?? null));
  const moduleTheories = allTheories
    .filter((item) => item.module_uuid === moduleId)
    .map(mapTheoryDtoToItem);

  const items = [...moduleCases, ...moduleTheories].sort(
    (left, right) => left.sortIndex - right.sortIndex,
  );

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    items,
  };
}

export async function getCmsCaseById(caseId: string): Promise<CmsModuleCaseDto> {
  return apiRequest<CmsModuleCaseDto>(`/api/cms/cases/${encodeURIComponent(caseId)}`, {
    method: 'GET',
  });
}

export async function loadCmsCaseCreateContext(moduleId: string): Promise<CmsCaseCreateContext> {
  const [moduleData, allCases] = await Promise.all([
    getCmsModule(moduleId),
    listCmsCases(),
  ]);

  return {
    moduleId,
    moduleTitle: moduleData.title?.trim() ?? '',
    nextSortIndex: computeNextCaseSortIndex(allCases, moduleId),
  };
}

export async function loadCmsCaseEditContext(
  moduleId: string,
  caseId: string,
): Promise<CmsCaseEditContext> {
  const [moduleData, caseData, allCases] = await Promise.all([
    getCmsModule(moduleId),
    getCmsCaseById(caseId),
    listCmsCases(),
  ]);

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

export async function createCmsCase(payload: CmsCaseInput): Promise<CmsModuleCaseDto> {
  const created = await apiRequest<CmsModuleCaseDto>('/api/cms/cases', {
    method: 'POST',
    body: payload,
  });
  if (created?.uuid && payload.start_question_uuid === null) {
    setCmsCaseLocalState(created.uuid, { status: 'draft' });
  }
  return created;
}

export async function updateCmsCase(
  caseId: string,
  payload: CmsCaseInput,
): Promise<CmsModuleCaseDto> {
  return apiRequest<CmsModuleCaseDto>(`/api/cms/cases/${encodeURIComponent(caseId)}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function archiveCmsItem(
  item: Pick<CmsModuleItem, 'uuid' | 'tab'>,
): Promise<void> {
  const resource = item.tab === 'theorie' ? 'theories' : 'cases';
  await apiRequest<void>(`/api/cms/${resource}/${encodeURIComponent(item.uuid)}`, {
    method: 'DELETE',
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
