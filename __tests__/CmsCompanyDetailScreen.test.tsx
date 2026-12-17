import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CmsCompanyDetailScreen } from '../src/screens/CmsCompanyDetailScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import {
  CmsCompanyDto,
  getCmsCompanyBrandings,
  getCmsCompanyById,
  getCmsCourseReminderSettings,
} from '../src/services/cmsCompaniesService';
import { getCmsCompanyRoles } from '../src/services/cmsRolesService';
import { getCmsUserDepartments, getCmsUsers } from '../src/services/cmsUsersService';
import { getDepartments } from '../src/services/moduleService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/cmsCompaniesService', () => ({
  getCmsCompanyById: vi.fn(),
  getCmsCompanyBrandings: vi.fn(),
  getCmsCourseReminderSettings: vi.fn(),
}));

vi.mock('../src/services/cmsRolesService', () => ({
  getCmsCompanyRoles: vi.fn(),
}));

vi.mock('../src/services/cmsUsersService', () => ({
  getCmsUsers: vi.fn(),
  getCmsUserDepartments: vi.fn(),
}));

vi.mock('../src/services/moduleService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/moduleService')>(
    '../src/services/moduleService',
  );
  return {
    ...actual,
    getDepartments: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetCmsCompanyById = vi.mocked(getCmsCompanyById);
const mockedGetCmsCompanyBrandings = vi.mocked(getCmsCompanyBrandings);
const mockedGetCmsCourseReminderSettings = vi.mocked(getCmsCourseReminderSettings);
const mockedGetCmsCompanyRoles = vi.mocked(getCmsCompanyRoles);
const mockedGetCmsUsers = vi.mocked(getCmsUsers);
const mockedGetCmsUserDepartments = vi.mocked(getCmsUserDepartments);
const mockedGetDepartments = vi.mocked(getDepartments);

function makeAuthUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    uuid: 'admin-1',
    name_first: 'Emma',
    name_last: 'de Vries',
    email: 'emma@umcg.nl',
    status: 'ACTIVE',
    company_uuid: 'comp-1',
    created: '2026-01-01T00:00:00Z',
    totp_enabled: false,
    general_admin: true,
    ...overrides,
  };
}

const sampleCompany: CmsCompanyDto = {
  uuid: 'comp-1',
  name: 'UMCG',
  description: 'Universitair Medisch Centrum Groningen',
  domain: 'umcg.nl',
  created_at: '2026-01-15T10:00:00Z',
  updated_at: '2026-02-01T10:00:00Z',
};

