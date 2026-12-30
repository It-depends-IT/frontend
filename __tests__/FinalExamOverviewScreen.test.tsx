import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { FinalExamOverviewScreen } from '../src/screens/FinalExamOverviewScreen';
import { ApiError } from '../src/services/apiClient';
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

function makeItem(overrides: Partial<CourseCase>): CourseCase {
  return {
    uuid: 'exam-1',
    module_uuid: 'mod-kraam',
    name: 'Eindtoets kraamzorg',
    description: '<p>Toets voor nieuwe verpleegkundigen.</p>',
    background_text: null,
    estimated_study_time: 15,
    sort_index: 0,
    type: 'TEST',
    start_question_uuid: 'q-1',
    progress: {
      user_uuid: 'u-1',
      case_uuid: 'exam-1',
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
    <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets']}>
      <Routes>
        <Route path="/eindtoets" element={<div data-testid="exam-modules-placeholder">Modules</div>} />
        <Route path="/modules/:moduleId" element={<div data-testid="module-cases-placeholder">Oefencasussen</div>} />
        <Route path="/modules/:moduleId/eindtoets" element={<FinalExamOverviewScreen />} />
        <Route
          path="/modules/:moduleId/eindtoets/:caseId"
          element={<div data-testid="exam-runner-placeholder">Eindtoets maken</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FinalExamOverviewScreen', () => {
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

  it('filters to TEST items, shows progress filters, search, pagination, resume banner, and calm labels', async () => {
    let resolveCases!: (value: CourseCase[]) => void;
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCases = resolve;
        }),
    );

    const user = userEvent.setup();
    renderOverview();

    expect(screen.getByTestId('exam-overview-loading')).toHaveAttribute('role', 'status');

    resolveCases([
      makeItem({
        uuid: 'case-only',
        name: 'Oefencasus PPH',
        type: 'CASE',
        sort_index: 0,
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'case-only',
          status: 'COMPLETED',
          completed_at: '2026-12-04T12:00:00Z',
        },
      }),
      makeItem({ uuid: 'exam-1', name: 'Toets 1', sort_index: 1 }),
      makeItem({
        uuid: 'exam-2',
        name: 'Toets 2',
        description: '<p>Veilig handelen bij fluxus</p>',
        sort_index: 2,
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-2',
          status: 'DOING',
          started_at: '2026-12-05T10:00:00Z',
        },
      }),
      makeItem({
        uuid: 'exam-3',
        name: 'Toets 3',
        sort_index: 3,
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-3',
          status: 'FAILED',
          started_at: '2026-12-05T11:00:00Z',
        },
      }),
      makeItem({
        uuid: 'exam-4',
        name: 'Toets 4',
        sort_index: 4,
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-4',
          status: 'COMPLETED',
          completed_at: '2026-12-05T12:00:00Z',
        },
      }),
      makeItem({ uuid: 'exam-5', name: 'Toets 5', sort_index: 5 }),
      makeItem({ uuid: 'exam-6', name: 'Toets 6', sort_index: 6 }),
      makeItem({ uuid: 'exam-7', name: null, sort_index: 7 }),
    ]);

    expect(await screen.findByTestId('exam-overview-heading')).toHaveTextContent('Eindtoets');
    expect(
      screen.getByText(
        'Toets je kennis voor deze module. Je kunt een eindtoets altijd opnieuw maken.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Oefencasus PPH')).not.toBeInTheDocument();

    expect(screen.getByTestId('exam-prerequisite-card')).toHaveTextContent(
      'Oefencasussen: 1 van 1 afgerond',
    );
    expect(screen.getByTestId('exam-prerequisite-card')).toHaveTextContent('Voldaan');
    expect(screen.getByTestId('exam-certificate-note')).toHaveTextContent(
      'Na het behalen van alle oefencasussen en de eindtoets ontvang je het certificaat voor deze module.',
    );
    expect(screen.getByTestId('resume-banner')).toHaveTextContent('Verder met: Toets 2');
    expect(screen.getByTestId('resume-banner-button')).toHaveTextContent('Hervatten');

    expect(screen.getByTestId('exam-filter-all-button')).toHaveTextContent('Alle (7)');
    expect(screen.getByTestId('exam-filter-not-started-button')).toHaveTextContent(
      'Nog niet gestart (4)',
    );
    expect(screen.getByTestId('exam-filter-in-progress-button')).toHaveTextContent('Gestart (2)');
    expect(screen.getByTestId('exam-filter-completed-button')).toHaveTextContent('Behaald (1)');
    expect(screen.getByTestId('exams-count')).toHaveTextContent('6 van 7 eindtoetsen');

    expect(within(screen.getByTestId('exam-card-exam-1')).getByTestId('exam-action-exam-1')).toHaveTextContent(
      'Start eindtoets',
    );
    expect(within(screen.getByTestId('exam-card-exam-2')).getByTestId('exam-action-exam-2')).toHaveTextContent(
      'Hervatten',
    );
    expect(within(screen.getByTestId('exam-card-exam-3')).getByText('Opnieuw proberen')).toBeInTheDocument();
    expect(within(screen.getByTestId('exam-card-exam-3')).getByTestId('exam-action-exam-3')).toHaveTextContent(
      'Opnieuw maken',
    );
    expect(within(screen.getByTestId('exam-card-exam-4')).getByText('Behaald')).toBeInTheDocument();
    expect(within(screen.getByTestId('exam-card-exam-4')).getByTestId('exam-action-exam-4')).toHaveTextContent(
      'Bekijk resultaat',
    );

    const containerText = document.body.textContent?.toLowerCase() ?? '';
    expect(containerText).not.toContain('gezakt');
    expect(containerText).not.toContain('gefaald');

    await user.click(screen.getByTestId('pagination-next'));
    expect(screen.getByTestId('exams-count')).toHaveTextContent('1 van 7 eindtoetsen');
    expect(screen.getByTestId('exam-card-exam-7')).toHaveTextContent('Naamloze eindtoets');

    await user.click(screen.getByTestId('exam-filter-completed-button'));
    expect(screen.getByTestId('exams-count')).toHaveTextContent('1 van 1 eindtoets');
    expect(screen.getByTestId('exam-card-exam-4')).toBeInTheDocument();

    await user.click(screen.getByTestId('exam-filter-all-button'));
    await user.type(screen.getByTestId('exams-search-input'), 'onvindbaar');
    expect(screen.getByTestId('exams-search-empty')).toHaveTextContent(
      'Geen eindtoetsen gevonden voor deze filter of zoekopdracht.',
    );

    await user.click(screen.getByTestId('clear-exams-filter-button'));
    await user.type(screen.getByTestId('exams-search-input'), 'fluxus');
    expect(screen.getByTestId('exams-count')).toHaveTextContent('1 van 1 eindtoets');

    await user.click(screen.getByTestId('exam-action-exam-2'));
    expect(screen.getByTestId('exam-runner-placeholder')).toBeInTheDocument();
  });

  it('shows the calm empty state when a module has no published TEST items', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: false,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeItem({ uuid: 'case-1', name: 'Alleen casus', type: 'CASE' }),
    ]);

    renderOverview();

    expect(await screen.findByTestId('exam-overview-empty')).toHaveTextContent(
      'Er is nog geen eindtoets beschikbaar voor deze module.',
    );
    expect(screen.queryByTestId('resume-banner')).not.toBeInTheDocument();
  });

  it('shows an error alert with retry and back actions when loading fails', async () => {
    mockedGetModule.mockRejectedValueOnce(new ApiError(500, 'Server error'));
    mockedListModuleCases.mockRejectedValueOnce(new ApiError(500, 'Server error'));

    const user = userEvent.setup();
    renderOverview();

    const errorBlock = await screen.findByTestId('exam-overview-error');
    expect(within(errorBlock).getByRole('alert')).toBeInTheDocument();

    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: false,
    });
    mockedListModuleCases.mockResolvedValueOnce([makeItem({ uuid: 'exam-1', name: 'Eindtoets 1' })]);

    await user.click(screen.getByTestId('exam-overview-retry-button'));
    expect(await screen.findByTestId('exam-card-exam-1')).toBeInTheDocument();

    await user.click(screen.getByTestId('back-to-modules-button'));
    expect(screen.getByTestId('exam-modules-placeholder')).toBeInTheDocument();
  });

  it('locks multiple final exams and hides the resume banner while practice cases are incomplete', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: false,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeItem({
        uuid: 'case-1',
        name: 'Casus 1',
        type: 'CASE',
        progress: { ...makeItem({}).progress, case_uuid: 'case-1', status: 'COMPLETED' },
      }),
      makeItem({
        uuid: 'case-2',
        name: 'Casus 2',
        type: 'CASE',
        progress: { ...makeItem({}).progress, case_uuid: 'case-2', status: 'DOING' },
      }),
      makeItem({
        uuid: 'exam-1',
        name: 'Toets 1',
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-1',
          status: 'DOING',
          started_at: '2026-12-05T10:00:00Z',
        },
      }),
      makeItem({ uuid: 'exam-2', name: 'Toets 2' }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    const prerequisiteCard = await screen.findByTestId('exam-prerequisite-card');
    expect(prerequisiteCard).toHaveTextContent('Oefencasussen: 1 van 2 afgerond');
    expect(prerequisiteCard).toHaveTextContent('Nog 1 te gaan');
    expect(prerequisiteCard).toHaveTextContent(
      'Rond eerst alle oefencasussen van deze module af om de eindtoets te starten.',
    );

    expect(screen.queryByTestId('resume-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('exam-filter-all-button')).toBeInTheDocument();
    expect(screen.getByTestId('exams-search-input')).toBeInTheDocument();

    const exam1Card = screen.getByTestId('exam-card-exam-1');
    expect(within(exam1Card).getByText('Vergrendeld')).toBeInTheDocument();
    const exam1Action = within(exam1Card).getByTestId('exam-action-exam-1');
    expect(exam1Action).toBeDisabled();
    expect(exam1Action).toHaveTextContent('Eindtoets vergrendeld');

    const exam2Action = screen.getByTestId('exam-action-exam-2');
    expect(exam2Action).toBeDisabled();
    expect(exam2Action).toHaveTextContent('Eindtoets vergrendeld');

    expect(screen.queryByTestId('exam-certificate-note')).not.toBeInTheDocument();
    const bodyText = document.body.textContent?.toLowerCase() ?? '';
    expect(bodyText).not.toContain('gezakt');
    expect(bodyText).not.toContain('gefaald');
    expect(bodyText).not.toContain('te laat');
    expect(bodyText).not.toContain('vergeten');

    await user.click(screen.getByTestId('exam-go-to-cases-button'));
    expect(screen.getByTestId('module-cases-placeholder')).toBeInTheDocument();
  });

  it('shows a calm single-exam layout without filters, search, pagination, or resume banner when locked', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeItem({ uuid: 'case-1', name: 'Casus 1', type: 'CASE' }),
      makeItem({
        uuid: 'exam-1',
        name: 'Eindtoets kraamzorg',
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-1',
          status: 'DOING',
          started_at: '2026-12-05T10:00:00Z',
        },
      }),
    ]);

    renderOverview();

    const prerequisiteCard = await screen.findByTestId('exam-prerequisite-card');
    expect(prerequisiteCard).toHaveTextContent('Oefencasussen: 0 van 1 afgerond');
    expect(prerequisiteCard).toHaveTextContent('Nog 1 te gaan');

    expect(screen.queryByTestId('resume-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('exam-filter-all-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('exams-search-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pagination-next')).not.toBeInTheDocument();

    const examCard = screen.getByTestId('exam-card-exam-1');
    expect(within(examCard).getByText('Vergrendeld')).toBeInTheDocument();
    expect(within(examCard).getByTestId('exam-action-exam-1')).toBeDisabled();
    expect(within(examCard).getByTestId('exam-action-exam-1')).toHaveTextContent(
      'Eindtoets vergrendeld',
    );
    expect(screen.getByTestId('exam-certificate-note')).toHaveTextContent(
      'Na het behalen van alle oefencasussen en de eindtoets ontvang je het certificaat voor deze module.',
    );
  });

  it('shows a calm unlocked single-exam layout without resume banner even when status is DOING', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: false,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeItem({
        uuid: 'case-1',
        name: 'Casus 1',
        type: 'CASE',
        progress: { ...makeItem({}).progress, case_uuid: 'case-1', status: 'COMPLETED' },
      }),
      makeItem({
        uuid: 'exam-1',
        name: 'Eindtoets kraamzorg',
        progress: {
          ...makeItem({}).progress,
          case_uuid: 'exam-1',
          status: 'DOING',
          started_at: '2026-12-05T10:00:00Z',
        },
      }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    const prerequisiteCard = await screen.findByTestId('exam-prerequisite-card');
    expect(prerequisiteCard).toHaveTextContent('Oefencasussen: 1 van 1 afgerond');
    expect(prerequisiteCard).toHaveTextContent('Voldaan');
    expect(prerequisiteCard).toHaveTextContent(
      'Alle oefencasussen zijn afgerond. Je kunt de eindtoets maken.',
    );

    expect(screen.queryByTestId('resume-banner')).not.toBeInTheDocument();
    expect(screen.queryByTestId('exam-filter-all-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('exams-search-input')).not.toBeInTheDocument();
    expect(screen.queryByTestId('exam-certificate-note')).not.toBeInTheDocument();

    const actionButton = screen.getByTestId('exam-action-exam-1');
    expect(actionButton).toBeEnabled();
    expect(actionButton).toHaveTextContent('Hervatten');
    await user.click(actionButton);
    expect(screen.getByTestId('exam-runner-placeholder')).toBeInTheDocument();
  });

  it('never blocks final exams when a module has zero published practice cases', async () => {
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: false,
    });
    mockedListModuleCases.mockResolvedValueOnce([makeItem({ uuid: 'exam-1', name: 'Eindtoets 1' })]);

    renderOverview();

    const actionButton = await screen.findByTestId('exam-action-exam-1');
    expect(screen.queryByTestId('exam-prerequisite-card')).not.toBeInTheDocument();
    expect(actionButton).toBeEnabled();
    expect(actionButton).toHaveTextContent('Start eindtoets');
  });

  it('allows CMS admins to preview locked final exams with a calm admin notice', async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u-admin',
        name_first: 'Sanne',
        name_last: 'Bakker',
        email: 'sanne@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'c-1',
        created: '2026-12-01T10:00:00Z',
        totp_enabled: true,
        general_admin: true,
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
    mockedGetModule.mockResolvedValueOnce({
      uuid: 'mod-kraam',
      department_uuid: 'dep-1',
      title: 'Inwerken kraamafdeling',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValueOnce([
      makeItem({ uuid: 'case-1', name: 'Casus 1', type: 'CASE' }),
      makeItem({ uuid: 'exam-1', name: 'Eindtoets 1' }),
    ]);

    const user = userEvent.setup();
    renderOverview();

    const prerequisiteCard = await screen.findByTestId('exam-prerequisite-card');
    expect(prerequisiteCard).toHaveTextContent('Oefencasussen: 0 van 1 afgerond');
    expect(prerequisiteCard).toHaveTextContent(
      'Beheerdervoorvertoning: verpleegkundigen moeten eerst alle oefencasussen afronden (0 van 1 afgerond).',
    );
    expect(screen.queryByTestId('exam-go-to-cases-button')).not.toBeInTheDocument();

    const actionButton = screen.getByTestId('exam-action-exam-1');
    expect(actionButton).toBeEnabled();
    expect(actionButton).toHaveTextContent('Start eindtoets');
    await user.click(actionButton);
    expect(screen.getByTestId('exam-runner-placeholder')).toBeInTheDocument();
  });
});
