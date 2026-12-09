import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import { AuthUser, hasModuleWriteAccess } from '../src/services/authService';
import {
  CmsModuleDto,
  createModule,
  deleteModule,
  extractDepartmentsFromModules,
  filterModules,
  getDepartmentDisplayName,
  getDepartments,
  getModuleById,
  getModuleDepartmentName,
  getModuleDisplayTitle,
  getModules,
  hasMultipleDepartments,
  isForbiddenError,
  mapModuleFormError,
  updateModule,
} from '../src/services/moduleService';

const baseUser: AuthUser = {
  uuid: 'u-1',
  name_first: 'Emma',
  name_last: 'de Vries',
  email: 'emma@umcg.nl',
  status: 'ACTIVE',
  company_uuid: 'c-1',
  created: '2026-01-01',
  totp_enabled: false,
  permissions: [],
};

// Helper to construct concise CmsModuleDto fixtures for unit tests
function makeModule(overrides: Partial<CmsModuleDto> = {}): CmsModuleDto {
  return {
    uuid: 'mod-1',
    department_uuid: 'dept-1',
    department: {
      uuid: 'dept-1',
      name: 'Kraamafdeling',
      description: null,
      company_uuid: 'c-1',
    },
    title: 'Kraamzorg',
    description: null,
    estimated_study_time: 30,
    certificate_enabled: false,
    ...overrides,
  };
}

