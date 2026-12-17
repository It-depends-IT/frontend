import { AuthUser } from '../src/services/authService';
import {
  CmsCompanyBrandingDto,
  CmsCompanyDto,
  CmsCourseReminderSettingDto,
  getCmsCompanyBrandings,
  getCmsCompanyById,
  getCmsCourseReminderSettings,
} from '../src/services/cmsCompaniesService';
import { getCmsCompanyRoles } from '../src/services/cmsRolesService';
import { CmsDepartmentDto } from '../src/services/moduleService';
import {
  filterCmsCompanies,
  filterCmsDepartments,
  findCompanyBranding,
  findCompanyReminderSetting,
  formatReminderSendHour,
  getCompanyDescriptionPreview,
  getCompanyDisplayName,
  getCompanyDomainLabel,
  isSafeImageUrl,
  parseCompanyDetailTabParam,
} from '../src/utils/cmsCompanies';
import { getCmsCompaniesNavProps } from '../src/utils/cmsHeaderNav';
import { countUsersByStatus } from '../src/utils/cmsUsers';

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

const sampleCompanies: CmsCompanyDto[] = [
  {
    uuid: 'comp-1',
    name: 'UMCG',
    description: 'Universitair Medisch Centrum Groningen',
    domain: 'umcg.nl',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    uuid: 'comp-2',
    name: null,
    description: '   ',
    domain: null,
    created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-02-01T00:00:00Z',
  },
];

describe('cmsCompanies services, utils & header nav helper', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fetches company detail, brandings, reminder settings, and company roles cleanly', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(sampleCompanies[0]),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => 'null',
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => 'null',
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => 'null',
      } as Response);

    expect(await getCmsCompanyById('comp-1')).toEqual(sampleCompanies[0]);
    expect(await getCmsCompanyBrandings()).toEqual([]);
    expect(await getCmsCourseReminderSettings()).toEqual([]);
    expect(await getCmsCompanyRoles('comp-1')).toEqual([]);
  });

  it('formats fallbacks and filters companies, departments, brandings, reminders, and user status counts', () => {
    expect(getCompanyDisplayName(sampleCompanies[0])).toBe('UMCG');
    expect(getCompanyDisplayName(sampleCompanies[1])).toBe('Naamloze organisatie');
    expect(getCompanyDomainLabel(sampleCompanies[0])).toBe('umcg.nl');
    expect(getCompanyDomainLabel(sampleCompanies[1])).toBe('Geen e-maildomein');
    expect(getCompanyDescriptionPreview(sampleCompanies[0])).toBe(
      'Universitair Medisch Centrum Groningen',
    );
    expect(getCompanyDescriptionPreview(sampleCompanies[1])).toBeNull();

    expect(filterCmsCompanies(sampleCompanies, 'umcg.nl').map((c) => c.uuid)).toEqual(['comp-1']);
    expect(filterCmsCompanies(sampleCompanies, 'groningen').map((c) => c.uuid)).toEqual(['comp-1']);
    expect(filterCmsCompanies(sampleCompanies, 'naamloze').map((c) => c.uuid)).toEqual(['comp-2']);

    const departments: CmsDepartmentDto[] = [
      { uuid: 'd1', name: 'Kraamzorg', description: 'Moeder en kind', company_uuid: 'comp-1' },
      { uuid: 'd2', name: 'IT', description: null, company_uuid: 'comp-1' },
    ];
    expect(filterCmsDepartments(departments, 'moeder').map((d) => d.uuid)).toEqual(['d1']);

    const brandings: CmsCompanyBrandingDto[] = [
      {
        uuid: 'b1',
        company_uuid: 'comp-1',
        primary_color: '#b54708',
        secondary_color: '#ffe3c7',
        logo_asset_uuid: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];
    expect(findCompanyBranding(brandings, 'comp-1')?.uuid).toBe('b1');
    expect(findCompanyBranding(brandings, 'comp-2')).toBeNull();

    const reminders: CmsCourseReminderSettingDto[] = [
      {
        uuid: 'r1',
        company_uuid: 'comp-1',
        enabled: true,
        send_hour: 9,
        inactivity_days: 7,
        interval_days: 7,
        max_reminders: 3,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ];
    expect(findCompanyReminderSetting(reminders, 'comp-1')?.uuid).toBe('r1');
    expect(findCompanyReminderSetting(reminders, 'comp-2')).toBeNull();
    expect(formatReminderSendHour(9)).toBe('Vanaf 9:00 uur (Nederlandse tijd)');
    expect(isSafeImageUrl('https://cdn.example.test/logo.png')).toBe(true);
    expect(isSafeImageUrl('/assets/logo.png')).toBe(true);
    expect(isSafeImageUrl('//evil.example/logo.png')).toBe(false);
    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeImageUrl('data:image/svg+xml,<svg/>')).toBe(false);
    expect(parseCompanyDetailTabParam('instellingen')).toBe('instellingen');
    expect(parseCompanyDetailTabParam('unknown')).toBeNull();

    expect(
      countUsersByStatus([
        { status: 'ACTIVE' },
        { status: 'ONBOARDING' },
        { status: 'ONBOARDING_EXTENDED' },
        { status: 'INACTIVE' },
      ]),
    ).toEqual({ total: 4, active: 1, onboarding: 1, extended: 1, inactive: 1 });
  });

  it('builds AppHeader companies nav props by admin role', () => {
    const navigate = vi.fn();

    const generalProps = getCmsCompaniesNavProps(makeAuthUser({ general_admin: true }), navigate);
    expect(generalProps.companiesLabel).toBe('Organisaties');
    generalProps.onCompaniesClick?.();
    expect(navigate).toHaveBeenCalledWith('/cms/companies');

    navigate.mockClear();

    const companyAdminProps = getCmsCompaniesNavProps(
      makeAuthUser({ company_admin: true, company_uuid: 'comp-42' }),
      navigate,
    );
    expect(companyAdminProps.companiesLabel).toBe('Organisatie');
    companyAdminProps.onCompaniesClick?.();
    expect(navigate).toHaveBeenCalledWith('/cms/companies/comp-42');

    const contentEditorProps = getCmsCompaniesNavProps(
      makeAuthUser({ permissions: [{ resource: 'MODULES', access: 'WRITE' }] }),
      navigate,
    );
    expect(contentEditorProps).toEqual({});
  });
});
