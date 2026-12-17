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
    startCase: vi.fn(),
    resetCase: vi.fn(),
    getCurrentQuestion: vi.fn(),
    submitQuestionAnswer: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModuleCase = vi.mocked(getModuleCase);
const mockedListCaseTerms = vi.mocked(listCaseTerms);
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
});
