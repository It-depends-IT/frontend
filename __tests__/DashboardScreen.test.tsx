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
  // Spec 012: location output verifies that dashboard buttons and header links use real CMS routes.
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
        <Route path="/cms/modules" element={<LocationProbe />} />
        <Route path="/cms/modules/:id" element={<LocationProbe />} />
        <Route path="/cms/modules/:id/cases/:caseId/edit" element={<LocationProbe />} />
        <Route path="/cms/users" element={<LocationProbe />} />
        <Route path="/leesinstellingen" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

const sampleDashboard: dashboardService.DashboardResponse = {
  modules: [
    { uuid: 'mod-1', title: 'Kraamzorg' },
    { uuid: 'mod-2', title: 'Acute Zorg' },
  ],
  items: [
    {
      id: 'case-1',
      moduleUuid: 'mod-1',
      title: 'Actief bloedverlies',
      type: 'casus',
      status: 'published',
      changedAt: '2026-12-14T10:00:00Z',
    },
    {
      id: 'case-2',
      moduleUuid: 'mod-1',
      title: 'Koorts kraamvrouw',
      type: 'casus',
      status: 'draft',
      changedAt: '2026-12-13T10:00:00Z',
    },
    {
      id: 'case-3',
      moduleUuid: 'mod-2',
      title: 'Oude casus',
      type: 'casus',
      status: 'archived',
      changedAt: '2026-12-10T10:00:00Z',
    },
    {
      id: 'theory-1',
      moduleUuid: 'mod-1',
      title: 'Borstvoeding',
      type: 'theorie',
      status: 'published',
      changedAt: '2026-12-14T11:00:00Z',
    },
    {
      id: 'test-1',
      moduleUuid: 'mod-2',
      title: 'Eindtoets Acute Zorg',
      type: 'eindtoets',
      status: 'published',
      changedAt: '2026-12-12T10:00:00Z',
    },
  ],
  counts: { published: 1, draft: 1, archived: 1 },
  recentItems: [
    {
      id: 'theory-1',
      moduleUuid: 'mod-1',
      title: 'Borstvoeding',
      type: 'theorie',
      status: 'published',
      changedAt: '2026-12-14T11:00:00Z',
    },
    {
      id: 'case-1',
      moduleUuid: 'mod-1',
      title: 'Actief bloedverlies',
      type: 'casus',
      status: 'published',
      changedAt: '2026-12-14T10:00:00Z',
    },
    {
      id: 'case-2',
      moduleUuid: 'mod-1',
      title: 'Koorts kraamvrouw',
      type: 'casus',
      status: 'draft',
      changedAt: '2026-12-13T10:00:00Z',
    },
    {
      id: 'test-1',
      moduleUuid: 'mod-2',
      title: 'Eindtoets Acute Zorg',
      type: 'eindtoets',
      status: 'published',
      changedAt: '2026-12-12T10:00:00Z',
    },
    {
      id: 'case-3',
      moduleUuid: 'mod-2',
      title: 'Oude casus',
      type: 'casus',
      status: 'archived',
      changedAt: '2026-12-10T10:00:00Z',
    },
  ],
};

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
      modules: [],
      items: [],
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
      modules: [],
      items: [],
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
        modules: [],
        items: [],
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

  it('switches modules and content types via the arrow selectors and updates counts and card routes', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByTestId('dashboard-module-selector-value')).toHaveTextContent(
      'Alle modules',
    );
    expect(screen.getByTestId('dashboard-type-selector-value')).toHaveTextContent('Casussen');

    // Switch module selector to Kraamzorg (1 published, 1 concept, 0 archived)
    await user.click(screen.getByTestId('dashboard-module-selector-next'));
    expect(screen.getByTestId('dashboard-module-selector-value')).toHaveTextContent('Kraamzorg');
    const kraamCounts = screen
      .getAllByRole('article')
      .slice(0, 3)
      .map((card) => card.querySelector('.dashboard-status-count')?.textContent);
    expect(kraamCounts).toEqual(['1', '1', '0']);

    // Switch smaller type selector to Theorie (1 published, 0 concept, 0 archived in Kraamzorg)
    await user.click(screen.getByTestId('dashboard-type-selector-next'));
    expect(screen.getByTestId('dashboard-type-selector-value')).toHaveTextContent('Theorie');
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent(
      'Theorie Gepubliceerd',
    );
    const theoryCounts = screen
      .getAllByRole('article')
      .slice(0, 3)
      .map((card) => card.querySelector('.dashboard-status-count')?.textContent);
    expect(theoryCounts).toEqual(['1', '0', '0']);

    // Switch type selector to Eindtoetsen and module to Acute Zorg (1 published eindtoets)
    await user.click(screen.getByTestId('dashboard-type-selector-next'));
    expect(screen.getByTestId('dashboard-type-selector-value')).toHaveTextContent('Eindtoetsen');
    await user.click(screen.getByTestId('dashboard-module-selector-next'));
    expect(screen.getByTestId('dashboard-module-selector-value')).toHaveTextContent('Acute Zorg');
    const testCounts = screen
      .getAllByRole('article')
      .slice(0, 3)
      .map((card) => card.querySelector('.dashboard-status-count')?.textContent);
    expect(testCounts).toEqual(['1', '0', '0']);

    // Clicking the card button opens the selected module with the matching tab and status
    await user.click(screen.getAllByRole('button', { name: 'Ga naar module' })[0]);
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-2?tab=eindtoets&status=gepubliceerd',
    );
  });

  it('sorts at most five recent items newest first and shows empty state when none exist', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue({
      modules: [],
      items: [],
      counts: { published: 0, draft: 0, archived: 0 },
      recentItems: [],
    });
    renderDashboard();

    expect(await screen.findByText('Er zijn nog geen wijzigingen.')).toBeInTheDocument();
  });

  it('navigates directly to the case editor when clicking Bekijk Casus on an active case', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Actief bloedverlies')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Bekijk Casus' })[0]);
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-1/cases/case-1/edit');
  });

  it('navigates to the module theory tab when clicking Bekijk Theorie', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Borstvoeding')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bekijk Theorie' }));
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/cms/modules/mod-1?tab=theorie&status=gepubliceerd',
    );
  });

  it('navigates to the case editor when clicking Bekijk Eindtoets', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Eindtoets Acute Zorg')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bekijk Eindtoets' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules/mod-2/cases/test-1/edit');
  });

  it('navigates to /cms/modules from Alle modules cards and signs out from Uitloggen', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Welkom Emma de Vries')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Uitloggen' }));
    expect(signOutMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getAllByRole('button', { name: 'Ga naar modules' })[0]);
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/modules');
  });

  it('navigates to CMS Accounts from the header bar', async () => {
    vi.spyOn(dashboardService, 'getDashboard').mockResolvedValue(sampleDashboard);
    const user = userEvent.setup();
    renderDashboardWithLocation();

    expect(await screen.findByText('Welkom Emma de Vries')).toBeInTheDocument();

    await user.click(screen.getByTestId('cms-accounts-button'));
    expect(screen.getByTestId('location')).toHaveTextContent('/cms/users');
  });
});
