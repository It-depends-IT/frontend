import * as apiClient from '../src/services/apiClient';
import {
  getDashboard,
  getMostRecentItems,
  MAX_RECENT_ITEMS,
  sortRecentItems,
} from '../src/services/dashboardService';

describe('dashboardService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches CMS cases and theories with the bearer token and excludes TEST cases', async () => {
    const apiRequest = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce([
        {
          uuid: 'case-1',
          module_uuid: 'mod-1',
          name: 'Actief bloedverlies na bevalling V2',
          type: 'CASE',
          sort_index: 1,
        },
        {
          uuid: 'test-1',
          module_uuid: 'mod-1',
          name: 'Eindtoets Kraamzorg',
          type: 'TEST',
          sort_index: 2,
        },
      ])
      .mockResolvedValueOnce([
        {
          uuid: 'theory-1',
          module_uuid: 'mod-1',
          name: 'Borstvoeding en voedingssignalen',
          sort_index: 1,
        },
      ]);

    const result = await getDashboard('secret-token');

    expect(apiRequest).toHaveBeenNthCalledWith(1, '/api/cms/cases', {
      method: 'GET',
      token: 'secret-token',
    });
    expect(apiRequest).toHaveBeenNthCalledWith(2, '/api/cms/theories', {
      method: 'GET',
      token: 'secret-token',
    });
    expect(result.counts).toEqual({ published: 1, draft: 0, archived: 0 });
    expect(result.recentItems).toEqual([
      {
        id: 'case-1',
        title: 'Actief bloedverlies na bevalling V2',
        type: 'casus',
        changedAt: null,
      },
      {
        id: 'theory-1',
        title: 'Borstvoeding en voedingssignalen',
        type: 'theorie',
        changedAt: null,
      },
    ]);
  });

  it('maps optional publication statuses and sorts dated items newest first', async () => {
    vi.spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce([
        {
          uuid: 'case-pub',
          module_uuid: 'mod-1',
          name: 'Gepubliceerde casus',
          type: 'CASE',
          status: 'PUBLISHED',
          updated_at: '2026-11-20T09:00:00Z',
        },
        {
          uuid: 'case-draft',
          module_uuid: 'mod-1',
          name: 'Concept casus',
          type: 'CASE',
          status: 'DRAFT',
          updated_at: '2026-11-25T12:00:00Z',
        },
        {
          uuid: 'case-arch',
          module_uuid: 'mod-1',
          name: null,
          type: 'CASE',
          publish_status: 'ARCHIVED',
        },
      ])
      .mockResolvedValueOnce([
        {
          uuid: 'theory-1',
          module_uuid: 'mod-1',
          name: '',
          changed_at: '2026-11-22T15:00:00Z',
        },
      ]);

    const result = await getDashboard('token');

    expect(result.counts).toEqual({ published: 1, draft: 1, archived: 1 });
    expect(result.recentItems).toEqual([
      {
        id: 'case-draft',
        title: 'Concept casus',
        type: 'casus',
        changedAt: '2026-11-25T12:00:00Z',
      },
      {
        id: 'theory-1',
        title: 'Naamloze theorie',
        type: 'theorie',
        changedAt: '2026-11-22T15:00:00Z',
      },
      {
        id: 'case-pub',
        title: 'Gepubliceerde casus',
        type: 'casus',
        changedAt: '2026-11-20T09:00:00Z',
      },
      {
        id: 'case-arch',
        title: 'Naamloze casus',
        type: 'casus',
        changedAt: null,
      },
    ]);
  });

  it('places undated items after dated items when sorting', () => {
    const sorted = sortRecentItems([
      { id: 'undated', title: 'Zonder datum', type: 'casus', changedAt: null },
      { id: 'older', title: 'Ouder', type: 'theorie', changedAt: '2026-11-10T10:00:00Z' },
      { id: 'newer', title: 'Nieuwer', type: 'casus', changedAt: '2026-11-20T10:00:00Z' },
    ]);

    expect(sorted.map((item) => item.id)).toEqual(['newer', 'older', 'undated']);
  });

  it('caps recentItems at 5 and drops the oldest items when newer ones exist', async () => {
    vi.spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce([
        { uuid: 'c1', module_uuid: 'm1', name: 'Casus 1', type: 'CASE', updated_at: '2026-11-01T10:00:00Z' },
        { uuid: 'c2', module_uuid: 'm1', name: 'Casus 2', type: 'CASE', updated_at: '2026-11-03T10:00:00Z' },
        { uuid: 'c3', module_uuid: 'm1', name: 'Casus 3', type: 'CASE', updated_at: '2026-11-05T10:00:00Z' },
        { uuid: 'c4', module_uuid: 'm1', name: 'Casus 4', type: 'CASE', updated_at: '2026-11-07T10:00:00Z' },
      ])
      .mockResolvedValueOnce([
        { uuid: 't1', module_uuid: 'm1', name: 'Theorie 1', updated_at: '2026-11-02T10:00:00Z' },
        { uuid: 't2', module_uuid: 'm1', name: 'Theorie 2', updated_at: '2026-11-04T10:00:00Z' },
        { uuid: 't3', module_uuid: 'm1', name: 'Theorie 3', updated_at: '2026-11-06T10:00:00Z' },
      ]);

    const result = await getDashboard('token');

    // Counts still include all 4 cases, while recentItems drops the 2 oldest items (c1 and t1).
    expect(result.counts.published).toBe(4);
    expect(result.recentItems).toHaveLength(MAX_RECENT_ITEMS);
    expect(result.recentItems.map((item) => item.id)).toEqual(['c4', 't3', 'c3', 't2', 'c2']);

    const withNewer = getMostRecentItems([
      ...result.recentItems,
      { id: 'c5', title: 'Nieuwste casus', type: 'casus', changedAt: '2026-11-08T10:00:00Z' },
    ]);
    expect(withNewer.map((item) => item.id)).toEqual(['c5', 'c4', 't3', 'c3', 't2']);
  });
});
