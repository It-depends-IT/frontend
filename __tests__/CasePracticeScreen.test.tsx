import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { CasePracticeScreen } from '../src/screens/CasePracticeScreen';
import {
  CourseCase,
  getCurrentQuestion,
  getModuleCase,
  listCaseTerms,
  listModuleCases,
  resetCase,
  startCase,
  submitQuestionAnswer,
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
    getModuleCase: vi.fn(),
    listCaseTerms: vi.fn(),
    listModuleCases: vi.fn(),
    startCase: vi.fn(),
    resetCase: vi.fn(),
    getCurrentQuestion: vi.fn(),
    submitQuestionAnswer: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModuleCase = vi.mocked(getModuleCase);
const mockedListCaseTerms = vi.mocked(listCaseTerms);
const mockedListModuleCases = vi.mocked(listModuleCases);
const mockedStartCase = vi.mocked(startCase);
const mockedResetCase = vi.mocked(resetCase);
const mockedGetCurrentQuestion = vi.mocked(getCurrentQuestion);
const mockedSubmitQuestionAnswer = vi.mocked(submitQuestionAnswer);

const nurseUser = {
  uuid: 'u-1',
  name_first: 'Emma',
  name_last: 'de Vries',
  email: 'emma@umcg.nl',
  status: 'ONBOARDING' as const,
  company_uuid: 'c-1',
  created: '2026-12-01T10:00:00Z',
  totp_enabled: false,
};

function makePphCase(status: CourseCase['progress']['status'] = 'NOT_STARTED'): CourseCase {
  return {
    uuid: 'case-pph',
    module_uuid: 'mod-kraam',
    name: 'Haemorrhagia postpartum',
    description: 'Mw C vloeit na haar bevalling.',
    background_text: 'Dit is mw C. Zij is 6 uur geleden bevallen van een zoon, Jesse.',
    estimated_study_time: 10,
    sort_index: 0,
    type: 'CASE',
    start_question_uuid: 'q-fluxus',
    progress: {
      user_uuid: 'u-1',
      case_uuid: 'case-pph',
      status,
      current_question_uuid: status === 'DOING' ? 'q-fluxus' : null,
      started_at: status === 'NOT_STARTED' ? null : '2026-12-05T10:00:00Z',
      completed_at: status === 'COMPLETED' ? '2026-12-05T10:15:00Z' : null,
      deadline: null,
    },
  };
}

function renderCaseScreen() {
  return render(
    <MemoryRouter initialEntries={['/modules/mod-kraam/cases/case-pph']}>
      <Routes>
        <Route path="/modules/:moduleId" element={<div data-testid="overview-screen">Overzicht</div>} />
        <Route path="/modules/:moduleId/cases/:caseId" element={<CasePracticeScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CasePracticeScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockedUseAuth.mockReturnValue({
      user: nurseUser,
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  it('walks through intro, background with terms, questions, and completion', async () => {
    mockedGetModuleCase.mockResolvedValueOnce(makePphCase('NOT_STARTED'));
    mockedListCaseTerms.mockResolvedValueOnce([
      {
        uuid: 't-1',
        case_uuid: 'case-pph',
        term: 'Episiotomie',
        description: "Ook wel een 'knip' genoemd.",
      },
    ]);
    mockedStartCase.mockResolvedValueOnce(makePphCase('DOING').progress);
    mockedGetCurrentQuestion.mockResolvedValueOnce({
      uuid: 'q-fluxus',
      case_uuid: 'case-pph',
      description: 'Heeft mw C een fluxus gehad?',
      type: 'TRUE_FALSE',
      options: [
        { uuid: 'opt-ja', text: 'Ja' },
        { uuid: 'opt-nee', text: 'Nee' },
      ],
    });
    mockedSubmitQuestionAnswer
      .mockResolvedValueOnce({
        progress: { ...makePphCase('DOING').progress, current_question_uuid: 'q-bleeding' },
        next_question: {
          uuid: 'q-bleeding',
          case_uuid: 'case-pph',
          description: 'Mw C belt en vloeit actief. Wat doe je?',
          type: 'MULTIPLE_CHOICE',
          options: [{ uuid: 'opt-bel', text: 'Je drukt op de assistentiebel.' }],
        },
      })
      .mockResolvedValueOnce({
        progress: makePphCase('COMPLETED').progress,
        correct: true,
      });

    const user = userEvent.setup();
    renderCaseScreen();

    expect(await screen.findByTestId('case-intro-step')).toBeInTheDocument();
    expect(screen.getByTestId('case-title')).toHaveTextContent('Haemorrhagia postpartum');

    await user.click(screen.getByTestId('case-intro-next-button'));
    expect(screen.getByTestId('case-background-text')).toHaveTextContent('Dit is mw C.');
    expect(screen.getByTestId('case-terms-box')).toHaveTextContent('Episiotomie');

    await user.click(screen.getByTestId('case-start-button'));
    expect(await screen.findByTestId('question-text')).toHaveTextContent(
      'Heeft mw C een fluxus gehad?',
    );
    expect(screen.getByTestId('case-previous-button')).toBeEnabled();
    expect(screen.getByTestId('case-interrupt-button')).toBeEnabled();
    expect(screen.getByTestId('submit-answer-button')).toBeDisabled();
    expect(screen.getByTestId('case-next-step-button')).toBeDisabled();

    await user.click(screen.getByTestId('case-previous-button'));
    expect(screen.getByTestId('case-background-text')).toHaveTextContent('Dit is mw C.');
    await user.click(screen.getByTestId('case-start-button'));
    expect(mockedStartCase).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('question-text')).toHaveTextContent('Heeft mw C een fluxus gehad?');

    await user.click(screen.getByTestId('option-button-opt-nee'));
    expect(screen.getByTestId('submit-answer-button')).toBeEnabled();
    await user.click(screen.getByTestId('submit-answer-button'));
    expect(await screen.findByTestId('answer-feedback')).toHaveTextContent('Juist gekozen');
    expect(screen.getByTestId('submit-answer-button')).toBeDisabled();
    expect(screen.getByTestId('case-next-step-button')).toBeEnabled();
    expect(screen.getByTestId('case-next-step-button')).toHaveTextContent('Volgende');

    await user.click(screen.getByTestId('case-next-step-button'));
    expect(screen.getByTestId('question-text')).toHaveTextContent(
      'Mw C belt en vloeit actief. Wat doe je?',
    );

    await user.click(screen.getByTestId('case-previous-button'));
    expect(screen.getByTestId('question-text')).toHaveTextContent('Heeft mw C een fluxus gehad?');
    await user.click(screen.getByTestId('case-next-step-button'));
    expect(screen.getByTestId('question-text')).toHaveTextContent(
      'Mw C belt en vloeit actief. Wat doe je?',
    );

    await user.click(screen.getByTestId('option-button-opt-bel'));
    await user.click(screen.getByTestId('submit-answer-button'));
    expect(await screen.findByTestId('answer-feedback')).toHaveTextContent('Optimale handeling');
    expect(screen.getByTestId('case-next-step-button')).toHaveTextContent('Bekijk afronding');
    await user.click(screen.getByTestId('case-next-step-button'));

    expect(screen.getByTestId('case-completed-heading')).toHaveTextContent(
      'Je hebt deze casus doorlopen',
    );
    await user.click(screen.getByTestId('completed-overview-button'));
    expect(screen.getByTestId('overview-screen')).toBeInTheDocument();
    expect(mockedListModuleCases).not.toHaveBeenCalled();
  });

  it('shows explanation on wrong answer and allows restarting the case', async () => {
    mockedGetModuleCase.mockResolvedValueOnce(makePphCase('DOING'));
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedGetCurrentQuestion
      .mockResolvedValueOnce({
        uuid: 'q-fluxus',
        case_uuid: 'case-pph',
        description: 'Heeft mw C een fluxus gehad?',
        type: 'TRUE_FALSE',
        options: [
          { uuid: 'opt-ja', text: 'Ja' },
          { uuid: 'opt-nee', text: 'Nee' },
        ],
      })
      .mockResolvedValueOnce({
        uuid: 'q-fluxus',
        case_uuid: 'case-pph',
        description: 'Heeft mw C een fluxus gehad?',
        type: 'TRUE_FALSE',
        options: [
          { uuid: 'opt-ja', text: 'Ja' },
          { uuid: 'opt-nee', text: 'Nee' },
        ],
      });
    mockedSubmitQuestionAnswer.mockResolvedValueOnce({
      progress: makePphCase('FAILED').progress,
      correct: false,
      explanation: '<p>In Nederland wordt dit pas een <strong>fluxus</strong> genoemd bij &gt;1000cc/24uur.</p>',
    });
    mockedStartCase.mockResolvedValueOnce(makePphCase('DOING').progress);

    const user = userEvent.setup();
    renderCaseScreen();

    expect(await screen.findByTestId('question-text')).toHaveTextContent(
      'Heeft mw C een fluxus gehad?',
    );

    await user.click(screen.getByTestId('option-button-opt-ja'));
    await user.click(screen.getByTestId('submit-answer-button'));

    const feedback = await screen.findByTestId('answer-feedback');
    expect(feedback).toHaveTextContent(
      'In Nederland wordt dit pas een fluxus genoemd bij >1000cc/24uur.',
    );
    expect(feedback.textContent).not.toContain('<p>');

    await user.click(screen.getByTestId('case-restart-button'));
    expect(mockedStartCase).toHaveBeenCalledWith('mod-kraam', 'case-pph');
    expect(await screen.findByTestId('submit-answer-button')).toBeDisabled();
  });

  it('shows Opnieuw oefenen on completed screen and resets the case via backend API', async () => {
    mockedGetModuleCase.mockResolvedValueOnce(makePphCase('COMPLETED'));
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedResetCase.mockResolvedValueOnce(makePphCase('DOING').progress);
    mockedGetCurrentQuestion.mockResolvedValueOnce({
      uuid: 'q-fluxus',
      case_uuid: 'case-pph',
      description: 'Heeft mw C een fluxus gehad?',
      type: 'TRUE_FALSE',
      options: [
        { uuid: 'opt-ja', text: 'Ja' },
        { uuid: 'opt-nee', text: 'Nee' },
      ],
    });
    mockedSubmitQuestionAnswer.mockResolvedValueOnce({
      progress: { ...makePphCase('DOING').progress, current_question_uuid: 'q-bleeding' },
      next_question: {
        uuid: 'q-bleeding',
        case_uuid: 'case-pph',
        description: 'Mw C belt.',
        type: 'MULTIPLE_CHOICE',
        options: [{ uuid: 'opt-bel', text: 'Assistentiebel' }],
      },
    });

    const user = userEvent.setup();
    renderCaseScreen();

    expect(await screen.findByTestId('case-completed-heading')).toHaveTextContent(
      'Je hebt deze casus doorlopen',
    );
    const retryButton = screen.getByTestId('completed-retry-button');
    expect(retryButton).toHaveTextContent('Opnieuw oefenen');

    await user.click(retryButton);
    expect(screen.getByTestId('case-intro-step')).toBeInTheDocument();

    await user.click(screen.getByTestId('case-intro-next-button'));
    await user.click(screen.getByTestId('case-start-button'));

    expect(mockedResetCase).toHaveBeenCalledWith('mod-kraam', 'case-pph');
    expect(mockedStartCase).not.toHaveBeenCalled();
    expect(await screen.findByTestId('question-text')).toHaveTextContent(
      'Heeft mw C een fluxus gehad?',
    );

    await user.click(screen.getByTestId('option-button-opt-nee'));
    await user.click(screen.getByTestId('submit-answer-button'));
    await user.click(await screen.findByTestId('case-next-step-button'));

    expect(screen.getByTestId('question-text')).toHaveTextContent('Mw C belt.');
  });

  it('skips empty background in TEST mode, supports MULTIPLE_ANSWER and images via url ?? path', async () => {
    const examCase: CourseCase = {
      ...makePphCase('NOT_STARTED'),
      uuid: 'exam-1',
      name: 'Eindtoets kraamzorg',
      description: 'Controleer je kennis.',
      background_text: null,
      type: 'TEST',
      progress: {
        user_uuid: 'u-1',
        case_uuid: 'exam-1',
        status: 'NOT_STARTED',
        current_question_uuid: null,
        started_at: null,
        completed_at: null,
        deadline: null,
      },
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedListModuleCases.mockResolvedValueOnce([]);
    mockedStartCase.mockResolvedValueOnce({ ...examCase.progress, status: 'DOING' });
    mockedGetCurrentQuestion.mockResolvedValueOnce({
      uuid: 'q-multi',
      case_uuid: 'exam-1',
      description: 'Welke twee controles doe je eerst?',
      type: 'MULTIPLE_ANSWER',
      image: {
        uuid: 'img-q',
        filename: 'Situatie foto',
        mimetype: 'image/png',
        url: 'https://cdn.example.nl/situatie.png',
      },
      options: [
        {
          uuid: 'opt-a',
          text: 'Bloeddruk meten',
          image: {
            uuid: 'img-a',
            filename: 'Bloeddruk',
            mimetype: 'image/png',
            url: '/api/courses/assets/img-a',
          },
        },
        {
          uuid: 'opt-b',
          text: 'Pols meten',
          image: {
            uuid: 'img-b',
            filename: 'Pols',
            mimetype: 'image/png',
            url: null,
            path: '/api/courses/assets/img-b',
          },
        },
        {
          uuid: 'opt-c',
          text: 'Niets doen',
          image: {
            uuid: 'img-c',
            filename: 'Unsafe',
            mimetype: 'image/png',
            url: 'javascript:alert(1)',
          },
        },
      ],
    });
    mockedSubmitQuestionAnswer.mockResolvedValueOnce({
      progress: { ...examCase.progress, status: 'COMPLETED' },
      correct: true,
      explanation: 'Beide controles zijn direct nodig.',
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets/exam-1']}>
        <Routes>
          <Route
            path="/modules/:moduleId/eindtoets"
            element={<div data-testid="exam-overview-screen">Eindtoets overzicht</div>}
          />
          <Route
            path="/modules/:moduleId/eindtoets/:caseId"
            element={<CasePracticeScreen routeMode="exam" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('EINDTOETS')).toBeInTheDocument();
    expect(screen.getByTestId('case-intro-next-button')).toHaveTextContent('Start eindtoets');

    await user.click(screen.getByTestId('case-intro-next-button'));
    expect(mockedStartCase).toHaveBeenCalledWith('mod-kraam', 'exam-1');
    expect(await screen.findByTestId('question-text')).toHaveTextContent(
      'Welke twee controles doe je eerst?',
    );
    expect(screen.queryByTestId('review-case-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('question-instruction')).toHaveTextContent(
      'Kies alle juiste antwoorden.',
    );
    expect(screen.getByTestId('question-options')).toHaveAttribute('role', 'group');
    expect(screen.getByTestId('question-image')).toHaveAttribute(
      'src',
      'https://cdn.example.nl/situatie.png',
    );
    expect(screen.getByTestId('option-image-opt-a')).toHaveAttribute(
      'src',
      '/api/courses/assets/img-a',
    );
    expect(screen.getByTestId('option-image-opt-b')).toHaveAttribute(
      'src',
      '/api/courses/assets/img-b',
    );
    expect(screen.queryByTestId('option-image-opt-c')).not.toBeInTheDocument();

    const optA = screen.getByTestId('option-button-opt-a');
    const optB = screen.getByTestId('option-button-opt-b');
    expect(optA).toHaveAttribute('role', 'checkbox');
    expect(optA).toHaveAttribute('aria-checked', 'false');

    await user.click(optA);
    await user.click(optB);
    expect(optA).toHaveAttribute('aria-checked', 'true');
    expect(optB).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('submit-answer-button')).toBeEnabled();

    await user.click(optB);
    expect(optB).toHaveAttribute('aria-checked', 'false');
    await user.click(optB);

    await user.click(screen.getByTestId('submit-answer-button'));
    expect(mockedSubmitQuestionAnswer).toHaveBeenCalledWith('mod-kraam', 'exam-1', 'q-multi', [
      'opt-a',
      'opt-b',
    ]);
    expect(await screen.findByTestId('answer-feedback')).toHaveTextContent(
      'Beide controles zijn direct nodig.',
    );

    await user.click(screen.getByTestId('case-next-step-button'));
    expect(screen.getByTestId('case-completed-heading')).toHaveTextContent('Eindtoets behaald');
    expect(screen.queryByTestId('review-case-button')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('umcg_last_opened_case_mod-kraam')).toBeNull();

    await user.click(screen.getByTestId('completed-overview-button'));
    expect(screen.getByTestId('exam-overview-screen')).toBeInTheDocument();
  });

  it('shows calm FAILED and COMPLETED states in TEST mode with review modal and direct resetCase', async () => {
    const examCase: CourseCase = {
      ...makePphCase('DOING'),
      uuid: 'exam-2',
      name: 'Eindtoets acute zorg',
      background_text: '<p>Achtergrond bij deze eindtoets.</p>',
      type: 'TEST',
      progress: {
        user_uuid: 'u-1',
        case_uuid: 'exam-2',
        status: 'DOING',
        current_question_uuid: 'q-1',
        started_at: '2026-12-05T10:00:00Z',
        completed_at: null,
        deadline: null,
      },
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([
      { uuid: 't-1', case_uuid: 'exam-2', term: 'Saturatie', description: 'Zuurstofgehalte.' },
    ]);
    mockedListModuleCases.mockResolvedValueOnce([makePphCase('COMPLETED')]);
    mockedGetCurrentQuestion
      .mockResolvedValueOnce({
        uuid: 'q-1',
        case_uuid: 'exam-2',
        description: 'Wat doe je eerst?',
        type: 'MULTIPLE_CHOICE',
        options: [
          { uuid: 'opt-wrong', text: 'Wachten' },
          { uuid: 'opt-right', text: 'Direct handelen' },
        ],
      })
      .mockResolvedValueOnce({
        uuid: 'q-1',
        case_uuid: 'exam-2',
        description: 'Wat doe je eerst?',
        type: 'MULTIPLE_CHOICE',
        options: [
          { uuid: 'opt-wrong', text: 'Wachten' },
          { uuid: 'opt-right', text: 'Direct handelen' },
        ],
      })
      .mockResolvedValueOnce({
        uuid: 'q-1',
        case_uuid: 'exam-2',
        description: 'Wat doe je eerst?',
        type: 'MULTIPLE_CHOICE',
        options: [
          { uuid: 'opt-wrong', text: 'Wachten' },
          { uuid: 'opt-right', text: 'Direct handelen' },
        ],
      });
    mockedSubmitQuestionAnswer
      .mockResolvedValueOnce({
        progress: { ...examCase.progress, status: 'FAILED' },
        correct: false,
        explanation: 'Wachten geeft extra risico.',
      })
      .mockResolvedValueOnce({
        progress: { ...examCase.progress, status: 'COMPLETED' },
        correct: true,
      });
    mockedStartCase.mockResolvedValueOnce({ ...examCase.progress, status: 'DOING' });
    mockedResetCase.mockResolvedValueOnce({ ...examCase.progress, status: 'DOING' });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets/exam-2']}>
        <Routes>
          <Route
            path="/modules/:moduleId/eindtoets"
            element={<div data-testid="exam-overview-screen">Eindtoets overzicht</div>}
          />
          <Route
            path="/modules/:moduleId/eindtoets/:caseId"
            element={<CasePracticeScreen routeMode="exam" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('review-case-button')).toHaveTextContent(
      'Achtergrond teruglezen',
    );
    await user.click(screen.getByTestId('option-button-opt-wrong'));
    await user.click(screen.getByTestId('submit-answer-button'));

    const failedFeedback = await screen.findByTestId('answer-feedback');
    expect(failedFeedback).toHaveTextContent('Nog niet behaald');
    expect(failedFeedback).toHaveTextContent('Wachten geeft extra risico.');
    expect(failedFeedback.textContent?.toLowerCase()).not.toContain('gezakt');
    expect(failedFeedback.textContent?.toLowerCase()).not.toContain('gefaald');

    await user.click(screen.getByTestId('case-restart-button'));
    expect(mockedStartCase).toHaveBeenCalledWith('mod-kraam', 'exam-2');

    await user.click(await screen.findByTestId('option-button-opt-right'));
    await user.click(screen.getByTestId('submit-answer-button'));
    await user.click(await screen.findByTestId('case-next-step-button'));

    expect(screen.getByTestId('case-completed-heading')).toHaveTextContent('Eindtoets behaald');
    await user.click(screen.getByTestId('review-case-button'));
    expect(screen.getByTestId('review-case-modal')).toHaveTextContent('Saturatie');
    await user.click(screen.getByTestId('close-review-modal-button'));

    expect(screen.getByTestId('completed-retry-button')).toHaveTextContent('Opnieuw maken');
    await user.click(screen.getByTestId('completed-retry-button'));
    expect(mockedResetCase).toHaveBeenCalledWith('mod-kraam', 'exam-2');
    expect(await screen.findByTestId('question-text')).toHaveTextContent('Wat doe je eerst?');
  });

  it('blocks direct exam URL access without calling startCase or getCurrentQuestion when practice cases are incomplete', async () => {
    const examCase: CourseCase = {
      ...makePphCase('DOING'),
      uuid: 'exam-locked',
      name: 'Eindtoets kraamzorg',
      type: 'TEST',
      progress: {
        user_uuid: 'u-1',
        case_uuid: 'exam-locked',
        status: 'DOING',
        current_question_uuid: 'q-1',
        started_at: '2026-12-05T10:00:00Z',
        completed_at: null,
        deadline: null,
      },
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedListModuleCases.mockResolvedValueOnce([makePphCase('DOING'), examCase]);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets/exam-locked']}>
        <Routes>
          <Route
            path="/modules/:moduleId"
            element={<div data-testid="module-cases-screen">Oefencasussen</div>}
          />
          <Route
            path="/modules/:moduleId/eindtoets"
            element={<div data-testid="exam-overview-screen">Eindtoets overzicht</div>}
          />
          <Route
            path="/modules/:moduleId/eindtoets/:caseId"
            element={<CasePracticeScreen routeMode="exam" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    const lockedState = await screen.findByTestId('exam-locked-state');
    expect(lockedState).toHaveTextContent('Eindtoets nog vergrendeld');
    expect(lockedState).toHaveTextContent(
      'Rond eerst alle oefencasussen van deze module af (0 van 1 afgerond) voordat je de eindtoets start.',
    );
    expect(mockedStartCase).not.toHaveBeenCalled();
    expect(mockedGetCurrentQuestion).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('umcg_last_opened_case_mod-kraam')).toBeNull();

    await user.click(screen.getByTestId('exam-locked-cases-button'));
    expect(screen.getByTestId('module-cases-screen')).toBeInTheDocument();
  });

  it('blocks direct /cases/:caseId URL access for a TEST item when practice cases are incomplete', async () => {
    const examCase: CourseCase = {
      ...makePphCase('NOT_STARTED'),
      uuid: 'exam-direct',
      name: 'Eindtoets kraamzorg',
      type: 'TEST',
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedListModuleCases.mockResolvedValueOnce([makePphCase('NOT_STARTED'), examCase]);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/cases/exam-direct']}>
        <Routes>
          <Route
            path="/modules/:moduleId/eindtoets"
            element={<div data-testid="exam-overview-screen">Eindtoets overzicht</div>}
          />
          <Route path="/modules/:moduleId/cases/:caseId" element={<CasePracticeScreen />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('exam-locked-state')).toHaveTextContent(
      'Eindtoets nog vergrendeld',
    );
    expect(mockedStartCase).not.toHaveBeenCalled();
    expect(mockedGetCurrentQuestion).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('umcg_last_opened_case_mod-kraam')).toBeNull();

    await user.click(screen.getByTestId('exam-locked-overview-button'));
    expect(screen.getByTestId('exam-overview-screen')).toBeInTheDocument();
  });

  it('allows CMS admins to preview a locked exam with a calm preview banner', async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        ...nurseUser,
        uuid: 'u-cms',
        permissions: [{ resource: 'CASES', access: 'READ' }],
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    const examCase: CourseCase = {
      ...makePphCase('NOT_STARTED'),
      uuid: 'exam-preview',
      name: 'Eindtoets kraamzorg',
      background_text: null,
      type: 'TEST',
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedListModuleCases.mockResolvedValueOnce([makePphCase('NOT_STARTED'), examCase]);
    mockedStartCase.mockResolvedValueOnce({ ...examCase.progress, status: 'DOING' });
    mockedGetCurrentQuestion.mockResolvedValueOnce({
      uuid: 'q-1',
      case_uuid: 'exam-preview',
      description: 'Eerste toetsvraag?',
      type: 'TRUE_FALSE',
      options: [
        { uuid: 'opt-ja', text: 'Ja' },
        { uuid: 'opt-nee', text: 'Nee' },
      ],
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets/exam-preview']}>
        <Routes>
          <Route
            path="/modules/:moduleId/eindtoets/:caseId"
            element={<CasePracticeScreen routeMode="exam" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('exam-admin-preview-banner')).toHaveTextContent(
      'Beheerdervoorvertoning: voor verpleegkundigen is deze eindtoets pas beschikbaar na het afronden van alle oefencasussen.',
    );
    expect(screen.queryByTestId('exam-locked-state')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('case-intro-next-button'));
    expect(mockedStartCase).toHaveBeenCalledWith('mod-kraam', 'exam-preview');
    expect(await screen.findByTestId('question-text')).toHaveTextContent('Eerste toetsvraag?');
    expect(screen.getByTestId('exam-admin-preview-banner')).toBeInTheDocument();
  });

  it('shows short confirmation for intermediate correct exam answers while keeping backend explanation on wrong answers', async () => {
    const examCase: CourseCase = {
      ...makePphCase('DOING'),
      uuid: 'exam-feedback',
      name: 'Eindtoets kraamzorg',
      background_text: null,
      type: 'TEST',
    };

    mockedGetModuleCase.mockResolvedValueOnce(examCase);
    mockedListCaseTerms.mockResolvedValueOnce([]);
    mockedListModuleCases.mockResolvedValueOnce([makePphCase('COMPLETED'), examCase]);
    mockedGetCurrentQuestion.mockResolvedValueOnce({
      uuid: 'q-1',
      case_uuid: 'exam-feedback',
      description: 'Vraag 1?',
      type: 'TRUE_FALSE',
      options: [
        { uuid: 'opt-ja', text: 'Ja' },
        { uuid: 'opt-nee', text: 'Nee' },
      ],
    });
    mockedSubmitQuestionAnswer
      .mockResolvedValueOnce({
        progress: { ...examCase.progress, current_question_uuid: 'q-2' },
        correct: true,
        explanation: 'Uitgebreide coachinguitleg die verborgen blijft tijdens de toets.',
        next_question: {
          uuid: 'q-2',
          case_uuid: 'exam-feedback',
          description: 'Vraag 2?',
          type: 'TRUE_FALSE',
          options: [
            { uuid: 'opt-1', text: 'Optie 1' },
            { uuid: 'opt-2', text: 'Optie 2' },
          ],
        },
      })
      .mockResolvedValueOnce({
        progress: { ...examCase.progress, status: 'FAILED' },
        correct: false,
        explanation: 'Dit beleid past niet bij de richtlijn.',
      });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/modules/mod-kraam/eindtoets/exam-feedback']}>
        <Routes>
          <Route
            path="/modules/:moduleId/eindtoets/:caseId"
            element={<CasePracticeScreen routeMode="exam" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(await screen.findByTestId('option-button-opt-ja'));
    await user.click(screen.getByTestId('submit-answer-button'));

    const correctFeedback = await screen.findByTestId('answer-feedback');
    expect(correctFeedback).toHaveTextContent('Antwoord goedgekeurd');
    expect(correctFeedback).toHaveTextContent(
      'Je antwoord is juist. Ga door naar de volgende vraag.',
    );
    expect(correctFeedback).not.toHaveTextContent('Uitgebreide coachinguitleg');

    await user.click(screen.getByTestId('case-next-step-button'));
    expect(screen.getByTestId('question-text')).toHaveTextContent('Vraag 2?');

    await user.click(screen.getByTestId('option-button-opt-2'));
    await user.click(screen.getByTestId('submit-answer-button'));

    const wrongFeedback = await screen.findByTestId('answer-feedback');
    expect(wrongFeedback).toHaveTextContent('Nog niet behaald');
    expect(wrongFeedback).toHaveTextContent('Dit beleid past niet bij de richtlijn.');
  });
});
