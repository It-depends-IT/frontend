import { ApiError, apiRequest } from './apiClient';
import { CmsCaseDto, CmsCaseType, CmsTheoryDto } from './dashboardService';
import { CmsModuleDto } from './moduleService';

export type { CmsCaseType };
export type CmsModuleTab = 'casussen' | 'theorie' | 'eindtoets';
export type CmsItemStatus = 'published' | 'draft' | 'archived';

export type CmsModuleCaseDto = CmsCaseDto & {
  background_text?: string | null;
  estimated_study_time?: number | null;
  start_question_uuid?: string | null;
  category?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean | null;
  archived?: boolean | null;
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

export type CmsModuleTheoryDto = CmsTheoryDto & {
  estimated_study_time?: number | null;
  status?: string | null;
  publish_status?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean | null;
  archived?: boolean | null;
};

export type CmsModuleItem = {
  uuid: string;
  moduleUuid: string;
  title: string;
  description: string | null;
  tab: CmsModuleTab;
  categoryLabel: string | null;
  estimatedStudyTime: number | null;
  status: CmsItemStatus;
  sortIndex: number;
};

export type CmsModuleContent = {
  moduleId: string;
  moduleTitle: string;
  items: CmsModuleItem[];
};

type SoftDeleteStatusFields = {
  uuid?: string;
  status?: string | null;
  publish_status?: string | null;
  start_question_uuid?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean | null;
  archived?: boolean | null;
};

export type CmsCaseLocalState = {
  status?: 'draft' | 'published';
  version?: number;
  category?: 'INWERKEN' | 'VERDIEPING' | null;
};

// TEMPORARY FALLBACK: client-side status/version/category overlay until backend Case DTO persists
// status, version, and category. Server values always take precedence; remove once backend supports them.
const CASE_LOCAL_STATE_STORAGE_KEY = 'umcg_cms_case_local_state';

// Read client-side fallback status/version/category overrides used while live Case DTO omits status & version
function readAllCaseLocalState(): Record<string, CmsCaseLocalState> {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(CASE_LOCAL_STATE_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, CmsCaseLocalState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Get recorded local CMS state for a case UUID (always overridden by explicit server fields when present)
export function getCmsCaseLocalState(caseId?: string | null): CmsCaseLocalState | null {
  if (!caseId) {
    return null;
  }
  const all = readAllCaseLocalState();
  return all[caseId] ?? null;
}

// Record local CMS status/version/category for a case UUID so Concept & v2 copies never flip to Published on reload
export function setCmsCaseLocalState(caseId: string, patch: CmsCaseLocalState): void {
  if (!caseId || typeof window === 'undefined') {
    return;
  }
  try {
    const all = readAllCaseLocalState();
    all[caseId] = { ...all[caseId], ...patch };
    window.localStorage.setItem(CASE_LOCAL_STATE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore restricted storage or quota errors so CMS flows stay uninterrupted
  }
}

// Resolve publication status from soft-delete flags, explicit status strings, local CMS state, or start_question_uuid === null (spec 20, 22, 23)
export function resolveCmsItemStatus(item: SoftDeleteStatusFields): CmsItemStatus {
  const hasDeletedTimestamp =
    typeof item.deleted_at === 'string' && item.deleted_at.trim().length > 0;

  if (item.is_deleted === true || item.archived === true || hasDeletedTimestamp) {
    return 'archived';
  }

  const rawStatus = (item.publish_status ?? item.status ?? '').trim().toUpperCase();
  if (rawStatus === 'ARCHIVED' || rawStatus === 'GEARCHIVEERD' || rawStatus === 'DELETED') {
    return 'archived';
  }
  if (rawStatus === 'DRAFT' || rawStatus === 'CONCEPT') {
    return 'draft';
  }
  if (rawStatus === 'PUBLISHED' || rawStatus === 'GEPUBLICEERD') {
    return 'published';
  }

  // While backend Case DTO omits status, honor recorded CMS status (e.g., Concept with steps or cloned v2 draft)
  const localState = getCmsCaseLocalState(item.uuid);
  if (localState?.status === 'draft' || localState?.status === 'published') {
    return localState.status;
  }

  // Spec 22: while Case omits a status field, newly created cases (start_question_uuid === null) are Concept.
  if (item.start_question_uuid === null) {
    return 'draft';
  }

  return 'published';
}

// Map optional API category values to Dutch labels; return null when omitted so no category is guessed (spec 20)
export function formatCaseCategory(category?: string | null): string | null {
  const trimmed = category?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }

  const normalized = trimmed.toUpperCase();
  if (normalized === 'INWERKEN') {
    return 'Inwerken';
  }
  if (normalized === 'VERDIEPING') {
    return 'Verdieping';
  }
  return trimmed;
}

// Parse optional ?tab= query parameter into a valid module tab, defaulting to casussen (spec 20)
export function parseTabQueryParam(value: string | null): CmsModuleTab {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'theorie') {
    return 'theorie';
  }
  if (normalized === 'eindtoets') {
    return 'eindtoets';
  }
  return 'casussen';
}

// Parse optional ?status= query parameter into an internal status bucket, defaulting to published (spec 20)
export function parseStatusQueryParam(value: string | null): CmsItemStatus {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'concept' || normalized === 'draft') {
    return 'draft';
  }
  if (normalized === 'gearchiveerd' || normalized === 'archived') {
    return 'archived';
  }
  return 'published';
}

// Return a finite sort index so undated/unordered records stay at the end when sorting ascending
function normalizeSortIndex(sortIndex?: number): number {
  return typeof sortIndex === 'number' && Number.isFinite(sortIndex)
    ? sortIndex
    : Number.MAX_SAFE_INTEGER;
}

// Return a positive numeric study time in minutes, or null when missing or invalid
function normalizeStudyTime(value?: number | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

// Convert a CMS case or final test DTO into a unified module list item (spec 20)
function mapCaseDtoToItem(item: CmsModuleCaseDto): CmsModuleItem {
  const tab: CmsModuleTab = item.type === 'TEST' ? 'eindtoets' : 'casussen';
  const fallbackTitle = tab === 'eindtoets' ? 'Naamloze eindtoets' : 'Naamloze casus';
  const trimmedName = item.name?.trim() ?? '';
  const trimmedDescription = item.description?.trim() ?? '';

  return {
    uuid: item.uuid,
    moduleUuid: item.module_uuid,
    title: trimmedName.length > 0 ? trimmedName : fallbackTitle,
    description: trimmedDescription.length > 0 ? trimmedDescription : null,
    tab,
    categoryLabel: formatCaseCategory(item.category),
    estimatedStudyTime: normalizeStudyTime(item.estimated_study_time),
    status: resolveCmsItemStatus(item),
    sortIndex: normalizeSortIndex(item.sort_index),
  };
}

// Convert a CMS theory DTO into a unified module list item (spec 20)
function mapTheoryDtoToItem(item: CmsModuleTheoryDto): CmsModuleItem {
  const trimmedName = item.name?.trim() ?? '';
  const trimmedDescription = item.description?.trim() ?? '';

  return {
    uuid: item.uuid,
    moduleUuid: item.module_uuid,
    title: trimmedName.length > 0 ? trimmedName : 'Naamloze theorie',
    description: trimmedDescription.length > 0 ? trimmedDescription : null,
    tab: 'theorie',
    categoryLabel: null,
    estimatedStudyTime: normalizeStudyTime(item.estimated_study_time),
    status: resolveCmsItemStatus(item),
    sortIndex: normalizeSortIndex(item.sort_index),
  };
}

// Filter module items by active tab, publication status, and optional case-insensitive search query (spec 20)
export function filterCmsModuleItems(
  items: CmsModuleItem[],
  tab: CmsModuleTab,
  status: CmsItemStatus,
  searchQuery: string,
): CmsModuleItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (item.tab !== tab || item.status !== status) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }

    const titleMatches = item.title.toLowerCase().includes(normalizedQuery);
    const descriptionMatches = (item.description ?? '').toLowerCase().includes(normalizedQuery);
    const categoryMatches = (item.categoryLabel ?? '').toLowerCase().includes(normalizedQuery);
    return titleMatches || descriptionMatches || categoryMatches;
  });
}