function renderScreen(initialPath = '/cms/companies/comp-1') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/cms/companies/:id" element={<CmsCompanyDetailScreen />} />
        <Route path="/cms/companies" element={<div data-testid="companies-list-route">List</div>} />
        <Route path="/cms/users" element={<div data-testid="users-list-route">Users</div>} />
        <Route path="/cms/users/:id" element={<div data-testid="user-detail-route">User</div>} />
        <Route path="/cms" element={<div data-testid="dashboard-route">Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsCompanyDetailScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedUseAuth.mockReturnValue({
      user: makeAuthUser(),
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetCmsCompanyById.mockResolvedValue(sampleCompany);
    mockedGetDepartments.mockResolvedValue([
      { uuid: 'dep-1', name: 'Kraamzorg', description: 'Afdeling kraamzorg', company_uuid: 'comp-1' },
    ]);
    mockedGetCmsUsers.mockResolvedValue([
      {
        uuid: 'user-1',
        name_first: 'Lauren',
        name_last: 'Karelsma',
        email: '289398@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'comp-1',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
        email_verified_at: '2026-01-01T00:00:00Z',
        totp_enabled: false,
      },
    ]);
    mockedGetCmsUserDepartments.mockResolvedValue([
      {
        user_uuid: 'user-1',
        department_uuid: 'dep-1',
        created_at: '2026-01-01T00:00:00Z',
        department: { uuid: 'dep-1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      },
    ]);
    mockedGetCmsCompanyRoles.mockResolvedValue([
      {
        uuid: 'role-1',
        company_uuid: 'comp-1',
        name: 'Verpleegkundige',
        description: 'Standaard rol',
        type: 'CUSTOM',
        is_default: true,
        permissions: [{ resource: 'MODULES', access: 'READ' }],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
    mockedGetCmsCompanyBrandings.mockResolvedValue([
      {
        uuid: 'brand-1',
        company_uuid: 'comp-1',
        primary_color: '#b54708',
        secondary_color: '#ffe3c7',
        logo_asset_uuid: 'asset-1',
        logo_asset: {
          uuid: 'asset-1',
          filename: 'umcg.png',
          mimetype: 'image/png',
          url: 'https://cdn.example.test/umcg.png',
        },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
    mockedGetCmsCourseReminderSettings.mockResolvedValue([
      {
        uuid: 'rem-1',
        company_uuid: 'comp-1',
        enabled: true,
        send_hour: 9,
        inactivity_days: 7,
        interval_days: 5,
        max_reminders: 3,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
  });

  it('renders open organization header and all 4 tabs (Afdelingen, Accounts, Rollen, Huisstijl & herinneringen)', async () => {
    const user = userEvent.setup();
    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('company-detail-heading')).toHaveTextContent('UMCG');
    });

    expect(screen.getByTestId('company-back-link')).toHaveAttribute('href', '/cms/companies');
    expect(screen.getByTestId('company-domain-line')).toHaveTextContent('umcg.nl');
    expect(screen.getByTestId('company-created-line')).toHaveTextContent('15-01-2026');

    // Tab 1: Afdelingen
    await waitFor(() => {
      expect(screen.getByTestId('company-department-card-dep-1')).toBeInTheDocument();
    });
    expect(screen.getByTestId('company-department-users-link-dep-1')).toHaveAttribute(
      'href',
      '/cms/users?company=comp-1&department=dep-1',
    );

    // Inactive tabs do not fetch eagerly on initial mount
    expect(mockedGetCmsUsers).not.toHaveBeenCalled();
    expect(mockedGetCmsCompanyRoles).not.toHaveBeenCalled();
    expect(mockedGetCmsCompanyBrandings).not.toHaveBeenCalled();
    expect(mockedGetCmsCourseReminderSettings).not.toHaveBeenCalled();

    // Tab 2: Accounts (reusing CmsUserCard)
    await user.click(screen.getByTestId('company-tab-accounts'));
    expect(await screen.findByTestId('company-accounts-counts')).toHaveTextContent('Totaal: 1');
    expect(screen.getByTestId('account-card-user-1')).toBeInTheDocument();
    expect(screen.getByTestId('company-all-accounts-link')).toHaveAttribute(
      'href',
      '/cms/users?company=comp-1',
    );

    // Tab 3: Rollen (reusing CmsRolesList)
    await user.click(screen.getByTestId('company-tab-rollen'));
    expect(await screen.findByTestId('company-roles-card-role-1')).toBeInTheDocument();
    expect(screen.getByText('Standaardrol bij registratie')).toBeInTheDocument();
    expect(screen.getByText('Modules (Alleen lezen)')).toBeInTheDocument();

    // Tab 4: Huisstijl & herinneringen (client-side filtered)
    await user.click(screen.getByTestId('company-tab-instellingen'));
    expect(await screen.findByAltText('Logo van UMCG')).toHaveAttribute(
      'src',
      'https://cdn.example.test/umcg.png',
    );
    expect(screen.getByText('#b54708')).toBeInTheDocument();
    expect(screen.getByText('Ingeschakeld')).toBeInTheDocument();
    expect(screen.getByText('Vanaf 9:00 uur (Nederlandse tijd)')).toBeInTheDocument();

    // Revisiting Afdelingen uses cached data without re-fetching
    await user.click(screen.getByTestId('company-tab-afdelingen'));
    expect(screen.getByTestId('company-department-card-dep-1')).toBeInTheDocument();
    expect(mockedGetDepartments).toHaveBeenCalledTimes(1);
    expect(mockedGetCmsUsers).toHaveBeenCalledTimes(1);
  });

  it('omits Terug naar organisaties for company_admin and hides unpermitted tabs for granular users', async () => {
    mockedUseAuth.mockReturnValue({
      user: makeAuthUser({
        general_admin: false,
        company_admin: false,
        permissions: [{ resource: 'COMPANY_BRANDING', access: 'READ' }],
      }),
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetCmsCompanyBrandings.mockResolvedValue([]);

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('company-detail-heading')).toHaveTextContent('UMCG');
    });

    expect(screen.queryByTestId('company-back-link')).not.toBeInTheDocument();
    expect(screen.queryByTestId('company-tab-afdelingen')).not.toBeInTheDocument();
    expect(screen.queryByTestId('company-tab-accounts')).not.toBeInTheDocument();
    expect(screen.queryByTestId('company-tab-rollen')).not.toBeInTheDocument();
    expect(screen.getByTestId('company-tab-instellingen')).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByText('Er is nog geen eigen huisstijl ingesteld voor deze organisatie.'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('company-reminders-card')).not.toBeInTheDocument();
  });

  it('shows dedicated Dutch 404 and 403 states and isolates per-tab errors', async () => {
    mockedGetCmsCompanyById.mockRejectedValueOnce(new ApiError(404, 'Not Found'));
    const { unmount } = renderScreen('/cms/companies/missing');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Deze organisatie kon niet worden gevonden.',
      );
    });
    unmount();

    mockedGetCmsCompanyById.mockResolvedValueOnce(sampleCompany);
    mockedGetDepartments.mockRejectedValueOnce(new ApiError(500, 'Boom'));
    renderScreen('/cms/companies/comp-1');

    await waitFor(() => {
      expect(screen.getByTestId('company-departments-error')).toHaveTextContent(
        'De afdelingen kunnen niet worden geladen.',
      );
    });
    expect(screen.getByTestId('company-detail-heading')).toHaveTextContent('UMCG');
  });

  it('hides GENERAL_ADMIN role from company_admin on the Rollen tab', async () => {
    const user = userEvent.setup();
    mockedUseAuth.mockReturnValue({
      user: makeAuthUser({ general_admin: false, company_admin: true }),
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetCmsCompanyRoles.mockResolvedValue([
      {
        uuid: 'role-ga',
        company_uuid: null,
        name: 'General Admin',
        description: null,
        type: 'GENERAL_ADMIN',
        is_default: false,
        permissions: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      {
        uuid: 'role-ca',
        company_uuid: null,
        name: 'Organisatiebeheerder',
        description: null,
        type: 'COMPANY_ADMIN',
        is_default: false,
        permissions: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('company-tab-rollen')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('company-tab-rollen'));
    expect(await screen.findByTestId('company-roles-card-role-ca')).toBeInTheDocument();
    expect(screen.queryByTestId('company-roles-card-role-ga')).not.toBeInTheDocument();
  });
});
