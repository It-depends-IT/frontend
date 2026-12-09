import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { ModuleOverviewScreen } from '../src/screens/ModuleOverviewScreen';
import { CourseCase, getModule, listModuleCases } from '../src/services/coursesService';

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
    listModuleCases: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModule = vi.mocked(getModule);
const mockedListModuleCases = vi.mocked(listModuleCases);

function makeCase(overrides: Partial<CourseCase>): CourseCase {
  return {
    uuid: 'case-1',
    module_uuid: 'mod-kraam',
    name: 'Haemorrhagia postpartum',
    description: 'Mw C vloeit na haar bevalling.',
    background_text: 'Dit is mw C.',
    estimated_study_time: 10,
    sort_index: 0,
    type: 'CASE',
    start_question_uuid: 'q-1',
    progress: {
      user_uuid: 'u-1',
      case_uuid: 'case-1',
      status: 'NOT_STARTED',
      current_question_uuid: null,
      started_at: null,
      completed_at: null,
      deadline: null,
    },
    ...overrides,
  };
}

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/modules/mod-kraam']}>
      <Routes>
        <Route path="/modules" element={<div data-testid="modules-list-placeholder">Modules</div>} />
        <Route path="/modules/:moduleId" element={<ModuleOverviewScreen />} />
        <Route
          path="/modules/:moduleId/cases/:caseId"
          element={<div data-testid="case-practice-placeholder">Casus oefenen</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ModuleOverviewScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockedUseAuth.mockReturnValue({
      user: null,
      token: 'jwt-token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('renders only backend cases with filters, search, pagination, and Starten met banner', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: 'Inwerkprogramma voor nieuwe verpleegkundigen op de kraamafdeling',
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeCase({ uuid: 'case-pph', name: 'Haemorrhagia postpartum', sort_index: 0 }),
      makeCase({ uuid: 'case-2', name: 'Casus 2', sort_index: 1 }),
      makeCase({ uuid: 'case-3', name: 'Casus 3', sort_index: 2 }),
      makeCase({ uuid: 'case-4', name: 'Casus 4', sort_index: 3 }),
      makeCase({ uuid: 'case-5', name: 'Casus 5', sort_index: 4 }),
      makeCase({ uuid: 'case-6', name: 'Casus 6', sort_index: 5 }),
      makeCase({ uuid: 'case-7', name: 'Casus 7', sort_index: 6 }),
      makeCase({
        uuid: 'exam-1',
        name: 'Eindtoets kraamzorg',
        type: 'TEST',
      }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    expect(await screen.findByTestId('module-overview-heading')).toHaveTextContent(
      'Jouw oefencasussen',
    );
    expect(screen.getByText('Oefen in je eigen tempo. De tijden zijn een schatting.')).toBeInTheDocument();
    expect(screen.getByTestId('resume-banner')).toHaveTextContent(
      'Starten met: Haemorrhagia postpartum',
    );
    expect(screen.getByTestId('filter-all-button')).toHaveTextContent('Alle (7)');
    expect(screen.getByTestId('filter-inwerken-button')).toHaveTextContent('Inwerken (7)');
    expect(screen.getByTestId('filter-verdieping-button')).toHaveTextContent('Verdieping (0)');
    expect(screen.getByTestId('cases-count')).toHaveTextContent('6 van 7 casussen');
    expect(screen.queryByText('Eindtoets kraamzorg')).not.toBeInTheDocument();
    expect(screen.queryByText('Observaties bij de pasgeborene')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('pagination-next'));
    expect(screen.getByTestId('cases-count')).toHaveTextContent('1 van 7 casussen');
    expect(screen.getByTestId('case-card-case-7')).toBeInTheDocument();

    await user.click(screen.getByTestId('filter-verdieping-button'));
    expect(screen.getByTestId('cases-count')).toHaveTextContent('0 van 0 casussen');
    expect(screen.getByTestId('cases-empty')).toBeInTheDocument();

    await user.click(screen.getByTestId('filter-inwerken-button'));
    expect(screen.getByTestId('cases-count')).toHaveTextContent('6 van 7 casussen');
    expect(screen.getByTestId('case-card-case-pph')).toBeInTheDocument();

    await user.type(screen.getByTestId('cases-search-input'), 'Haemorrhagia');
    expect(screen.getByTestId('cases-count')).toHaveTextContent('1 van 1 casus');

    await user.click(screen.getByTestId('case-action-case-pph'));
    expect(screen.getByTestId('case-practice-placeholder')).toBeInTheDocument();
  });

  it('shows Verder met banner for the last opened or active case', async () => {
    window.localStorage.setItem('umcg_last_opened_case_mod-kraam', 'case-pph');
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeCase({
        uuid: 'case-pph',
        name: 'Haemorrhagia postpartum',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-pph',
          status: 'DOING',
          current_question_uuid: 'q-1',
          started_at: '2026-12-05T10:00:00Z',
          completed_at: null,
          deadline: null,
        },
      }),
    ]);

    renderOverview();

    expect(await screen.findByTestId('resume-banner')).toHaveTextContent(
      'Verder met: Haemorrhagia postpartum',
    );
    expect(screen.getByTestId('resume-banner-button')).toHaveTextContent('Hervatten');
  });

  it('suggests another uncompleted case when the last opened case is completed and labels completed cards Opnieuw oefenen', async () => {
    window.localStorage.setItem('umcg_last_opened_case_mod-kraam', 'case-pph');
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeCase({
        uuid: 'case-pph',
        name: 'Haemorrhagia postpartum',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-pph',
          status: 'COMPLETED',
          current_question_uuid: null,
          started_at: '2026-12-05T10:00:00Z',
          completed_at: '2026-12-05T10:15:00Z',
          deadline: null,
        },
      }),
      makeCase({
        uuid: 'case-next',
        name: 'Controles na een sectio',
      }),
    ]);

    renderOverview();

    expect(await screen.findByTestId('resume-banner')).toHaveTextContent(
      'Starten met: Controles na een sectio',
    );
    expect(screen.getByTestId('resume-banner-button')).toHaveTextContent('Start casus');
    expect(screen.getByTestId('case-action-case-pph')).toHaveTextContent('Opnieuw oefenen');
  });

  it('does not add any hardcoded dummy cards when a module only has one backend case', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-bls',
      department_uuid: 'dep-2',
      title: 'Basic Life Support',
      description: 'Recognising and responding to cardiac arrest',
      estimated_study_time: 45,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeCase({
        uuid: 'case-bls',
        module_uuid: 'mod-bls',
        name: 'Unresponsive patient',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-bls',
          status: 'DOING',
          current_question_uuid: 'q-1',
          started_at: '2026-12-05T10:00:00Z',
          completed_at: null,
          deadline: null,
        },
      }),
    ]);

    renderOverview();

    expect(await screen.findByTestId('cases-count')).toHaveTextContent('1 van 1 casus');
    expect(screen.getByTestId('case-card-case-bls')).toBeInTheDocument();
    expect(screen.queryByTestId('case-card-draft-case-observaties')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pagination-next')).not.toBeInTheDocument();
  });

  it('switches shortcut banner to Verder met Hervatten when a completed case is actively being replayed', async () => {
    window.localStorage.setItem('umcg_last_opened_case_mod-kraam', 'case-pph');
    window.localStorage.setItem(
      'umcg_case_replay_mod-kraam_case-pph',
      JSON.stringify({ currentQuestionId: 'pph-bleeding', stepNumber: 2 }),
    );
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeCase({
        uuid: 'case-pph',
        name: 'Haemorrhagia postpartum',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-pph',
          status: 'COMPLETED',
          current_question_uuid: null,
          started_at: '2026-12-05T10:00:00Z',
          completed_at: '2026-12-05T10:15:00Z',
          deadline: null,
        },
      }),
    ]);

    renderOverview();

    expect(await screen.findByTestId('resume-banner')).toHaveTextContent(
      'Verder met: Haemorrhagia postpartum',
    );
    expect(screen.getByTestId('resume-banner-button')).toHaveTextContent('Hervatten');
    expect(screen.getByTestId('case-action-case-pph')).toHaveTextContent('Hervatten');
  });
});
