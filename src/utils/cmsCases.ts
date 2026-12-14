import { CmsCaseDto, CmsCaseType, CmsTheoryDto } from '../services/dashboardService';
import { CmsCaseLocalState, getCmsCaseLocalState } from './caseLocalStateStorage';

export type { CmsCaseType };
export type CmsModuleTab = 'casussen' | 'theorie' | 'eindtoets';
export type CmsItemStatus = 'published' | 'draft' | 'archived';

export type CmsCasesTabConfig = {
  key: CmsModuleTab;
  label: string;
  searchPlaceholder: string;
  addButtonLabel: string;
  emptyLabel: string;
};

export const CMS_CASES_TAB_CONFIGS: readonly CmsCasesTabConfig[] = [
  {
    key: 'casussen',
    label: 'Casussen',
    searchPlaceholder: 'Zoek Casus...',
    addButtonLabel: 'Casus toevoegen',
    emptyLabel: 'casussen',
  },
  {
    key: 'theorie',
    label: 'Theorie',
    searchPlaceholder: 'Zoek Theorie...',
    addButtonLabel: 'Theorie toevoegen',
    emptyLabel: 'theorie-onderdelen',
  },
  {
    key: 'eindtoets',
    label: 'Eindtoets',
    searchPlaceholder: 'Zoek Eindtoets...',
    addButtonLabel: 'Eindtoets toevoegen',
    emptyLabel: 'eindtoetsen',
  },
];

export const CMS_CASES_STATUS_OPTIONS: ReadonlyArray<{ key: CmsItemStatus; label: string }> = [
  { key: 'published', label: 'Gepubliceerd' },
  { key: 'draft', label: 'Concept' },
  { key: 'archived', label: 'Gearchiveerd' },
];

export type CmsModuleCaseDto = CmsCaseDto & {
  background_text?: string | null;
  estimated_study_time?: number | null;
  start_question_uuid?: string | null;
  category?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean | null;
  archived?: boolean | null;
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

type SoftDeleteStatusFields = {
  uuid?: string;
  status?: string | null;
  publish_status?: string | null;
  start_question_uuid?: string | null;
  deleted_at?: string | null;
  is_deleted?: boolean | null;
  archived?: boolean | null;
};

// Trim optional string fields and normalize blank text to null
function trimOrNull(value?: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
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

// Resolve publication status from soft-delete flags, explicit status strings, local CMS state, or start_question_uuid === null (spec 20, 22, 23).
// Pass pre-read localState (or null for theories) during batch mapping to avoid repeated localStorage reads.
export function resolveCmsItemStatus(
  item: SoftDeleteStatusFields,
  localStateOverride?: CmsCaseLocalState | null,
): CmsItemStatus {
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
  const localState =
    localStateOverride === undefined ? getCmsCaseLocalState(item.uuid) : localStateOverride;
  if (localState?.status === 'draft' || localState?.status === 'published') {
    return localState.status;
  }

  // Spec 22: while Case omits a status field, newly created cases (start_question_uuid === null) are Concept.
  if (item.start_question_uuid === null) {
    return 'draft';
  }

  return 'published';
}

// Return the Dutch badge label and CSS modifier class for a CMS item's publication status (spec 21, 23)
export function getCmsStatusBadgeConfig(status: CmsItemStatus): {
  label: string;
  className: string;
} {
  if (status === 'published') {
    return { label: 'Gepubliceerd', className: 'cms-editor-badge cms-editor-badge--published' };
  }
  if (status === 'archived') {
    return { label: 'Gearchiveerd', className: 'cms-editor-badge cms-editor-badge--archived' };
  }
  return { label: 'Concept', className: 'cms-editor-badge cms-editor-badge--draft' };
}

// Normalize a raw optional category string into INWERKEN / VERDIEPING / null for CMS forms and local state
export function normalizeCaseCategoryCode(
  category?: string | null,
): 'INWERKEN' | 'VERDIEPING' | null {
  const normalized = category?.trim().toUpperCase();
  if (normalized === 'INWERKEN') {
    return 'INWERKEN';
  }
  if (normalized === 'VERDIEPING') {
    return 'VERDIEPING';
  }
  return null;
}

// Map optional API category values to Dutch labels; return null when omitted so no category is guessed (spec 20)
export function formatCaseCategory(category?: string | null): string | null {
  const trimmed = trimOrNull(category);
  if (!trimmed) {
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

// Convert a CMS case or final test DTO into a unified module list item, honoring server category before local fallback (spec 20)
export function mapCaseDtoToItem(
  item: CmsModuleCaseDto,
  localState?: CmsCaseLocalState | null,
): CmsModuleItem {
  const tab: CmsModuleTab = item.type === 'TEST' ? 'eindtoets' : 'casussen';
  const fallbackTitle = tab === 'eindtoets' ? 'Naamloze eindtoets' : 'Naamloze casus';
  const resolvedLocalState =
    localState === undefined ? getCmsCaseLocalState(item.uuid) : localState;

  return {
    uuid: item.uuid,
    moduleUuid: item.module_uuid,
    title: trimOrNull(item.name) ?? fallbackTitle,
    description: trimOrNull(item.description),
    tab,
    categoryLabel: formatCaseCategory(item.category ?? resolvedLocalState?.category),
    estimatedStudyTime: normalizeStudyTime(item.estimated_study_time),
    status: resolveCmsItemStatus(item, resolvedLocalState),
    sortIndex: normalizeSortIndex(item.sort_index),
  };
}

// Convert a CMS theory DTO into a unified module list item without reading case localStorage (spec 20)
export function mapTheoryDtoToItem(item: CmsModuleTheoryDto): CmsModuleItem {
  return {
    uuid: item.uuid,
    moduleUuid: item.module_uuid,
    title: trimOrNull(item.name) ?? 'Naamloze theorie',
    description: trimOrNull(item.description),
    tab: 'theorie',
    categoryLabel: null,
    estimatedStudyTime: normalizeStudyTime(item.estimated_study_time),
    status: resolveCmsItemStatus(item, null),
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
