import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { TheoryOverviewScreen } from '../src/screens/TheoryOverviewScreen';
import { ApiError } from '../src/services/apiClient';
import {
  CourseModule,
  CourseTheory,
  getModule,
  listModuleTheories,
} from '../src/services/coursesService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/coursesService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/coursesService')>(
    '../src/services/coursesService',
  );
  return {
    ...actual,
    getModule: vi.fn(),
    listModuleTheories: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModule = vi.mocked(getModule);
const mockedListModuleTheories = vi.mocked(listModuleTheories);

function makeModule(overrides?: Partial<CourseModule>): CourseModule {
  return {
    uuid: 'mod-kraam',
    department_uuid: 'dep-1',
    title: 'Inwerken kraamafdeling',
    description: null,
    estimated_study_time: 30,
    certificate_enabled: true,
    ...overrides,
  };
}

function makeTheory(overrides: Partial<CourseTheory>): CourseTheory {
  return {
    uuid: 't-1',
    module_uuid: 'mod-kraam',
    name: 'Basiscontroles',
    description: '<p>Controleer <strong>pols</strong> en temperatuur.</p>',
    estimated_study_time: 10,
    sort_index: 0,
    status: 'PUBLISHED',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/modules/mod-kraam/theories']}>
      <Routes>
        <Route path="/theorie" element={<div data-testid="theory-picker">Modules</div>} />
        <Route path="/modules/:moduleId/theories" element={<TheoryOverviewScreen />} />
        <Route
          path="/modules/:moduleId/theories/:theoryId"
          element={<div data-testid="theory-reader-placeholder">Leesscherm</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('TheoryOverviewScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u-1',
        name_first: 'Emma',
        name_last: 'de Vries',
        email: 'emma@umcg.nl',
        status: 'ONBOARDING',
        company_uuid: 'c-1',
        created: '2026-12-01T10:00:00Z',
        totp_enabled: false,
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('loads theories in sort_index order with search, clear search, pagination, and navigation', async () => {
    mockedGetModule.mockResolvedValueOnce(makeModule());
    mockedListModuleTheories.mockResolvedValueOnce([
      makeTheory({ uuid: 't-7', name: 'Onderwerp 7', sort_index: 6 }),
      makeTheory({
        uuid: 't-1',
        name: 'Vitale controles',
        description: '<p>Let op de <strong>bloeddruk</strong>.</p>',
        estimated_study_time: 12,
        sort_index: 0,
      }),
      makeTheory({ uuid: 't-2', name: null, description: null, estimated_study_time: null, sort_index: 1 }),
      makeTheory({ uuid: 't-3', name: 'Onderwerp 3', sort_index: 2 }),
      makeTheory({ uuid: 't-4', name: 'Onderwerp 4', sort_index: 3 }),
      makeTheory({ uuid: 't-5', name: 'Onderwerp 5', sort_index: 4 }),
      makeTheory({ uuid: 't-6', name: 'Onderwerp 6', sort_index: 5 }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    expect(await screen.findByTestId('theory-overview-heading')).toHaveTextContent(
      'Theorie bekijken',
    );
    expect(within(screen.getByTestId('header-brand-button')).getByText('Inwerken kraamafdeling')).toBeInTheDocument();
    expect(
      screen.getByText('Lees de theorie in je eigen tempo. De tijden zijn een schatting.'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('theory-count')).toHaveTextContent('6 van 7 onderwerpen');

    const firstCard = screen.getByTestId('theory-card-t-1');
    expect(firstCard).toHaveTextContent('Theorie');
    expect(firstCard).toHaveTextContent('Vitale controles');
    expect(firstCard).toHaveTextContent('Let op de bloeddruk.');
    expect(firstCard).toHaveTextContent('Geschatte tijd: 12 min');
    expect(firstCard.textContent).not.toContain('<p>');

    const untitledCard = screen.getByTestId('theory-card-t-2');
    expect(untitledCard).toHaveTextContent('Naamloze theorie');
    expect(untitledCard).not.toHaveTextContent('Geschatte tijd:');

    expect(screen.queryByTestId('theory-card-t-7')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('pagination-next'));
    expect(screen.getByTestId('theory-count')).toHaveTextContent('1 van 7 onderwerpen');
    expect(screen.getByTestId('theory-card-t-7')).toBeInTheDocument();

    const searchInput = screen.getByTestId('theory-search-input');
    await user.type(searchInput, 'onvindbaar');
    expect(screen.getByTestId('theory-search-empty')).toHaveTextContent(
      'Geen theorie gevonden voor deze zoekopdracht.',
    );

    await user.click(screen.getByTestId('clear-theory-search-button'));
    expect(searchInput).toHaveValue('');
    expect(screen.getByTestId('theory-count')).toHaveTextContent('6 van 7 onderwerpen');

    await user.type(searchInput, 'bloeddruk');
    expect(screen.getByTestId('theory-count')).toHaveTextContent('1 van 1 onderwerp');
    await user.click(screen.getByTestId('theory-action-t-1'));
    expect(screen.getByTestId('theory-reader-placeholder')).toBeInTheDocument();
  });

  it('shows a neutral empty state when the module has no published theories', async () => {
    mockedGetModule.mockResolvedValueOnce(makeModule());
    mockedListModuleTheories.mockResolvedValueOnce([]);

    renderOverview();

    expect(await screen.findByTestId('theory-overview-empty')).toHaveTextContent(
      'Er is nog geen theorie beschikbaar voor deze module.',
    );
    expect(screen.queryByTestId('theory-search-input')).not.toBeInTheDocument();
  });

  it('shows an error alert with retry and back to modules button', async () => {
    mockedGetModule
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce(makeModule());
    mockedListModuleTheories
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce([makeTheory({ uuid: 't-1' })]);

    const user = userEvent.setup();
    renderOverview();

    const errorBox = await screen.findByTestId('theory-overview-error');
    expect(within(errorBox).getByRole('alert')).toBeInTheDocument();
    expect(screen.getByTestId('theory-overview-error-back-button')).toBeInTheDocument();

    await user.click(screen.getByTestId('theory-overview-retry-button'));
    expect(await screen.findByTestId('theory-card-t-1')).toBeInTheDocument();

    await user.click(screen.getByTestId('back-to-modules-button'));
    expect(screen.getByTestId('theory-picker')).toBeInTheDocument();
  });
});
