import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LearnerModulePicker } from '../src/components/LearnerModulePicker';
import { useAuth } from '../src/context/AuthContext';
import { ApiError } from '../src/services/apiClient';
import { CourseModule, listModules } from '../src/services/coursesService';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/coursesService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/coursesService')>(
    '../src/services/coursesService',
  );
  return {
    ...actual,
    listModules: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedListModules = vi.mocked(listModules);

function renderPicker(props?: {
  headerTitle?: string;
  heading?: string;
  subtitle?: string;
  actionLabel?: string;
  getModulePath?: (moduleId: string) => string;
  actionTestIdPrefix?: string;
  initialEntry?: string;
}) {
  return render(
    <MemoryRouter initialEntries={[props?.initialEntry ?? '/theorie']}>
      <Routes>
        <Route
          path="/theorie"
          element={
            <LearnerModulePicker
              headerTitle={props?.headerTitle ?? 'Theorie'}
              heading={props?.heading ?? 'Kies een module voor theorie'}
              subtitle={
                props?.subtitle ?? 'Kies een module om de theorie in je eigen tempo te lezen.'
              }
              actionLabel={props?.actionLabel ?? 'Bekijk theorie'}
              getModulePath={props?.getModulePath ?? ((id) => `/modules/${id}/theories`)}
              actionTestIdPrefix={props?.actionTestIdPrefix}
            />
          }
        />
        <Route
          path="/eindtoets"
          element={
            <LearnerModulePicker
              headerTitle="Eindtoets"
              heading="Kies een module voor een eindtoets"
              subtitle="Kies een module om de eindtoets te starten."
              actionLabel="Bekijk eindtoets"
              getModulePath={(id) => `/modules/${id}/eindtoets`}
              actionTestIdPrefix="exam-module-button"
            />
          }
        />
        <Route path="/menu" element={<div data-testid="menu-placeholder">Menu</div>} />
        <Route
          path="/modules/:moduleId/theories"
          element={<div data-testid="theory-overview-placeholder">Theorie overzicht</div>}
        />
        <Route
          path="/modules/:moduleId/eindtoets"
          element={<div data-testid="exam-overview-placeholder">Eindtoets overzicht</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LearnerModulePicker', () => {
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

  it('shows loading state and renders live module cards with optional fields and action button', async () => {
    let resolveModules!: (value: Awaited<ReturnType<typeof listModules>>) => void;
    mockedListModules.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveModules = resolve;
        }),
    );

    const user = userEvent.setup();
    renderPicker();

    expect(screen.getByTestId('module-picker-loading')).toHaveAttribute('role', 'status');
    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('Theorie')).toBeInTheDocument();
    expect(screen.getByTestId('module-picker-heading')).toHaveTextContent(
      'Kies een module voor theorie',
    );
    expect(
      screen.getByText('Kies een module om de theorie in je eigen tempo te lezen.'),
    ).toBeInTheDocument();

    resolveModules([
      {
        uuid: 'mod-kraam',
        department_uuid: 'dep-1',
        title: 'Inwerken kraamafdeling',
        description: '<p>Basiskennis voor de kraamafdeling.</p><p>Lees rustig door.</p>',
        estimated_study_time: 30,
        certificate_enabled: true,
      },
      {
        uuid: 'mod-untitled',
        department_uuid: 'dep-1',
        title: '   ',
        description: null,
        estimated_study_time: 0,
        certificate_enabled: false,
      },
    ]);

    const kraamCard = await screen.findByTestId('module-picker-card-mod-kraam');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('2 van 2 modules');
    expect(within(kraamCard).getByText('Module')).toBeInTheDocument();
    expect(within(kraamCard).getByText('Met certificaat')).toBeInTheDocument();
    expect(within(kraamCard).getByText('Inwerken kraamafdeling')).toBeInTheDocument();
    expect(
      within(kraamCard).getByText('Basiskennis voor de kraamafdeling. Lees rustig door.'),
    ).toBeInTheDocument();
    expect(within(kraamCard).getByText('Geschatte tijd: 30 min')).toBeInTheDocument();

    const kraamButton = within(kraamCard).getByTestId('module-picker-button-mod-kraam');
    expect(kraamButton).toHaveTextContent('Bekijk theorie');
    expect(kraamButton).toHaveClass('overview-card-action--primary');

    const untitledCard = screen.getByTestId('module-picker-card-mod-untitled');
    expect(within(untitledCard).getByText('Module')).toBeInTheDocument();
    expect(within(untitledCard).queryByText('Met certificaat')).not.toBeInTheDocument();
    expect(within(untitledCard).getByText('Module 2')).toBeInTheDocument();
    expect(within(untitledCard).queryByText(/Geschatte tijd:/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('module-picker-button-draft-module-3')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('help-button'));
    expect(screen.getByTestId('module-picker-info')).toHaveTextContent(
      'Hulp en uitleg worden in een volgende sprint toegevoegd.',
    );

    await user.click(kraamButton);
    expect(screen.getByTestId('theory-overview-placeholder')).toBeInTheDocument();
  });

  it('filters modules via search and restores them when clearing search', async () => {
    mockedListModules.mockResolvedValueOnce([
      {
        uuid: 'mod-kraam',
        department_uuid: 'dep-1',
        title: 'Inwerken kraamafdeling',
        description: '<p>Zorg rondom moeder en kind.</p>',
        estimated_study_time: 30,
        certificate_enabled: true,
      },
      {
        uuid: 'mod-acute',
        department_uuid: 'dep-1',
        title: 'Acute zorg',
        description: '<p>Direct handelen bij bloedingen.</p>',
        estimated_study_time: 20,
        certificate_enabled: false,
      },
    ]);

    const user = userEvent.setup();
    renderPicker();

    await screen.findByTestId('module-picker-grid');
    const searchInput = screen.getByTestId('module-picker-search-input');

    await user.type(searchInput, 'bloedingen');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('1 van 1 module');
    expect(screen.queryByTestId('module-picker-card-mod-kraam')).not.toBeInTheDocument();
    expect(screen.getByTestId('module-picker-card-mod-acute')).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'onvindbaar');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('0 van 0 modules');
    expect(screen.getByTestId('module-picker-search-empty')).toHaveTextContent(
      'Geen modules gevonden voor deze zoekopdracht.',
    );

    await user.click(screen.getByTestId('module-picker-clear-search-button'));
    expect(searchInput).toHaveValue('');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('2 van 2 modules');
    expect(screen.getByTestId('module-picker-card-mod-kraam')).toBeInTheDocument();
  });

  it('paginates with 6 modules per page and keeps stable fallback titles', async () => {
    const manyModules: CourseModule[] = Array.from({ length: 8 }, (_, index) => ({
      uuid: `mod-${index + 1}`,
      department_uuid: 'dep-1',
      title: index === 6 ? null : `Onderwerp ${index + 1}`,
      description: `Uitleg voor onderdeel ${index + 1}`,
      estimated_study_time: 15,
      certificate_enabled: false,
    }));
    mockedListModules.mockResolvedValueOnce(manyModules);

    const user = userEvent.setup();
    renderPicker();

    await screen.findByTestId('module-picker-grid');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('6 van 8 modules');
    expect(screen.getByTestId('pagination-prev')).toBeDisabled();
    expect(screen.getByTestId('pagination-next')).not.toBeDisabled();
    expect(screen.queryByTestId('module-picker-card-mod-7')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('pagination-page-2'));
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('2 van 8 modules');
    expect(screen.getByTestId('pagination-next')).toBeDisabled();
    expect(screen.getByTestId('module-picker-card-mod-7')).toHaveTextContent('Module 7');
    expect(screen.getByTestId('module-picker-card-mod-8')).toHaveTextContent('Onderwerp 8');

    await user.type(screen.getByTestId('module-picker-search-input'), 'Onderwerp 1');
    expect(screen.getByTestId('module-picker-count')).toHaveTextContent('1 van 1 module');
    expect(screen.getByTestId('module-picker-card-mod-1')).toBeInTheDocument();
    expect(screen.queryByTestId('pagination-prev')).not.toBeInTheDocument();
  });

  it('shows the Dutch empty state when no modules are returned', async () => {
    mockedListModules.mockResolvedValueOnce([]);

    renderPicker();

    expect(await screen.findByTestId('module-picker-empty')).toHaveTextContent(
      'Er zijn nog geen modules beschikbaar voor jouw afdeling.',
    );
  });

  it('shows an error alert with retry and navigates back to /menu', async () => {
    mockedListModules
      .mockRejectedValueOnce(new ApiError(500, 'Server error'))
      .mockResolvedValueOnce([
        {
          uuid: 'mod-1',
          department_uuid: 'dep-1',
          title: 'Acute zorg',
          description: null,
          estimated_study_time: 20,
          certificate_enabled: false,
        },
      ]);

    const user = userEvent.setup();
    renderPicker();

    const errorContainer = await screen.findByTestId('module-picker-error');
    expect(within(errorContainer).getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByTestId('module-picker-retry-button'));
    await waitFor(() => {
      expect(screen.getByTestId('module-picker-card-mod-1')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('back-to-menu-button'));
    expect(screen.getByTestId('menu-placeholder')).toBeInTheDocument();
  });

  it('supports reuse for other learner routes such as /eindtoets', async () => {
    mockedListModules.mockResolvedValueOnce([
      {
        uuid: 'mod-exam',
        department_uuid: 'dep-1',
        title: 'Kraamzorg',
        description: null,
        estimated_study_time: 20,
        certificate_enabled: true,
      },
    ]);

    const user = userEvent.setup();
    renderPicker({ initialEntry: '/eindtoets' });

    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('Eindtoets')).toBeInTheDocument();
    expect(screen.getByTestId('module-picker-heading')).toHaveTextContent(
      'Kies een module voor een eindtoets',
    );

    const moduleButton = await screen.findByTestId('exam-module-button-mod-exam');
    expect(moduleButton).toHaveTextContent('Bekijk eindtoets');
    await user.click(moduleButton);
    expect(screen.getByTestId('exam-overview-placeholder')).toBeInTheDocument();
  });
});
