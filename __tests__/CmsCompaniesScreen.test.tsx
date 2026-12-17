import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CmsCompaniesScreen } from '../src/screens/CmsCompaniesScreen';
import { ApiError } from '../src/services/apiClient';
import { AuthUser } from '../src/services/authService';
import { CmsCompanyDto, getCmsCompanies } from '../src/services/cmsCompaniesService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/cmsCompaniesService', () => ({
  getCmsCompanies: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetCmsCompanies = vi.mocked(getCmsCompanies);

function makeGeneralAdmin(): AuthUser {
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
  };
}

const sampleCompanies: CmsCompanyDto[] = [
  {
    uuid: 'comp-1',
    name: 'UMCG',
    description: 'Universitair Medisch Centrum Groningen',
    domain: 'umcg.nl',
    created_at: '2026-01-10T00:00:00Z',
    updated_at: '2026-01-12T00:00:00Z',
  },
  {
    uuid: 'comp-2',
    name: null,
    description: null,
    domain: null,
    created_at: '2026-02-05T00:00:00Z',
    updated_at: '2026-02-05T00:00:00Z',
  },
];

function renderScreen() {
  return render(
    <MemoryRouter initialEntries={['/cms/companies']}>
      <Routes>
        <Route path="/cms/companies" element={<CmsCompaniesScreen />} />
        <Route
          path="/cms/companies/:id"
          element={<div data-testid="company-detail-route">Company detail</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CmsCompaniesScreen', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedUseAuth.mockReturnValue({
      user: makeGeneralAdmin(),
      token: 'jwt-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetCmsCompanies.mockResolvedValue(sampleCompanies);
  });

  it('renders Figma-style company cards, fallback labels, search filtering, and Ga Naar Organisatie links', async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(screen.getByRole('status', { name: 'Organisaties laden' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('company-card-comp-1')).toBeInTheDocument();
    });

    expect(screen.getByTestId('cms-companies-button')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('UMCG')).toBeInTheDocument();
    expect(screen.getByText('umcg.nl')).toBeInTheDocument();
    expect(screen.getByText('Naamloze organisatie')).toBeInTheDocument();
    expect(screen.getByText('Geen e-maildomein')).toBeInTheDocument();
    expect(screen.getByText('Aangemaakt op 05-02-2026')).toBeInTheDocument();

    // No unimplemented CRUD buttons on the list screen
    expect(screen.queryByText(/Organisatie toevoegen/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Verwijderen')).not.toBeInTheDocument();

    await user.type(screen.getByTestId('companies-search-input'), 'onbekend');
    expect(screen.getByText('Geen organisaties gevonden.')).toBeInTheDocument();

    await user.click(screen.getByTestId('companies-clear-search-button'));
    expect(screen.getByTestId('company-card-comp-1')).toBeInTheDocument();

    await user.click(screen.getByTestId('company-detail-link-comp-1'));
    expect(screen.getByTestId('company-detail-route')).toBeInTheDocument();
  });

  it('shows error state with Opnieuw proberen and retries GET /api/cms/companies', async () => {
    const user = userEvent.setup();
    mockedGetCmsCompanies
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce(sampleCompanies);

    renderScreen();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'De organisaties kunnen niet worden geladen.',
      );
    });

    await user.click(screen.getByTestId('companies-retry-button'));
    await waitFor(() => {
      expect(screen.getByTestId('company-card-comp-1')).toBeInTheDocument();
    });
  });
});
