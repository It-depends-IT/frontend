import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import {
  AuthUser,
  hasCaseWriteAccess,
  hasTheoryWriteAccess,
} from '../src/services/authService';
import {
  archiveCmsItem,
  computeNextCaseSortIndex,
  createCmsCase,
  filterCmsModuleItems,
  formatCaseCategory,
  getCmsCaseById,
  getCmsCaseLocalState,
  getCmsModuleContent,
  isNotFoundError,
  loadCmsCaseCreateContext,
  loadCmsCaseEditContext,
  mapCmsCasesError,
  parseStatusQueryParam,
  parseTabQueryParam,
  resolveCmsItemStatus,
  setCmsCaseLocalState,
  updateCmsCase,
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
    window.localStorage.clear();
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

  it('resolves soft-delete flags, publication status fields, and start_question_uuid === null accurately', () => {
    expect(resolveCmsItemStatus({})).toBe('published');
    expect(resolveCmsItemStatus({ start_question_uuid: 'q-1' })).toBe('published');
    expect(resolveCmsItemStatus({ start_question_uuid: null })).toBe('draft');
    expect(resolveCmsItemStatus({ status: 'PUBLISHED', start_question_uuid: null })).toBe(
      'published',
    );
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

  it('computes next sort_index, loads create/edit context, and creates/updates cases via CMS API', async () => {
    expect(computeNextCaseSortIndex([], 'mod-1')).toBe(0);
    expect(
      computeNextCaseSortIndex(
        [
          { module_uuid: 'mod-1', sort_index: 2 },
          { module_uuid: 'mod-1', sort_index: 5 },
          { module_uuid: 'mod-other', sort_index: 99 },
        ],
        'mod-1',
      ),
    ).toBe(6);

    const apiRequest = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        uuid: 'mod-1',
        department_uuid: 'dept-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: null,
        certificate_enabled: false,
      })
      .mockResolvedValueOnce([{ uuid: 'c-1', module_uuid: 'mod-1', sort_index: 3 }])
      .mockResolvedValueOnce({
        uuid: 'mod-1',
        department_uuid: 'dept-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: null,
        certificate_enabled: false,
      })
      .mockResolvedValueOnce({
        uuid: 'c-1',
        module_uuid: 'mod-1',
        name: 'Casus 1',
        type: 'CASE',
        sort_index: 3,
        start_question_uuid: null,
      })
      .mockResolvedValueOnce([{ uuid: 'c-1', module_uuid: 'mod-1', sort_index: 3 }])
      .mockResolvedValueOnce({ uuid: 'c-1', module_uuid: 'mod-1', name: 'Casus 1' })
      .mockResolvedValueOnce({ uuid: 'c-new', module_uuid: 'mod-1', name: 'Nieuw' })
      .mockResolvedValueOnce({ uuid: 'c-1', module_uuid: 'mod-1', name: 'Bijgewerkt' });

    const createCtx = await loadCmsCaseCreateContext('admin-token', 'mod-1');
    expect(createCtx).toEqual({
      moduleId: 'mod-1',
      moduleTitle: 'Kraamzorg',
      nextSortIndex: 4,
    });

    const editCtx = await loadCmsCaseEditContext('admin-token', 'mod-1', 'c-1');
    expect(editCtx.caseStatus).toBe('draft');
    expect(editCtx.nextSortIndex).toBe(4);

    await getCmsCaseById('admin-token', 'c/1');
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/cases/c%2F1', {
      method: 'GET',
      token: 'admin-token',
    });

    const casePayload = {
      module_uuid: 'mod-1',
      type: 'CASE' as const,
      sort_index: 4,
      name: 'Nieuw',
      description: null,
      background_text: null,
      estimated_study_time: 10,
      start_question_uuid: null,
    };
    await createCmsCase('admin-token', casePayload);
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/cases', {
      method: 'POST',
      body: casePayload,
      token: 'admin-token',
    });

    await updateCmsCase('admin-token', 'c/1', { ...casePayload, name: 'Bijgewerkt' });
    expect(apiRequest).toHaveBeenCalledWith('/api/cms/cases/c%2F1', {
      method: 'PUT',
      body: { ...casePayload, name: 'Bijgewerkt' },
      token: 'admin-token',
    });
  });

  it('throws 404 from loadCmsCaseEditContext when a case belongs to another module', async () => {
    vi.spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        uuid: 'mod-1',
        department_uuid: 'dept-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: null,
        certificate_enabled: false,
      })
      .mockResolvedValueOnce({
        uuid: 'c-other',
        module_uuid: 'mod-2',
        name: 'Andere module',
        type: 'CASE',
        sort_index: 0,
      })
      .mockResolvedValueOnce([]);

    await expect(loadCmsCaseEditContext('admin-token', 'mod-1', 'c-other')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('applies local category/status fallback with server precedence, guards corrupt storage, and cleans up on archive', async () => {
    // Reject non-object JSON arrays stored under the local state key so writes are never silently dropped
    window.localStorage.setItem('umcg_cms_case_local_state', '[]');
    expect(getCmsCaseLocalState('case-local')).toBeNull();

    setCmsCaseLocalState('case-local', { status: 'draft', category: 'VERDIEPING' });
    setCmsCaseLocalState('case-server', { status: 'draft', category: 'VERDIEPING' });
    expect(getCmsCaseLocalState('case-local')).toEqual({
      status: 'draft',
      category: 'VERDIEPING',
    });

    const apiRequest = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce({
        uuid: 'mod-1',
        department_uuid: 'dept-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: null,
        certificate_enabled: false,
      })
      .mockResolvedValueOnce([
        {
          uuid: 'case-local',
          module_uuid: 'mod-1',
          name: 'Lokaal bijgewerkt',
          type: 'CASE',
          sort_index: 1,
          start_question_uuid: 'q-1',
        },
        {
          uuid: 'case-server',
          module_uuid: 'mod-1',
          name: 'Server wint',
          type: 'CASE',
          sort_index: 2,
          status: 'PUBLISHED',
          category: 'INWERKEN',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(undefined);

    const content = await getCmsModuleContent('admin-token', 'mod-1');

    expect(content.items.find((item) => item.uuid === 'case-local')).toMatchObject({
      status: 'draft',
      categoryLabel: 'Verdieping',
    });
    expect(content.items.find((item) => item.uuid === 'case-server')).toMatchObject({
      status: 'published',
      categoryLabel: 'Inwerken',
    });

    // Archiving a case removes its stale local overlay entry
    await archiveCmsItem('admin-token', { uuid: 'case-local', tab: 'casussen' });
    expect(apiRequest).toHaveBeenLastCalledWith('/api/cms/cases/case-local', {
      method: 'DELETE',
      token: 'admin-token',
    });
    expect(getCmsCaseLocalState('case-local')).toBeNull();
    expect(getCmsCaseLocalState('case-server')).not.toBeNull();
  });
});