describe('moduleService and hasModuleWriteAccess', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches modules with Bearer token and preserves exact API order', async () => {
    const apiOrder = [
      makeModule({ uuid: 'mod-z', title: 'Zorgpad' }),
      makeModule({ uuid: 'mod-a', title: 'Acute zorg' }),
    ];
    const requestSpy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValueOnce(apiOrder);

    const result = await getModules('jwt-token');

    expect(requestSpy).toHaveBeenCalledWith('/api/cms/modules', {
      method: 'GET',
      token: 'jwt-token',
    });
    expect(result.map((item) => item.uuid)).toEqual(['mod-z', 'mod-a']);
  });

  it('normalizes a null GET /api/cms/modules body to an empty array', async () => {
    vi.spyOn(apiClient, 'apiRequest').mockResolvedValueOnce(null);

    const result = await getModules('jwt-token');

    expect(result).toEqual([]);
  });

  it('calls DELETE /api/cms/modules/:id with encoded module id and Bearer token', async () => {
    const requestSpy = vi.spyOn(apiClient, 'apiRequest').mockResolvedValueOnce(undefined);

    await deleteModule('mod/123', 'jwt-token');

    expect(requestSpy).toHaveBeenCalledWith('/api/cms/modules/mod%2F123', {
      method: 'DELETE',
      token: 'jwt-token',
    });
  });

  it('returns trimmed titles and falls back to Naamloze module when null or blank', () => {
    expect(getModuleDisplayTitle({ title: '  Kraamzorg  ' })).toBe('Kraamzorg');
    expect(getModuleDisplayTitle({ title: null })).toBe('Naamloze module');
    expect(getModuleDisplayTitle({ title: '   ' })).toBe('Naamloze module');
  });

  it('returns trimmed department name or null when missing', () => {
    expect(
      getModuleDepartmentName({
        department: { uuid: 'd1', name: ' Neonatologie ', description: null, company_uuid: 'c1' },
      }),
    ).toBe('Neonatologie');
    expect(getModuleDepartmentName({ department: null })).toBeNull();
    expect(
      getModuleDepartmentName({
        department: { uuid: 'd1', name: '   ', description: null, company_uuid: 'c1' },
      }),
    ).toBeNull();
  });

  it('detects when loaded modules span multiple distinct departments', () => {
    expect(hasMultipleDepartments([])).toBe(false);
    expect(hasMultipleDepartments([{ department_uuid: 'dept-1' }])).toBe(false);
    expect(
      hasMultipleDepartments([{ department_uuid: 'dept-1' }, { department_uuid: 'dept-1' }]),
    ).toBe(false);
    expect(
      hasMultipleDepartments([{ department_uuid: 'dept-1' }, { department_uuid: 'dept-2' }]),
    ).toBe(true);
  });

  it('filters modules case-insensitively by title and optionally by department', () => {
    const modules = [
      makeModule({
        uuid: 'm1',
        title: 'Kraamzorg basis',
        department_uuid: 'd1',
        department: { uuid: 'd1', name: 'Kraamafdeling', description: null, company_uuid: 'c1' },
      }),
      makeModule({
        uuid: 'm2',
        title: 'Observaties',
        department_uuid: 'd2',
        department: { uuid: 'd2', name: 'Neonatologie', description: null, company_uuid: 'c1' },
      }),
    ];

    expect(filterModules(modules, '   ', false)).toEqual(modules);
    expect(filterModules(modules, 'KRAAM', false).map((item) => item.uuid)).toEqual(['m1']);
    expect(filterModules(modules, 'neonat', false)).toEqual([]);
    expect(filterModules(modules, 'neonat', true).map((item) => item.uuid)).toEqual(['m2']);
  });

  it('grants module write access to general_admin, company_admin, and MODULES WRITE only', () => {
    expect(hasModuleWriteAccess(null)).toBe(false);
    expect(hasModuleWriteAccess(baseUser)).toBe(false);
    expect(
      hasModuleWriteAccess({
        ...baseUser,
        permissions: [{ resource: 'MODULES', access: 'READ' }],
      }),
    ).toBe(false);
    expect(
      hasModuleWriteAccess({
        ...baseUser,
        permissions: [{ resource: 'CASES', access: 'WRITE' }],
      }),
    ).toBe(false);
    expect(hasModuleWriteAccess({ ...baseUser, general_admin: true })).toBe(true);
    expect(hasModuleWriteAccess({ ...baseUser, company_admin: true })).toBe(true);
    expect(
      hasModuleWriteAccess({
        ...baseUser,
        permissions: [{ resource: 'MODULES', access: 'WRITE' }],
      }),
    ).toBe(true);
  });

  it('fetches departments, fetches module by id, creates, and updates modules with Bearer token', async () => {
    const requestSpy = vi
      .spyOn(apiClient, 'apiRequest')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(makeModule({ uuid: 'mod-2', title: 'Kraamzorg' }))
      .mockResolvedValueOnce(makeModule({ uuid: 'mod-new', title: 'Nieuw' }))
      .mockResolvedValueOnce(makeModule({ uuid: 'mod-2', title: 'Bijgewerkt' }));

    expect(await getDepartments('jwt-token')).toEqual([]);
    expect(requestSpy).toHaveBeenNthCalledWith(1, '/api/cms/company-departments', {
      method: 'GET',
      token: 'jwt-token',
    });

    const loaded = await getModuleById('mod/2', 'jwt-token');
    expect(loaded.uuid).toBe('mod-2');
    expect(requestSpy).toHaveBeenNthCalledWith(2, '/api/cms/modules/mod%2F2', {
      method: 'GET',
      token: 'jwt-token',
    });

    const createPayload = {
      department_uuid: 'dept-1',
      title: 'Nieuw',
      description: null,
      estimated_study_time: 20,
      certificate_enabled: true,
    };
    await createModule(createPayload, 'jwt-token');
    expect(requestSpy).toHaveBeenNthCalledWith(3, '/api/cms/modules', {
      method: 'POST',
      body: createPayload,
      token: 'jwt-token',
    });

    const updatePayload = {
      ...createPayload,
      title: 'Bijgewerkt',
      issue_existing_certificates: true,
    };
    await updateModule('mod/2', updatePayload, 'jwt-token');
    expect(requestSpy).toHaveBeenNthCalledWith(4, '/api/cms/modules/mod%2F2', {
      method: 'PUT',
      body: updatePayload,
      token: 'jwt-token',
    });
  });

  it('extracts fallback departments, formats department names, and maps module form errors', () => {
    const extracted = extractDepartmentsFromModules([
      makeModule({ uuid: 'm1', department_uuid: 'dept-1' }),
      makeModule({ uuid: 'm2', department_uuid: 'dept-1' }),
      makeModule({ uuid: 'm3', department_uuid: 'dept-2', department: null }),
    ]);
    expect(extracted).toHaveLength(2);
    expect(getDepartmentDisplayName(extracted[0])).toBe('Kraamafdeling');
    expect(getDepartmentDisplayName(extracted[1])).toBe('Naamloze afdeling');

    expect(isForbiddenError(new ApiError(403, 'Forbidden'))).toBe(true);
    expect(isForbiddenError(new ApiError(404, 'Not found'))).toBe(false);
    expect(mapModuleFormError(new ApiError(401, 'Unauthorized'), 'save')).toContain('verlopen');
    expect(mapModuleFormError(new ApiError(403, 'Forbidden'), 'save')).toContain('geen rechten');
    expect(mapModuleFormError(new ApiError(404, 'Not found'), 'load')).toBe(
      'Deze module kon niet worden gevonden.',
    );
    expect(mapModuleFormError(new ApiError(422, 'Invalid'), 'save')).toBe(
      'Controleer de ingevulde gegevens.',
    );
    expect(mapModuleFormError(new Error('fail'), 'load')).toBe(
      'De gegevens kunnen niet worden geladen.',
    );
    expect(mapModuleFormError(new Error('fail'), 'save')).toBe(
      'De module kon niet worden opgeslagen. Probeer het opnieuw.',
    );
  });
});