// Check whether an API error represents a missing resource (HTTP 404) so the screen can show a direct back action (spec 20)
export function isNotFoundError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404;
}

// Fetch a single CMS module's metadata by ID (spec 20)
export async function getCmsModule(token: string, moduleId: string): Promise<CmsModuleDto> {
  return apiRequest<CmsModuleDto>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, {
    method: 'GET',
    token,
  });
}

// Fetch all CMS cases and final tests, normalizing a null API response to an empty array (spec 20)
export async function listCmsCases(token: string): Promise<CmsModuleCaseDto[]> {
  const response = await apiRequest<CmsModuleCaseDto[] | null>('/api/cms/cases', {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
}

// Fetch all CMS theories, normalizing a null API response to an empty array (spec 20)
export async function listCmsTheories(token: string): Promise<CmsModuleTheoryDto[]> {
  const response = await apiRequest<CmsModuleTheoryDto[] | null>('/api/cms/theories', {
    method: 'GET',
    token,
  });
  return Array.isArray(response) ? response : [];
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

  const moduleCases = allCases
    .filter((item) => item.module_uuid === moduleId)
    .map(mapCaseDtoToItem);
  const moduleTheories = allTheories
    .filter((item) => item.module_uuid === moduleId)
    .map(mapTheoryDtoToItem);

  // Spec 20: order items by sort_index ascending while keeping stable order on equal indices.
  const items = [...moduleCases, ...moduleTheories].sort(
    (left, right) => left.sortIndex - right.sortIndex,
  );

  const moduleTitle = moduleData.title?.trim() ?? '';

  return {
    moduleId,
    moduleTitle,
    items,
  };
}

// Compute the next available integer sort_index for a new case or concept copy inside a module (spec 22)
export function computeNextCaseSortIndex(
  cases: Pick<CmsModuleCaseDto, 'module_uuid' | 'sort_index'>[],
  moduleId: string,
): number {
  let maxIndex: number | null = null;

  for (const item of cases) {
    if (item.module_uuid !== moduleId) {
      continue;
    }
    if (typeof item.sort_index === 'number' && Number.isFinite(item.sort_index)) {
      maxIndex = maxIndex === null ? item.sort_index : Math.max(maxIndex, item.sort_index);
    }
  }

  return maxIndex === null ? 0 : maxIndex + 1;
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
