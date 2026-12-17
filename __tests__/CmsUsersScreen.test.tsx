import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CmsUsersScreen } from '../src/screens/CmsUsersScreen';
import { AuthUser } from '../src/services/authService';
import { getCmsCompanies } from '../src/services/cmsCompaniesService';
import {
  CmsUserDto,
  getCmsUserDepartments,
  getCmsUsers,
} from '../src/services/cmsUsersService';
import { ApiError } from '../src/services/apiClient';
import { getDepartments } from '../src/services/moduleService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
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

vi.mock('../src/services/cmsCompaniesService', () => ({
  getCmsCompanies: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetCmsUsers = vi.mocked(getCmsUsers);
const mockedGetCmsUserDepartments = vi.mocked(getCmsUserDepartments);
const mockedGetDepartments = vi.mocked(getDepartments);
const mockedGetCmsCompanies = vi.mocked(getCmsCompanies);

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

const sampleUsers: CmsUserDto[] = [
  {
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
    email_verified_at: '2026-01-01T00:00:00Z',
    totp_enabled: false,
  },
  {
    uuid: 'user-2',
    name_first: null,
    name_last: null,
    email: 'nieuw@umcg.nl',
    status: 'ONBOARDING',
    company_uuid: 'comp-1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    email_verified_at: null,
    totp_enabled: false,
  },
  {
    uuid: 'user-3',
    name_first: 'Test',
    name_last: 'Inactief',
    email: '000002@umcg.nl',
    status: 'INACTIVE',
    company_uuid: 'comp-1',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    email_verified_at: '2026-01-01T00:00:00Z',
    totp_enabled: false,
  },
];

function renderScreen(initialPath = '/cms/users') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/cms/users" element={<CmsUsersScreen />} />
        <Route
          path="/cms/users/:id"
          element={<div data-testid="account-detail-route">Account detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsUsersScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedUseAuth.mockReturnValue({
      user: makeAuthUser(),
      token: 'jwt-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetCmsUsers.mockResolvedValue(sampleUsers);
    mockedGetCmsUserDepartments.mockResolvedValue([
      {
        user_uuid: 'user-1',
        department_uuid: 'dep-1',
        created_at: '2026-01-01T00:00:00Z',
        department: { uuid: 'dep-1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      },
    ]);
    mockedGetDepartments.mockResolvedValue([
      { uuid: 'dep-1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      { uuid: 'dep-2', name: 'It-Afdeling', description: null, company_uuid: 'comp-1' },
    ]);
    mockedGetCmsCompanies.mockResolvedValue([
      {
        uuid: 'comp-1',
        name: 'UMCG',
        description: null,
        domain: 'umcg.nl',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
  });

  it('renders Figma account cards under Actief (including ONBOARDING), department labels, and Ga Naar Profiel links', async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByRole('status', { name: 'Accounts laden' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('account-card-user-1')).toBeInTheDocument();
    });

    // Active and Onboarding users appear under Actief; Inactive does not
    expect(screen.getByText('Lauren Karelsma')).toBeInTheDocument();
    expect(within(screen.getByTestId('account-card-user-1')).getByText('Kraamzorg')).toBeInTheDocument();
    expect(screen.getByTestId('account-card-user-2')).toBeInTheDocument();
    expect(screen.getByText('Inwerken')).toBeInTheDocument();
    expect(screen.getByText('E-mail niet bevestigd')).toBeInTheDocument();
    expect(screen.queryByTestId('account-card-user-3')).not.toBeInTheDocument();

    // No unimplemented CRUD buttons on the list screen
    expect(screen.queryByText(/Account toevoegen/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Verwijderen')).not.toBeInTheDocument();

    // Switching to Inactief reveals inactive accounts
    await user.click(screen.getByTestId('accounts-filter-inactive'));
    expect(screen.getByTestId('account-card-user-3')).toBeInTheDocument();
    expect(screen.queryByTestId('account-card-user-1')).not.toBeInTheDocument();

    // Navigating via Ga Naar Profiel opens /cms/users/:id
    await user.click(screen.getByTestId('account-profile-link-user-3'));
    expect(screen.getByTestId('account-detail-route')).toBeInTheDocument();
  });

  it('supports search filtering, empty state clear button, and graceful 403 metadata fallback', async () => {
    const user = userEvent.setup();
    mockedGetCmsUserDepartments.mockRejectedValue(new ApiError(403, 'Forbidden'));

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('account-card-user-1')).toBeInTheDocument();
    });

    // Screen still renders cleanly when user-departments returns 403 (card omits department label)
    expect(within(screen.getByTestId('account-card-user-1')).queryByText('Kraamzorg')).not.toBeInTheDocument();

    await user.type(screen.getByTestId('accounts-search-input'), 'onbekend');
    expect(screen.getByText('Geen accounts gevonden.')).toBeInTheDocument();

    await user.click(screen.getByTestId('accounts-clear-filters-button'));
    expect(screen.getByTestId('account-card-user-1')).toBeInTheDocument();
  });

  it('shows error state with Opnieuw proberen and retries GET /api/cms/users', async () => {
    const user = userEvent.setup();
    mockedGetCmsUsers
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce(sampleUsers);

    renderScreen();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('De accounts kunnen niet worden geladen.');
    });

    await user.click(screen.getByTestId('accounts-retry-button'));

    await waitFor(() => {
      expect(screen.getByTestId('account-card-user-1')).toBeInTheDocument();
    });
  });

  it('honors ?status=inactief and ?department= deep-link query params', async () => {
    renderScreen('/cms/users?status=inactief&department=dep-1');

    await waitFor(() => {
      expect(mockedGetCmsUsers).toHaveBeenCalledWith(
        { companyUuid: undefined, departmentUuid: 'dep-1' },
        'jwt-token',
      );
    });

    expect(screen.getByTestId('accounts-filter-inactive')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('account-card-user-3')).toBeInTheDocument();
  });
});
