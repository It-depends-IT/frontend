import {
  computeDashboardCounts,
  DashboardCounts,
  DashboardItem,
  DashboardModuleSummary,
  DashboardRecentItem,
  DashboardStatusBucket,
  getMostRecentItems,
  MAX_RECENT_ITEMS,
  sortRecentItems,
} from '../utils/dashboard';
import { apiRequest } from './apiClient';
import { CmsModuleDto, getModuleDisplayTitle } from './moduleService';

export type {
  DashboardContentType,
  DashboardCounts,
  DashboardItem,
  DashboardModuleSummary,
  DashboardRecentItem,
  DashboardStatusBucket,
  DashboardStatusParam,
} from '../utils/dashboard';
export { computeDashboardCounts, getMostRecentItems, MAX_RECENT_ITEMS, sortRecentItems };

export type DashboardResponse = {
  modules: DashboardModuleSummary[];
  items: DashboardItem[];
  counts: DashboardCounts;
  recentItems: DashboardRecentItem[];
};

export type CmsCaseType = 'CASE' | 'TEST';

export type CmsCaseDto = {
  uuid: string;
  module_uuid: string;
  name?: string | null;
  description?: string | null;
  type?: CmsCaseType;
  sort_index?: number;
  status?: string | null;
  publish_status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  changed_at?: string | null;
};

export type CmsTheoryDto = {
  uuid: string;
  module_uuid: string;
  name?: string | null;
  description?: string | null;
  sort_index?: number;
  status?: string | null;
  publish_status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  changed_at?: string | null;
};

// Normalize Go nullable JSON slices (null for empty lists) into a safe array.
function toArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : [];
}

// Map CMS publication status strings (PUBLISHED, CONCEPT, ARCHIVED) to dashboard buckets.
function resolveStatusBucket(
  item: { status?: string | null; publish_status?: string | null },
  fallback: DashboardStatusBucket = 'published',
): DashboardStatusBucket {
  const rawStatus = (item.publish_status ?? item.status ?? '').trim().toUpperCase();

  if (rawStatus === 'CONCEPT' || rawStatus === 'DRAFT') {
    return 'draft';
  }
  if (rawStatus === 'ARCHIVED' || rawStatus === 'GEARCHIVEERD' || rawStatus === 'DELETED') {
    return 'archived';
  }
  if (rawStatus === 'PUBLISHED' || rawStatus === 'GEPUBLICEERD') {
    return 'published';
  }
  return fallback;
}

// Read the most relevant backend timestamp (updated_at, changed_at, or created_at fallback).
function extractChangedAt(item: {
  updated_at?: string | null;
  changed_at?: string | null;
  created_at?: string | null;
}): string | null {
  const rawDate = item.updated_at ?? item.changed_at ?? item.created_at;
  if (!rawDate) {
    return null;
  }
  const trimmed = rawDate.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Merge active and archived DTO lists by UUID so items are never double-counted.
function mergeUniqueByUuid<T extends { uuid: string; status?: string | null }>(
  activeItems: T[],
  archivedItems: T[],
): T[] {
  const byUuid = new Map<string, T>();

  for (const item of activeItems) {
    byUuid.set(item.uuid, item);
  }
  for (const item of archivedItems) {
    if (!byUuid.has(item.uuid)) {
      byUuid.set(item.uuid, { ...item, status: item.status ?? 'ARCHIVED' });
    }
  }

  return Array.from(byUuid.values());
}

// Fetch modules, active/archived cases (and final tests), and active/archived theories in parallel.
export async function getDashboard(token?: string): Promise<DashboardResponse> {
  const [
    rawModules,
    rawActiveCases,
    rawArchivedCases,
    rawActiveTheories,
    rawArchivedTheories,
  ] = await Promise.all([
    apiRequest<CmsModuleDto[] | null>('/api/cms/modules', {
      method: 'GET',
      token,
    }),
    apiRequest<CmsCaseDto[] | null>('/api/cms/cases', {
      method: 'GET',
      token,
    }),
    apiRequest<CmsCaseDto[] | null>('/api/cms/cases?status=ARCHIVED', {
      method: 'GET',
      token,
    }),
    apiRequest<CmsTheoryDto[] | null>('/api/cms/theories', {
      method: 'GET',
      token,
    }),
    apiRequest<CmsTheoryDto[] | null>('/api/cms/theories?status=ARCHIVED', {
      method: 'GET',
      token,
    }),
  ]);

  const modules: DashboardModuleSummary[] = toArray(rawModules).map((module) => ({
    uuid: module.uuid,
    title: getModuleDisplayTitle(module),
  }));

  const allCases = mergeUniqueByUuid(toArray(rawActiveCases), toArray(rawArchivedCases));
  const allTheories = mergeUniqueByUuid(toArray(rawActiveTheories), toArray(rawArchivedTheories));

  const caseItems: DashboardItem[] = allCases.map((item) => {
    const isFinalTest = item.type === 'TEST';
    const fallbackTitle = isFinalTest ? 'Naamloze eindtoets' : 'Naamloze casus';
    return {
      id: item.uuid,
      moduleUuid: item.module_uuid,
      title: item.name?.trim() || fallbackTitle,
      type: isFinalTest ? 'eindtoets' : 'casus',
      status: resolveStatusBucket(item),
      changedAt: extractChangedAt(item),
    };
  });

  const theoryItems: DashboardItem[] = allTheories.map((item) => ({
    id: item.uuid,
    moduleUuid: item.module_uuid,
    title: item.name?.trim() || 'Naamloze theorie',
    type: 'theorie',
    status: resolveStatusBucket(item),
    changedAt: extractChangedAt(item),
  }));

  const items = [...caseItems, ...theoryItems];

  return {
    modules,
    items,
    counts: computeDashboardCounts(items, null, 'casus'),
    recentItems: getMostRecentItems(items),
  };
}
