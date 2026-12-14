import * as apiClient from '../src/services/apiClient';
import {
  computeDashboardCounts,
  getDashboard,
  getMostRecentItems,
  MAX_RECENT_ITEMS,
  sortRecentItems,
} from '../src/services/dashboardService';
import { getRecentItemRoute, getStatusCardRoute } from '../src/utils/dashboard';

describe('dashboardService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches modules, active and archived cases and theories, and counts them accurately', async () => {
    const apiRequest = vi
      .spyOn(apiClient, 'apiRequest')
      .mockImplementation(async (path: string) => {
        if (path === '/api/cms/modules') {
          return [
            { uuid: 'mod-1', department_uuid: 'dep-1', title: 'Kraamzorg', description: null, estimated_study_time: null, certificate_enabled: false },
            { uuid: 'mod-2', department_uuid: 'dep-1', title: null, description: null, estimated_study_time: null, certificate_enabled: false },
          ];
        }
        if (path === '/api/cms/cases') {
          return [
            {
              uuid: 'case-pub',
              module_uuid: 'mod-1',
              name: 'Actief bloedverlies',
              type: 'CASE',
              status: 'PUBLISHED',
              updated_at: '2026-12-14T10:00:00Z',
            },
            {
              uuid: 'case-concept',
              module_uuid: 'mod-1',
              name: 'Koorts kraamvrouw',
              type: 'CASE',
              status: 'CONCEPT',
              created_at: '2026-12-13T09:00:00Z',
            },
            {
              uuid: 'test-pub',
              module_uuid: 'mod-2',
              name: 'Eindtoets Kraamzorg',
              type: 'TEST',
              status: 'PUBLISHED',
              updated_at: '2026-12-12T08:00:00Z',
            },
          ];
        }
        if (path === '/api/cms/cases?status=ARCHIVED') {
          return [
            {
              uuid: 'case-arch',
              module_uuid: 'mod-2',
              name: 'Oude casus',
              type: 'CASE',
              status: 'ARCHIVED',
              updated_at: '2026-12-10T08:00:00Z',
            },
          ];
        }
        if (path === '/api/cms/theories') {
          return [
            {
              uuid: 'theory-pub',
              module_uuid: 'mod-1',
              name: 'Borstvoeding',
              status: 'PUBLISHED',
              updated_at: '2026-12-14T12:00:00Z',
            },
          ];
        }
        if (path === '/api/cms/theories?status=ARCHIVED') {
          return [
            {
              uuid: 'theory-arch',
              module_uuid: 'mod-1',
              name: 'Oude theorie',
              status: 'ARCHIVED',
              updated_at: '2026-12-09T08:00:00Z',
            },
          ];
        }
        return [];
      });

    const result = await getDashboard('secret-token');

    expect(apiRequest).toHaveBeenCalledWith('/api/cms/modules', { method: 'GET', token: 'secret-token' });
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/cases', { method: 'GET', token: 'secret-token' });
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/cases?status=ARCHIVED', { method: 'GET', token: 'secret-token' });
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/theories', { method: 'GET', token: 'secret-token' });
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/theories?status=ARCHIVED', { method: 'GET', token: 'secret-token' });

    expect(result.modules).toEqual([
      { uuid: 'mod-1', title: 'Kraamzorg' },
      { uuid: 'mod-2', title: 'Naamloze module' },
    ]);
    // Global case counts (default): 1 published, 1 concept, 1 archived (excludes TEST)
    expect(result.counts).toEqual({ published: 1, draft: 1, archived: 1 });
    // Per-module and per-type counts
    expect(computeDashboardCounts(result.items, 'mod-1', 'casus')).toEqual({
      published: 1,
      draft: 1,
      archived: 0,
    });
    expect(computeDashboardCounts(result.items, 'mod-1', 'theorie')).toEqual({
      published: 1,
      draft: 0,
      archived: 1,
    });
    expect(computeDashboardCounts(result.items, 'mod-2', 'eindtoets')).toEqual({
      published: 1,
      draft: 0,
      archived: 0,
    });
    // Recent items capped at 5, newest first across casus, theorie, and eindtoets
    expect(result.recentItems).toHaveLength(MAX_RECENT_ITEMS);
    expect(result.recentItems.map((item) => item.id)).toEqual([
      'theory-pub',
      'case-pub',
      'case-concept',
      'test-pub',
      'case-arch',
    ]);
  });

  it('handles null arrays from the Go backend without throwing', async () => {
    vi.spyOn(apiClient, 'apiRequest').mockResolvedValue(null);

    const result = await getDashboard('token');

    expect(result.modules).toEqual([]);
    expect(result.items).toEqual([]);
    expect(result.counts).toEqual({ published: 0, draft: 0, archived: 0 });
    expect(result.recentItems).toEqual([]);
  });

  it('places undated items after dated items when sorting and caps at 5', () => {
    const sorted = sortRecentItems([
      { id: 'undated', moduleUuid: 'm1', title: 'Zonder datum', type: 'casus', status: 'published', changedAt: null },
      { id: 'older', moduleUuid: 'm1', title: 'Ouder', type: 'theorie', status: 'published', changedAt: '2026-11-10T10:00:00Z' },
      { id: 'newer', moduleUuid: 'm1', title: 'Nieuwer', type: 'casus', status: 'draft', changedAt: '2026-11-20T10:00:00Z' },
    ]);

    expect(sorted.map((item) => item.id)).toEqual(['newer', 'older', 'undated']);

    const sixItems = [1, 2, 3, 4, 5, 6].map((day) => ({
      id: `item-${day}`,
      moduleUuid: 'm1',
      title: `Item ${day}`,
      type: 'casus' as const,
      status: 'published' as const,
      changedAt: `2026-11-0${day}T10:00:00Z`,
    }));
    expect(getMostRecentItems(sixItems).map((item) => item.id)).toEqual([
      'item-6',
      'item-5',
      'item-4',
      'item-3',
      'item-2',
    ]);
  });

  it('builds real CMS routes for status cards and recent items', () => {
    expect(getStatusCardRoute(null, 'casus', 'gepubliceerd')).toBe('/cms/modules');
    expect(getStatusCardRoute('mod-1', 'casus', 'concept')).toBe(
      '/cms/modules/mod-1?tab=casussen&status=concept',
    );
    expect(getStatusCardRoute('mod-1', 'theorie', 'gearchiveerd')).toBe(
      '/cms/modules/mod-1?tab=theorie&status=gearchiveerd',
    );
    expect(getStatusCardRoute('mod-1', 'eindtoets', 'gepubliceerd')).toBe(
      '/cms/modules/mod-1?tab=eindtoets&status=gepubliceerd',
    );

    expect(
      getRecentItemRoute({
        id: 'case-1',
        moduleUuid: 'mod-1',
        title: 'Actieve casus',
        type: 'casus',
        status: 'published',
        changedAt: '2026-12-14T10:00:00Z',
      }),
    ).toBe('/cms/modules/mod-1/cases/case-1/edit');

    expect(
      getRecentItemRoute({
        id: 'test-1',
        moduleUuid: 'mod-1',
        title: 'Eindtoets',
        type: 'eindtoets',
        status: 'draft',
        changedAt: '2026-12-14T10:00:00Z',
      }),
    ).toBe('/cms/modules/mod-1/cases/test-1/edit');

    expect(
      getRecentItemRoute({
        id: 'case-arch',
        moduleUuid: 'mod-1',
        title: 'Oude casus',
        type: 'casus',
        status: 'archived',
        changedAt: '2026-12-10T10:00:00Z',
      }),
    ).toBe('/cms/modules/mod-1?tab=casussen&status=gearchiveerd');

    expect(
      getRecentItemRoute({
        id: 'theory-2',
        moduleUuid: 'mod-1',
        title: 'Borstvoeding',
        type: 'theorie',
        status: 'draft',
        changedAt: '2026-12-14T10:00:00Z',
      }),
    ).toBe('/cms/modules/mod-1?tab=theorie&status=concept');
  });
});
