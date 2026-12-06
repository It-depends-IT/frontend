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

  it('renders module details, resume banner, filters, and navigates into a practice case', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: 'Inwerkprogramma voor nieuwe verpleegkundigen op de kraamafdeling',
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
      makeCase({
        uuid: 'case-obs',
        name: 'Observaties bij de pasgeborene',
        sort_index: 1,
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-obs',
          status: 'COMPLETED',
          current_question_uuid: null,
          started_at: '2026-12-04T10:00:00Z',
          completed_at: '2026-12-04T10:12:00Z',
          deadline: null,
        },
      }),
      makeCase({
        uuid: 'exam-1',
        name: 'Eindtoets kraamzorg',
        type: 'TEST',
      }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    expect(await screen.findByTestId('module-overview-heading')).toHaveTextContent(
      'Inwerken kraamafdeling',
    );
    expect(screen.getByTestId('resume-banner')).toHaveTextContent(
      'Verder met: Haemorrhagia postpartum',
    );
    expect(screen.getByTestId('cases-count')).toHaveTextContent('2 van 2 casussen');
    expect(screen.queryByText('Eindtoets kraamzorg')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('filter-completed-button'));
    expect(screen.getByTestId('cases-count')).toHaveTextContent('1 van 1 casus');
    expect(screen.getByText('Observaties bij de pasgeborene')).toBeInTheDocument();
    expect(screen.queryByTestId('case-card-case-pph')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('filter-all-button'));
    await user.type(screen.getByTestId('cases-search-input'), 'Haemorrhagia');
    expect(screen.getByTestId('case-card-case-pph')).toBeInTheDocument();
    expect(screen.queryByTestId('case-card-case-obs')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('case-action-case-pph'));
    expect(screen.getByTestId('case-practice-placeholder')).toBeInTheDocument();
  });
});
