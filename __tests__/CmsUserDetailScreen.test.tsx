import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CmsUserDetailScreen } from '../src/screens/CmsUserDetailScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import { getCmsUserRoles } from '../src/services/cmsRolesService';
import {
  CmsUserCaseProgressDto,
  CmsUserDto,
  getCmsUserById,
  getCmsUserCaseProgress,
  getCmsUserDepartments,
} from '../src/services/cmsUsersService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/cmsUsersService', () => ({
  getCmsUserById: vi.fn(),
  getCmsUserDepartments: vi.fn(),
  getCmsUserCaseProgress: vi.fn(),
}));

vi.mock('../src/services/cmsRolesService', () => ({
  getCmsUserRoles: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetCmsUserById = vi.mocked(getCmsUserById);
const mockedGetCmsUserDepartments = vi.mocked(getCmsUserDepartments);
const mockedGetCmsUserCaseProgress = vi.mocked(getCmsUserCaseProgress);
const mockedGetCmsUserRoles = vi.mocked(getCmsUserRoles);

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

const sampleAccount: CmsUserDto = {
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
};

const sampleProgress: CmsUserCaseProgressDto[] = [
  {
    user_uuid: 'user-1',
    case_uuid: 'case-1',
    status: 'DOING',
    started_at: '2026-03-10T10:00:00Z',
    completed_at: null,
    deadline: null,
    current_question_uuid: 'secret-q-uuid-999',
    current_question: { description: 'GEHEIM VRAAGANTWOORD' },
    case: { uuid: 'case-1', name: 'Actief bloedverlies na bevalling', category: 'INWERKEN' },
  },
  {
    user_uuid: 'user-1',
    case_uuid: 'case-2',
    status: 'COMPLETED',
    started_at: '2026-03-01T10:00:00Z',
    completed_at: '2026-03-02T10:00:00Z',
    deadline: null,
    case: { uuid: 'case-2', name: 'Observaties bij de pasgeborene' },
  },
  {
    user_uuid: 'user-1',
    case_uuid: 'case-3',
    status: 'NOT_STARTED',
    started_at: null,
    completed_at: null,
    deadline: null,
    case: { uuid: 'case-3', name: 'Overdracht aan een collega' },
  },
];

function renderScreen(initialPath = '/cms/users/user-1') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/cms/users/:id" element={<CmsUserDetailScreen />} />
        <Route path="/cms/users" element={<div data-testid="users-list-route">Users</div>} />
        <Route
          path="/cms/companies/:id"
          element={<div data-testid="company-detail-route">Company</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsUserDetailScreen', () => {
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
    mockedGetCmsUserById.mockResolvedValue(sampleAccount);
    mockedGetCmsUserDepartments.mockResolvedValue([
      {
        user_uuid: 'user-1',
        department_uuid: 'dep-1',
        created_at: '2026-01-01T00:00:00Z',
        department: { uuid: 'dep-1', name: 'Kraamzorg', description: null, company_uuid: 'comp-1' },
      },
    ]);
    mockedGetCmsUserCaseProgress.mockResolvedValue(sampleProgress);
    mockedGetCmsUserRoles.mockResolvedValue([
      {
        uuid: 'role-1',
        company_uuid: 'comp-1',
        name: 'Inhoudsbeheerder',
        description: 'Beheert modules en casussen',
        type: 'CUSTOM',
        is_default: false,
        permissions: [{ resource: 'MODULES', access: 'WRITE' }],
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);
  });

  it('renders Figma open profile header, color-coded progress filters/cards without leaking answers, and optional Roles section', async () => {
    const user = userEvent.setup();
    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('account-detail-heading')).toHaveTextContent('Lauren Karelsma');
    });

    expect(await screen.findByTestId('account-departments-line')).toHaveTextContent(
      'Afdeling: Kraamzorg',
    );
    expect(screen.getByTestId('account-email-line')).toHaveTextContent('Email: 289398@umcg.nl');
    expect(screen.getByTestId('account-status-line')).toHaveTextContent('Status: Actief');
    expect(screen.getByTestId('account-company-link')).toHaveAttribute('href', '/cms/companies/comp-1');

    // All 3 progress cards render under Alle Casussen
    await waitFor(() => {
      expect(screen.getByTestId('progress-card-case-1')).toBeInTheDocument();
    });
    expect(screen.getByTestId('progress-card-case-2')).toBeInTheDocument();
    expect(screen.getByTestId('progress-card-case-3')).toBeInTheDocument();
    expect(screen.getByText('Inwerken')).toBeInTheDocument();

    // Strict privacy check: current_question and its UUID never appear in the DOM
    expect(screen.queryByText(/secret-q-uuid-999/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/GEHEIM VRAAGANTWOORD/i)).not.toBeInTheDocument();

    // Filter to Afgerond
    await user.click(screen.getByTestId('progress-filter-completed'));
    expect(screen.getByTestId('progress-card-case-2')).toBeInTheDocument();
    expect(screen.queryByTestId('progress-card-case-1')).not.toBeInTheDocument();

    // Compact Rol header line renders with no bottom Rollen card
    expect(await screen.findByTestId('account-role-line')).toHaveTextContent(
      'Rol: Inhoudsbeheerder',
    );
    expect(screen.queryByRole('heading', { name: 'Rollen' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('account-roles-card-role-1')).not.toBeInTheDocument();
  });

  it('shows compact Rol: Verpleegkundige in header when user has no CMS roles', async () => {
    mockedGetCmsUserRoles.mockResolvedValue([]);
    renderScreen();

    expect(await screen.findByTestId('account-role-line')).toHaveTextContent(
      'Rol: Verpleegkundige',
    );
    expect(screen.queryByRole('heading', { name: 'Rollen' })).not.toBeInTheDocument();
  });

  it('hides optional progress and roles sections when the user only has USERS: READ', async () => {
    mockedUseAuth.mockReturnValue({
      user: makeAuthUser({
        general_admin: false,
        company_admin: false,
        permissions: [{ resource: 'USERS', access: 'READ' }],
      }),
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('account-detail-heading')).toHaveTextContent('Lauren Karelsma');
    });

    expect(mockedGetCmsUserCaseProgress).not.toHaveBeenCalled();
    expect(mockedGetCmsUserRoles).not.toHaveBeenCalled();
    expect(screen.queryByTestId('progress-filter-all')).not.toBeInTheDocument();
    expect(screen.queryByText('Rollen')).not.toBeInTheDocument();
  });

  it('shows dedicated Dutch 404 and 403 states with Terug naar accounts', async () => {
    mockedGetCmsUserById.mockRejectedValueOnce(new ApiError(404, 'Not Found'));
    const { unmount } = renderScreen('/cms/users/missing-id');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Dit account kon niet worden gevonden.');
    });
    expect(screen.getByRole('link', { name: 'Terug naar accounts' })).toHaveAttribute(
      'href',
      '/cms/users',
    );

    unmount();

    mockedGetCmsUserById.mockRejectedValueOnce(new ApiError(403, 'Forbidden'));
    renderScreen('/cms/users/forbidden-id');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Je hebt geen toegang tot dit account.');
    });
  });

  it('isolates progress fetch errors with a section retry button while keeping profile details visible', async () => {
    const user = userEvent.setup();
    mockedGetCmsUserCaseProgress
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce(sampleProgress);

    renderScreen();

    await waitFor(() => {
      expect(screen.getByTestId('progress-error')).toHaveTextContent(
        'De casusvoortgang kan niet worden geladen.',
      );
    });
    expect(screen.getByTestId('account-detail-heading')).toHaveTextContent('Lauren Karelsma');

    await user.click(screen.getByTestId('progress-retry-button'));
    await waitFor(() => {
      expect(screen.getByTestId('progress-card-case-1')).toBeInTheDocument();
    });
  });
});
