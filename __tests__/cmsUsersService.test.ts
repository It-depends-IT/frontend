import {
  AuthUser,
  canAccessAnyCompanyView,
  canAccessCompany,
  hasCompanyBrandingReadAccess,
  hasCourseRemindersReadAccess,
  hasDepartmentsReadAccess,
  hasRolesReadAccess,
  hasUserCaseProgressReadAccess,
  hasUserDepartmentsReadAccess,
  hasUsersReadAccess,
  isGeneralAdmin,
} from '../src/services/authService';
import { getCmsCompanies } from '../src/services/cmsCompaniesService';
import {
  CmsUserDepartmentDto,
  CmsUserDto,
  getCmsUserDepartments,
  getCmsUsers,
} from '../src/services/cmsUsersService';
import { getDepartments } from '../src/services/moduleService';
import { getCompanyDisplayName } from '../src/utils/cmsCompanies';
import {
  filterCmsUsers,
  getUserDisplayName,
  getUserStatusLabel,
  groupDepartmentNamesByUser,
  hasMultipleCompanies,
  isAccountInActiveTab,
  parseAccountStatusTabParam,
} from '../src/utils/cmsUsers';

function makeAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    uuid: 'u-1',
    name_first: 'Emma',
    name_last: 'de Vries',
    email: 'emma@umcg.nl',
    status: 'ACTIVE',
    company_uuid: 'comp-1',
    created: '2026-01-01T00:00:00Z',
    totp_enabled: false,
    ...overrides,
  };
}

function makeCmsUser(overrides: Partial<CmsUserDto> = {}): CmsUserDto {
  return {
    uuid: 'user-1',
    name_first: 'Lauren',
    name_last: 'Karelsma',
    email: '289398@umcg.nl',
    status: 'ACTIVE',
    company_uuid: 'comp-1',
    company: {
      uuid: 'comp-1',
      name: 'UMCG',
      description: null,
      domain: 'umcg.nl',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    email_verified_at: '2026-01-01T01:00:00Z',
    totp_enabled: false,
    ...overrides,
  };
}

describe('cmsUsersService & RBAC helpers', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fetches users with optional query params and normalizes null body to []', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => 'null',
    } as Response);

    const result = await getCmsUsers(
      { companyUuid: 'comp-1', departmentUuid: 'dep-1' },
      'bearer-token',
    );

    expect(result).toEqual([]);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/cms/users?company_uuid=comp-1&department_uuid=dep-1'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'Bearer bearer-token' }),
      }),
    );
  });

  it('fetches user-departments, companies, and company-scoped departments cleanly', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => 'null',
    } as Response);

    expect(await getCmsUserDepartments('user-9', 'jwt')).toEqual([]);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/cms/user-departments?user_uuid=user-9'),
      expect.anything(),
    );

    expect(await getCmsCompanies('jwt')).toEqual([]);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/cms/companies'),
      expect.anything(),
    );

    expect(await getDepartments('jwt', 'comp-2')).toEqual([]);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/cms/company-departments?company_uuid=comp-2'),
      expect.anything(),
    );
  });

  it('evaluates RBAC read helpers (WRITE includes READ) and multi-tenant company checks', () => {
    const generalAdmin = makeAuthUser({ general_admin: true });
    const companyAdmin = makeAuthUser({ company_admin: true, company_uuid: 'comp-1' });
    const customReader = makeAuthUser({
      company_uuid: 'comp-1',
      permissions: [
        { resource: 'USERS', access: 'WRITE' },
        { resource: 'DEPARTMENTS', access: 'READ' },
        { resource: 'COMPANY_BRANDING', access: 'READ' },
      ],
    });
    const nurse = makeAuthUser({ permissions: [] });

    expect(isGeneralAdmin(generalAdmin)).toBe(true);
    expect(isGeneralAdmin(companyAdmin)).toBe(false);

    expect(hasUsersReadAccess(customReader)).toBe(true);
    expect(hasDepartmentsReadAccess(customReader)).toBe(true);
    expect(hasCompanyBrandingReadAccess(customReader)).toBe(true);
    expect(hasRolesReadAccess(customReader)).toBe(false);
    expect(hasUserDepartmentsReadAccess(customReader)).toBe(false);
    expect(hasUserCaseProgressReadAccess(customReader)).toBe(false);
    expect(hasCourseRemindersReadAccess(customReader)).toBe(false);

    expect(canAccessAnyCompanyView(customReader)).toBe(true);
    expect(canAccessAnyCompanyView(nurse)).toBe(false);

    expect(canAccessCompany(generalAdmin, 'other-comp')).toBe(true);
    expect(canAccessCompany(companyAdmin, 'comp-1')).toBe(true);
    expect(canAccessCompany(companyAdmin, 'other-comp')).toBe(false);
    expect(canAccessCompany(customReader, 'comp-1')).toBe(true);
    expect(canAccessCompany(customReader, 'other-comp')).toBe(false);
  });

  it('handles pure account formatting, department grouping, and active/inactive filtering', () => {
    expect(parseAccountStatusTabParam('inactief')).toBe('inactive');
    expect(parseAccountStatusTabParam('INACTIVE')).toBe('inactive');
    expect(parseAccountStatusTabParam(null)).toBe('active');

    // Onboarding statuses remain visible under the Actief tab
    expect(isAccountInActiveTab('ACTIVE')).toBe(true);
    expect(isAccountInActiveTab('ONBOARDING')).toBe(true);
    expect(isAccountInActiveTab('ONBOARDING_EXTENDED')).toBe(true);
    expect(isAccountInActiveTab('INACTIVE')).toBe(false);

    expect(getUserStatusLabel('ONBOARDING')).toBe('Inwerken');
    expect(getUserStatusLabel('ONBOARDING_EXTENDED')).toBe('Verlengd');
    expect(getUserDisplayName({ name_first: ' ', name_last: null, email: 'a@umcg.nl' })).toBe(
      'a@umcg.nl',
    );
    expect(getCompanyDisplayName({ name: '  ' })).toBe('Naamloze organisatie');

    const memberships: CmsUserDepartmentDto[] = [
      {
        user_uuid: 'u1',
        department_uuid: 'd1',
        created_at: '2026-01-01T00:00:00Z',
        department: { uuid: 'd1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      },
      {
        user_uuid: 'u1',
        department_uuid: 'd1',
        created_at: '2026-01-01T00:00:00Z',
        department: { uuid: 'd1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      },
    ];
    const deptMap = groupDepartmentNamesByUser(memberships);
    expect(deptMap.get('u1')).toEqual(['Kraamzorg']);

    const users = [
      makeCmsUser({ uuid: 'u1', status: 'ONBOARDING', company_uuid: 'comp-1' }),
      makeCmsUser({
        uuid: 'u2',
        name_first: 'Test',
        name_last: 'Inactief',
        email: 'inactive@umcg.nl',
        status: 'INACTIVE',
        company_uuid: 'comp-2',
      }),
    ];

    expect(hasMultipleCompanies(users)).toBe(true);
    expect(filterCmsUsers(users, 'active', 'kraamzorg', deptMap, true).map((u) => u.uuid)).toEqual([
      'u1',
    ]);
    expect(filterCmsUsers(users, 'inactive', '', deptMap, true).map((u) => u.uuid)).toEqual(['u2']);
  });
});
