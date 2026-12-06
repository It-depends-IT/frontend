import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import {
  AuthUser,
  hasCaseWriteAccess,
  hasTheoryWriteAccess,
} from '../src/services/authService';
import {
  archiveCmsItem,
  filterCmsModuleItems,
  formatCaseCategory,
  getCmsModuleContent,
  isNotFoundError,
  mapCmsCasesError,
  parseStatusQueryParam,
  parseTabQueryParam,
  resolveCmsItemStatus,
} from '../src/services/cmsCasesService';

const baseUser: AuthUser = {
  uuid: 'u-1',
  name_first: 'Emma',
  name_last: 'de Vries',
  email: 'emma@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01T00:00:00Z',
  totp_enabled: false,
  permissions: [],
};

describe('cmsCasesService and write permissions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('checks case and theory write access from admin flags and role permissions', () => {
    expect(hasCaseWriteAccess(null)).toBe(false);
    expect(hasTheoryWriteAccess(null)).toBe(false);

    expect(hasCaseWriteAccess({ ...baseUser, general_admin: true })).toBe(true);
    expect(hasTheoryWriteAccess({ ...baseUser, company_admin: true })).toBe(true);

    const caseWriter: AuthUser = {
      ...baseUser,
      permissions: [
        { resource: 'CASES', access: 'WRITE' },
        { resource: 'THEORIES', access: 'READ' },
      ],
    };
    expect(hasCaseWriteAccess(caseWriter)).toBe(true);
    expect(hasTheoryWriteAccess(caseWriter)).toBe(false);

    const theoryWriter: AuthUser = {
      ...baseUser,
      permissions: [
        { resource: 'CASES', access: 'READ' },
        { resource: 'THEORIES', access: 'WRITE' },
      ],
    };
    expect(hasCaseWriteAccess(theoryWriter)).toBe(false);
    expect(hasTheoryWriteAccess(theoryWriter)).toBe(true);
  });

  it('loads module details, filters cases and theories by module_uuid, sorts by sort_index, and leaves missing categories null', async () => {
    const apiRequest = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        uuid: 'mod-1',
        department_uuid: 'dept-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: null,
        certificate_enabled: true,
      })
      .mockResolvedValueOnce([
        {
          uuid: 'case-2',
          module_uuid: 'mod-1',
          name: 'Overdracht aan een collega',
          type: 'CASE',
          estimated_study_time: 10,
          sort_index: 2,
          category: 'INWERKEN',
        },
        {
          uuid: 'case-1',
          module_uuid: 'mod-1',
          name: 'Actief bloedverlies na bevalling',
          type: 'CASE',
          estimated_study_time: 15,
          sort_index: 1,
          status: 'DRAFT',
        },
        {
          uuid: 'test-1',
          module_uuid: 'mod-1',
          name: 'Eindtoets Kraamzorg',
          type: 'TEST',
          estimated_study_time: 20,
          sort_index: 3,
        },
        {
          uuid: 'case-other',
          module_uuid: 'mod-other',
          name: 'Andere module casus',
          type: 'CASE',
          sort_index: 1,
        },
      ])
      .mockResolvedValueOnce([
        {
          uuid: 'theory-1',
          module_uuid: 'mod-1',
          name: 'Borstvoeding en voedingssignalen',
          sort_index: 1,
          deleted_at: '2026-12-01T10:00:00Z',
        },
        {
          uuid: 'theory-other',
          module_uuid: 'mod-other',
          name: 'Niet in deze module',
          sort_index: 1,
        },
      ]);

    const content = await getCmsModuleContent('admin-token', 'mod-1');

    expect(apiRequest).toHaveBeenNthCalledWith(1, '/api/cms/modules/mod-1', {
      method: 'GET',
      token: 'admin-token',
    });
    expect(apiRequest).toHaveBeenNthCalledWith(2, '/api/cms/cases', {
      method: 'GET',
      token: 'admin-token',
    });
    expect(apiRequest).toHaveBeenNthCalledWith(3, '/api/cms/theories', {
      method: 'GET',
      token: 'admin-token',
    });

    expect(content.moduleTitle).toBe('Kraamzorg');
    expect(content.items.map((item) => item.uuid)).toEqual([
      'case-1',
      'theory-1',
      'case-2',
      'test-1',
    ]);
    expect(content.items.find((item) => item.uuid === 'case-1')).toMatchObject({
      tab: 'casussen',
      status: 'draft',
      categoryLabel: null,
      estimatedStudyTime: 15,
    });
    expect(content.items.find((item) => item.uuid === 'case-2')).toMatchObject({
      tab: 'casussen',
      status: 'published',
      categoryLabel: 'Inwerken',
      estimatedStudyTime: 10,
    });
    expect(content.items.find((item) => item.uuid === 'theory-1')).toMatchObject({
      tab: 'theorie',
      status: 'archived',
      categoryLabel: null,
    });
    expect(content.items.find((item) => item.uuid === 'test-1')).toMatchObject({
      tab: 'eindtoets',
      status: 'published',
      categoryLabel: null,
    });
  });

  it('normalizes null cases and theories responses to empty lists', async () => {
    vi.spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        uuid: 'mod-empty',
        department_uuid: 'dept-1',
        title: null,
        description: null,
        estimated_study_time: null,
        certificate_enabled: false,
      })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    const content = await getCmsModuleContent('admin-token', 'mod-empty');
    expect(content.moduleTitle).toBe('');
    expect(content.items).toEqual([]);
  });

  it('resolves soft-delete flags and publication status fields accurately', () => {
    expect(resolveCmsItemStatus({})).toBe('published');
    expect(resolveCmsItemStatus({ status: 'PUBLISHED' })).toBe('published');
    expect(resolveCmsItemStatus({ status: 'DRAFT' })).toBe('draft');
    expect(resolveCmsItemStatus({ publish_status: 'CONCEPT' })).toBe('draft');
    expect(resolveCmsItemStatus({ status: 'ARCHIVED' })).toBe('archived');
    expect(resolveCmsItemStatus({ status: 'DELETED' })).toBe('archived');
    expect(resolveCmsItemStatus({ deleted_at: '2026-12-01T12:00:00Z' })).toBe('archived');
    expect(resolveCmsItemStatus({ is_deleted: true })).toBe('archived');
    expect(resolveCmsItemStatus({ archived: true })).toBe('archived');
  });

  it('formats optional categories without guessing and parses tab/status query params', () => {
    expect(formatCaseCategory('INWERKEN')).toBe('Inwerken');
    expect(formatCaseCategory('VERDIEPING')).toBe('Verdieping');
    expect(formatCaseCategory('  ')).toBeNull();
    expect(formatCaseCategory(null)).toBeNull();
    expect(formatCaseCategory(undefined)).toBeNull();

    expect(parseTabQueryParam('theorie')).toBe('theorie');
    expect(parseTabQueryParam('eindtoets')).toBe('eindtoets');
    expect(parseTabQueryParam('casussen')).toBe('casussen');
    expect(parseTabQueryParam(null)).toBe('casussen');

    expect(parseStatusQueryParam('concept')).toBe('draft');
    expect(parseStatusQueryParam('gearchiveerd')).toBe('archived');
    expect(parseStatusQueryParam('gepubliceerd')).toBe('published');
    expect(parseStatusQueryParam(null)).toBe('published');
  });

  it('filters module items by tab, status, and search query', () => {
    const items = [
      {
        uuid: 'c1',
        moduleUuid: 'm1',
        title: 'Actief bloedverlies na bevalling',
        description: 'Spoedsituatie',
        tab: 'casussen' as const,
        categoryLabel: 'Inwerken',
        estimatedStudyTime: 15,
        status: 'published' as const,
        sortIndex: 1,
      },
      {
        uuid: 'c2',
        moduleUuid: 'm1',
        title: 'Concept casus',
        description: null,
        tab: 'casussen' as const,
        categoryLabel: 'Verdieping',
        estimatedStudyTime: 10,
        status: 'draft' as const,
        sortIndex: 2,
      },
      {
        uuid: 't1',
        moduleUuid: 'm1',
        title: 'Borstvoeding theorie',
        description: null,
        tab: 'theorie' as const,
        categoryLabel: null,
        estimatedStudyTime: null,
        status: 'published' as const,
        sortIndex: 1,
      },
    ];

    expect(filterCmsModuleItems(items, 'casussen', 'published', '').map((i) => i.uuid)).toEqual([
      'c1',
    ]);
    expect(filterCmsModuleItems(items, 'casussen', 'draft', '').map((i) => i.uuid)).toEqual(['c2']);
    expect(
      filterCmsModuleItems(items, 'casussen', 'published', 'bloedverlies').map((i) => i.uuid),
    ).toEqual(['c1']);
    expect(
      filterCmsModuleItems(items, 'casussen', 'published', 'onbekend').map((i) => i.uuid),
    ).toEqual([]);
    expect(filterCmsModuleItems(items, 'theorie', 'published', '').map((i) => i.uuid)).toEqual([
      't1',
    ]);
  });

  it('soft-deletes cases, tests, and theories via DELETE endpoints and maps errors', async () => {
    const apiRequest = vi.spyOn(apiClient, 'apiRequest').mockResolvedValue(undefined);

    await archiveCmsItem('admin-token', { uuid: 'case-1', tab: 'casussen' });
    await archiveCmsItem('admin-token', { uuid: 'test-1', tab: 'eindtoets' });
    await archiveCmsItem('admin-token', { uuid: 'theory-1', tab: 'theorie' });

    expect(apiRequest).toHaveBeenNthCalledWith(1, '/api/cms/cases/case-1', {
      method: 'DELETE',
      token: 'admin-token',
    });
    expect(apiRequest).toHaveBeenNthCalledWith(2, '/api/cms/cases/test-1', {
      method: 'DELETE',
      token: 'admin-token',
    });
    expect(apiRequest).toHaveBeenNthCalledWith(3, '/api/cms/theories/theory-1', {
      method: 'DELETE',
      token: 'admin-token',
    });

    const notFoundError = new ApiError(404, 'Not found');
    expect(isNotFoundError(notFoundError)).toBe(true);
    expect(isNotFoundError(new ApiError(500, 'Server error'))).toBe(false);
    expect(mapCmsCasesError(notFoundError)).toBe('Deze module kon niet worden gevonden.');
    expect(mapCmsCasesError(new ApiError(0, 'Geen verbinding'))).toBe('Geen verbinding');
    expect(mapCmsCasesError(new ApiError(401, 'Unauthorized'))).toContain('sessie is verlopen');
    expect(mapCmsCasesError(new ApiError(403, 'Forbidden'))).toContain('geen toegang');
    expect(mapCmsCasesError(new Error('unexpected'))).toContain('onbekende fout');
  });
});
