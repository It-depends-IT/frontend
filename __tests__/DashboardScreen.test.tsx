import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { DashboardScreen } from '../src/screens/DashboardScreen';
import * as dashboardService from '../src/services/dashboardService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

// Keep the component test focused on the dashboard route and auth context.
function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardScreen />
    </MemoryRouter>,
  );
}

function LocationProbe() {
  // This test probe makes React Router navigation visible without adding app routes.
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

function renderDashboardWithLocation() {
  // Spec 012: location output verifies that dashboard buttons and header links use the required routes.
  return render(
    <MemoryRouter initialEntries={['/cms']}>
      <Routes>
        <Route
          path="/cms"
          element={
            <>
              <DashboardScreen />
              <LocationProbe />
            </>
          }
        />
        <Route path="/modules" element={<LocationProbe />} />
        <Route path="/modules/casus/:id" element={<LocationProbe />} />
        <Route path="/modules/theorie/:id" element={<LocationProbe />} />
        <Route path="/cms/modules" element={<LocationProbe />} />
        <Route path="/cms/users" element={<LocationProbe />} />
        <Route path="/leesinstellingen" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DashboardScreen', () => {
  const signOutMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    signOutMock.mockClear();
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u1',
        name_first: 'Emma',
        name_last: 'de Vries',
        email: 'emma@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'c1',
        created: '2026-01-01',
        totp_enabled: false,
      },
      token: 'token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: signOutMock,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the header, a complete loading state, and dashboard counts in order', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 4, draft: 2, archived: 0 },
      recentItems: [],
    });
    renderDashboard();

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Kraamafdeling Oefenen')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Dashboard laden' })).toBeInTheDocument();
    expect(await screen.findByText('Welkom Emma de Vries')).toBeInTheDocument();

    const cardHeadings = screen
      .getAllByRole('heading', { level: 2 })
      .slice(0, 3)
      .map((heading) => heading.textContent?.replace(/\s+/g, ' ').trim());
    expect(cardHeadings).toEqual([
      'Casussen Gepubliceerd',
      'Casussen Concept',
      'Casussen Gearchiveerd',
    ]);
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('shows only Welkom when user name fields are missing', async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u2',
        name_first: null,
        name_last: null,
        email: 'admin@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'c1',
        created: '2026-01-01',
        totp_enabled: false,
      },
      token: 'token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: signOutMock,
    });
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 0, draft: 0, archived: 0 },
      recentItems: [],
    });

    renderDashboard();

    expect(await screen.findByRole('heading', { level: 1, name: 'Welkom' })).toBeInTheDocument();
  });

  it('shows the retry error and repeats the same request', async () => {
    const getDashboard = vi
      .spyOn(dashboardService, 'getDashboard')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        counts: { published: 1, draft: 0, archived: 0 },
        recentItems: [],
      });
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(getDashboard).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText('Gepubliceerd')).toBeInTheDocument();
  });

  it('sorts at most five recent items newest first with undated items last', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 4, draft: 0, archived: 0 },
      recentItems: [
        { id: 'undated', title: 'Casus zonder datum', type: 'casus', changedAt: null },
        { id: 'old', title: 'Oude casus', type: 'casus', changedAt: '2026-01-01T10:00:00Z' },
        { id: 'new', title: 'Nieuwe theorie', type: 'theorie', changedAt: '2026-11-23T10:00:00Z' },
        { id: 'mid-1', title: 'Middelste casus', type: 'casus', changedAt: '2026-11-22T10:00:00Z' },
        { id: 'mid-2', title: 'Tweede theorie', type: 'theorie', changedAt: '2026-11-21T10:00:00Z' },
        { id: 'mid-3', title: 'Derde casus', type: 'casus', changedAt: '2026-11-20T10:00:00Z' },
      ],
    });
    renderDashboard();

    expect(await screen.findByText('Nieuwe theorie')).toBeInTheDocument();
    const titles = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(titles).toEqual([
      'Nieuwe theorie',
      'Middelste casus',
      'Tweede theorie',
      'Derde casus',
      'Oude casus',
    ]);
    expect(screen.queryByText('Casus zonder datum')).not.toBeInTheDocument();
  });

  it('shows the empty text when no recent items exist', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 0, draft: 0, archived: 0 },
      recentItems: [],
    });
    renderDashboard();

    expect(await screen.findByText('Er zijn nog geen wijzigingen.')).toBeInTheDocument();
  });

  it('formats today, yesterday, older, and unknown dates and navigates via buttons', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 2, draft: 1, archived: 0 },
      recentItems: [
        { id: 'today', title: 'Vandaag casus', type: 'casus', changedAt: new Date().toISOString() },
        {
          id: 'yesterday',
          title: 'Gisteren theorie',
          type: 'theorie',
          changedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        },
        { id: 'old', title: 'Oude casus', type: 'casus', changedAt: '2026-11-21T10:00:00Z' },
        { id: 'unknown', title: 'Onbekende theorie', type: 'theorie', changedAt: null },
      ],
    });
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Vandaag')).toBeInTheDocument();
    expect(screen.getByText('Gisteren')).toBeInTheDocument();
    expect(screen.getByText('21-11-2026')).toBeInTheDocument();
    expect(screen.getByText('Datum onbekend')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Bekijk Casus' })[0]);
    expect(screen.getByTestId('location')).toHaveTextContent('/modules/casus/today');
  });

  it('navigates from status cards and header links and signs out from Uitloggen', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 6, draft: 3, archived: 0 },
      recentItems: [],
    });
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Welkom Emma de Vries')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Uitloggen' }));
    expect(signOutMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getAllByRole('button', { name: 'Ga naar modules' })[1]);
    expect(screen.getByTestId('location')).toHaveTextContent('/modules?status=concept');
  });

  it('navigates to CMS Accounts from the header bar', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      counts: { published: 0, draft: 0, archived: 0 },
      recentItems: [],
    });
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Welkom Emma de Vries')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-accounts-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/users');
  });
});
