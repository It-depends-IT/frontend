import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { TheoryReaderScreen } from '../src/screens/TheoryReaderScreen';
import { ApiError } from '../src/services/apiClient';
import {
  CourseModule,
  CourseTheory,
  getModule,
  getModuleTheory,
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
    getModuleTheory: vi.fn(),
    listModuleTheories: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModule = vi.mocked(getModule);
const mockedGetModuleTheory = vi.mocked(getModuleTheory);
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
    description:
      '<h2>Vitale functies</h2><p>Lees <strong>rustig</strong> door. <script>alert(1)</script><a href="javascript:alert(2)">Onveilig</a> <a href="https://umcg.nl">UMCG</a></p>',
    estimated_study_time: 10,
    sort_index: 0,
    status: 'PUBLISHED',
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

function renderReader(initialEntry = '/modules/mod-kraam/theories/t-1') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/modules/:moduleId/theories"
          element={<div data-testid="theory-overview-placeholder">Overzicht</div>}
        />
        <Route path="/modules/:moduleId/theories/:theoryId" element={<TheoryReaderScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('TheoryReaderScreen', () => {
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

  it('renders sanitized rich text and navigates across previous, next, and overview', async () => {
    const first = makeTheory({ uuid: 't-1', name: 'Deel een', sort_index: 0 });
    const second = makeTheory({
      uuid: 't-2',
      name: 'Deel twee',
      description: '<p></p>',
      estimated_study_time: null,
      sort_index: 1,
    });

    mockedGetModule.mockResolvedValue(makeModule());
    mockedListModuleTheories.mockResolvedValue([second, first]);
    mockedGetModuleTheory.mockImplementation(async (_modId, theoryId) =>
      theoryId === 't-1' ? first : second,
    );

    const user = userEvent.setup();
    renderReader();

    expect(await screen.findByTestId('theory-title')).toHaveTextContent('Deel een');
    expect(within(screen.getByTestId('header-brand-button')).getByText('Deel een')).toBeInTheDocument();
    expect(screen.getByTestId('theory-eyebrow')).toHaveTextContent(
      'THEORIE · INWERKEN KRAAMAFDELING',
    );
    expect(screen.getByTestId('theory-study-time')).toHaveTextContent('Geschatte tijd: 10 min');

    const content = screen.getByTestId('theory-content');
    expect(content).toHaveTextContent('Vitale functies');
    expect(content).toHaveTextContent('Lees rustig door.');
    expect(content.querySelector('script')).toBeNull();
    expect(content.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(content.querySelector('a[href="https://umcg.nl/"]')).toHaveTextContent('UMCG');

    expect(screen.getByTestId('theory-prev-button')).toBeDisabled();
    expect(screen.getByTestId('theory-position-label')).toHaveTextContent('Onderdeel 1 van 2');

    await user.click(screen.getByTestId('theory-next-button'));
    expect(await screen.findByTestId('theory-title')).toHaveTextContent('Deel twee');
    expect(screen.getByTestId('theory-empty-content')).toHaveTextContent(
      'Er is nog geen tekst toegevoegd aan dit onderdeel.',
    );
    expect(screen.queryByTestId('theory-study-time')).not.toBeInTheDocument();
    expect(screen.getByTestId('theory-prev-button')).toBeEnabled();
    expect(screen.getByTestId('theory-position-label')).toHaveTextContent('Onderdeel 2 van 2');

    await user.click(screen.getByTestId('theory-overview-button'));
    expect(screen.getByTestId('theory-overview-placeholder')).toBeInTheDocument();
  });

  it('still renders theory content when the module list request fails', async () => {
    mockedGetModuleTheory.mockResolvedValueOnce(
      makeTheory({ uuid: 't-cms', name: 'Directe link', description: '<p>CMS preview</p>' }),
    );
    mockedGetModule.mockRejectedValueOnce(new ApiError(500, 'Module error'));
    mockedListModuleTheories.mockRejectedValueOnce(new ApiError(500, 'List error'));

    renderReader('/modules/mod-kraam/theories/t-cms');

    expect(await screen.findByTestId('theory-title')).toHaveTextContent('Directe link');
    expect(screen.getByTestId('theory-eyebrow')).toHaveTextContent('THEORIE');
    expect(screen.getByTestId('theory-content')).toHaveTextContent('CMS preview');
    expect(screen.getByTestId('theory-prev-button')).toBeDisabled();
    expect(screen.queryByTestId('theory-position-label')).not.toBeInTheDocument();
    expect(screen.getByTestId('theory-overview-button')).toHaveTextContent('Naar overzicht');
  });

  it('shows an error alert with retry and overview link when detail loading fails', async () => {
    mockedGetModuleTheory
      .mockRejectedValueOnce(new ApiError(404, 'Not found'))
      .mockResolvedValueOnce(makeTheory({ uuid: 't-1', name: 'Herladen gelukt' }));
    mockedGetModule.mockResolvedValue(makeModule());
    mockedListModuleTheories.mockResolvedValue([]);

    const user = userEvent.setup();
    renderReader();

    const errorBox = await screen.findByTestId('theory-reader-error');
    expect(within(errorBox).getByRole('alert')).toHaveTextContent('niet worden gevonden');

    await user.click(screen.getByTestId('theory-reader-retry-button'));
    expect(await screen.findByTestId('theory-title')).toHaveTextContent('Herladen gelukt');

    await user.click(screen.getByTestId('back-to-theory-overview-button'));
    expect(screen.getByTestId('theory-overview-placeholder')).toBeInTheDocument();
  });
});
