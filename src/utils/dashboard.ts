export type DashboardContentType = 'casus' | 'theorie' | 'eindtoets';
export type DashboardStatusBucket = 'published' | 'draft' | 'archived';
export type DashboardStatusParam = 'gepubliceerd' | 'concept' | 'gearchiveerd';

export type DashboardCounts = {
  published: number;
  draft: number;
  archived: number;
};

export type DashboardModuleSummary = {
  uuid: string;
  title: string;
};

export type DashboardItem = {
  id: string;
  moduleUuid: string;
  title: string;
  type: DashboardContentType;
  status: DashboardStatusBucket;
  changedAt: string | null;
};

export type DashboardRecentItem = DashboardItem;

export type DashboardContentTypeOption = {
  value: DashboardContentType;
  pluralLabel: string;
  singularLabel: string;
  tabParam: 'casussen' | 'theorie' | 'eindtoets';
  actionLabel: string;
};

// Fixed order for the smaller content-type arrow selector on the CMS dashboard.
export const DASHBOARD_CONTENT_TYPE_OPTIONS: readonly DashboardContentTypeOption[] = [
  {
    value: 'casus',
    pluralLabel: 'Casussen',
    singularLabel: 'Casus',
    tabParam: 'casussen',
    actionLabel: 'Bekijk Casus',
  },
  {
    value: 'theorie',
    pluralLabel: 'Theorie',
    singularLabel: 'Theorie',
    tabParam: 'theorie',
    actionLabel: 'Bekijk Theorie',
  },
  {
    value: 'eindtoets',
    pluralLabel: 'Eindtoetsen',
    singularLabel: 'Eindtoets',
    tabParam: 'eindtoets',
    actionLabel: 'Bekijk Eindtoets',
  },
] as const;

export const MAX_RECENT_ITEMS = 5;

const STATUS_BUCKET_TO_PARAM: Record<DashboardStatusBucket, DashboardStatusParam> = {
  published: 'gepubliceerd',
  draft: 'concept',
  archived: 'gearchiveerd',
};

// Look up the Dutch labels and tab parameter for a dashboard content type.
export function getContentTypeOption(type: DashboardContentType): DashboardContentTypeOption {
  return (
    DASHBOARD_CONTENT_TYPE_OPTIONS.find((option) => option.value === type) ??
    DASHBOARD_CONTENT_TYPE_OPTIONS[0]
  );
}

// Parse an ISO timestamp for sorting, returning null when the date is missing or invalid.
function parseTimestamp(changedAt: string | null): number | null {
  if (!changedAt) {
    return null;
  }
  const value = new Date(changedAt).getTime();
  return Number.isNaN(value) ? null : value;
}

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

// Count published, draft, and archived items filtered by content type and optional module UUID.
export function computeDashboardCounts(
  items: DashboardItem[],
  moduleUuid: string | null,
  contentType: DashboardContentType,
): DashboardCounts {
  const counts: DashboardCounts = {
    published: 0,
    draft: 0,
    archived: 0,
  };

  for (const item of items) {
    if (item.type !== contentType) {
      continue;
    }
    if (moduleUuid !== null && item.moduleUuid !== moduleUuid) {
      continue;
    }
    counts[item.status] += 1;
  }

  return counts;
}

// Build the CMS destination route for a status card button based on the selected module and content type.
export function getStatusCardRoute(
  moduleUuid: string | null,
  contentType: DashboardContentType,
  statusParam: DashboardStatusParam,
): string {
  if (!moduleUuid) {
    return '/cms/modules';
  }
  const { tabParam } = getContentTypeOption(contentType);
  return `/cms/modules/${encodeURIComponent(moduleUuid)}?tab=${tabParam}&status=${statusParam}`;
}

// Build the CMS destination route for a Recent Gewijzigd row so clicking opens the actual item or its module tab.
export function getRecentItemRoute(item: DashboardRecentItem): string {
  if (!item.moduleUuid) {
    return '/cms/modules';
  }

  const encodedModuleId = encodeURIComponent(item.moduleUuid);
  const statusParam = STATUS_BUCKET_TO_PARAM[item.status];

  if (item.type === 'theorie') {
    return `/cms/modules/${encodedModuleId}?tab=theorie&status=${statusParam}`;
  }

  // Archived cases and final tests are viewed in the module list because the editor only opens active items.
  if (item.status === 'archived') {
    const tabParam = item.type === 'eindtoets' ? 'eindtoets' : 'casussen';
    return `/cms/modules/${encodedModuleId}?tab=${tabParam}&status=gearchiveerd`;
  }

  return `/cms/modules/${encodedModuleId}/cases/${encodeURIComponent(item.id)}/edit`;
}

// Spec 012: format calendar dates as Vandaag, Gisteren, dd-mm-yyyy, or Datum onbekend when missing.
export function formatDashboardDate(changedAt: string | null): string {
  if (!changedAt) {
    return 'Datum onbekend';
  }

  const changedDate = new Date(changedAt);
  if (Number.isNaN(changedDate.getTime())) {
    return changedAt;
  }

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const changedStart = new Date(
    changedDate.getFullYear(),
    changedDate.getMonth(),
    changedDate.getDate(),
  );
  const differenceInDays = Math.round(
    (todayStart.getTime() - changedStart.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (differenceInDays === 0) {
    return 'Vandaag';
  }
  if (differenceInDays === 1) {
    return 'Gisteren';
  }

  const day = String(changedDate.getDate()).padStart(2, '0');
  const month = String(changedDate.getMonth() + 1).padStart(2, '0');
  return `${day}-${month}-${changedDate.getFullYear()}`;
}
