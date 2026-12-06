import { apiRequest } from './apiClient';

export type DashboardCounts = {
  published: number;
  draft: number;
  archived: number;
};

export type DashboardRecentItem = {
  id: string;
  title: string;
  type: 'casus' | 'theorie';
  changedAt: string | null;
};

export type DashboardResponse = {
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
  // Optional fields for future backend support once publication status and timestamps are added.
  status?: string | null;
  publish_status?: string | null;
  updated_at?: string | null;
  changed_at?: string | null;
};

export type CmsTheoryDto = {
  uuid: string;
  module_uuid: string;
  name?: string | null;
  description?: string | null;
  sort_index?: number;
  // Optional fields for future backend support once modification timestamps are added.
  updated_at?: string | null;
  changed_at?: string | null;
};

// Map optional publication status values from the CMS API to dashboard buckets.
// Current CMS CaseDto has no publication status field yet, so undated/statusless cases count as published.
function resolveCaseStatusBucket(item: CmsCaseDto): keyof DashboardCounts {
  const rawStatus = (item.publish_status ?? item.status ?? '').trim().toUpperCase();

  if (rawStatus === 'DRAFT' || rawStatus === 'CONCEPT') {
    return 'draft';
  }
  if (rawStatus === 'ARCHIVED' || rawStatus === 'GEARCHIVEERD') {
    return 'archived';
  }
  return 'published';
}

// Read the first non-empty modification timestamp if the backend supplies one.
function extractChangedAt(item: { updated_at?: string | null; changed_at?: string | null }): string | null {
  const rawDate = item.updated_at ?? item.changed_at;
  if (!rawDate) {
    return null;
  }
  const trimmed = rawDate.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// Parse an ISO timestamp for sorting, returning null when the date is missing or invalid.
function parseTimestamp(changedAt: string | null): number | null {
  if (!changedAt) {
    return null;
  }
  const value = new Date(changedAt).getTime();
  return Number.isNaN(value) ? null : value;
}

export const MAX_RECENT_ITEMS = 5;

// Spec 012: sort newest dated items first and place undated items after them in stable order.
export function sortRecentItems(items: DashboardRecentItem[]): DashboardRecentItem[] {
  return [...items].sort((left, right) => {
    const leftTime = parseTimestamp(left.changedAt);
    const rightTime = parseTimestamp(right.changedAt);

    if (leftTime !== null && rightTime !== null) {
      return rightTime - leftTime;
    }
    if (leftTime !== null) {
      return -1;
    }
    if (rightTime !== null) {
      return 1;
    }
    return 0;
  });
}

// Keep only the newest items up to the limit so any newer change drops the oldest item from the list.
export function getMostRecentItems(
  items: DashboardRecentItem[],
  limit = MAX_RECENT_ITEMS,
): DashboardRecentItem[] {
  return sortRecentItems(items).slice(0, limit);
}

// Fetch cases and theories from the CMS API and build one dashboard payload so loading stays unified.
export async function getDashboard(token?: string): Promise<DashboardResponse> {
  const [cmsCases, cmsTheories] = await Promise.all([
    apiRequest<CmsCaseDto[]>('/api/cms/cases', {
      method: 'GET',
      token,
    }),
    apiRequest<CmsTheoryDto[]>('/api/cms/theories', {
      method: 'GET',
      token,
    }),
  ]);

  // Spec 012: counts and recent case rows include Casussen only, excluding TEST (Eindtoets) entries.
  const onlyCases = cmsCases.filter((item) => !item.type || item.type === 'CASE');

  const counts: DashboardCounts = {
    published: 0,
    draft: 0,
    archived: 0,
  };

  for (const item of onlyCases) {
    const bucket = resolveCaseStatusBucket(item);
    counts[bucket] += 1;
  }

  const caseRecentItems: DashboardRecentItem[] = onlyCases.map((item) => {
    const title = item.name?.trim() || 'Naamloze casus';
    return {
      id: item.uuid,
      title,
      type: 'casus',
      changedAt: extractChangedAt(item),
    };
  });

  const theoryRecentItems: DashboardRecentItem[] = cmsTheories.map((item) => {
    const title = item.name?.trim() || 'Naamloze theorie';
    return {
      id: item.uuid,
      title,
      type: 'theorie',
      changedAt: extractChangedAt(item),
    };
  });

  return {
    counts,
    recentItems: getMostRecentItems([...caseRecentItems, ...theoryRecentItems]),
  };
}
