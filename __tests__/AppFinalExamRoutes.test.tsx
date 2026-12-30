import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';

import { App } from '../src/App';
import { useAuth } from '../src/context/AuthContext';
import {
  getModule,
  getModuleCase,
  listCaseTerms,
  listModuleCases,
  listModules,
} from '../src/services/coursesService';

vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: vi.fn(),
}));

vi.mock('../src/services/coursesService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/coursesService')>(
    '../src/services/coursesService',
  );
  return {
    ...actual,
    listModules: vi.fn(),
    getModule: vi.fn(),
    listModuleCases: vi.fn(),
    getModuleCase: vi.fn(),
    listCaseTerms: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedListModules = vi.mocked(listModules);
const mockedGetModule = vi.mocked(getModule);
const mockedListModuleCases = vi.mocked(listModuleCases);
const mockedGetModuleCase = vi.mocked(getModuleCase);
const mockedListCaseTerms = vi.mocked(listCaseTerms);

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="current-location">{location.pathname}</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationDisplay />
    </MemoryRouter>,
  );
}

describe('App final exam routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it.each([
    '/eindtoets',
    '/modules/mod-1/eindtoets',
    '/modules/mod-1/eindtoets/exam-1',
  ])('redirects unauthenticated users from %s to /login', (path) => {
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    renderAt(path);

    expect(screen.getByTestId('current-location')).toHaveTextContent('/login');
  });

  it.each([
    '/eindtoets',
    '/modules/mod-1/eindtoets',
    '/modules/mod-1/eindtoets/exam-1',
  ])('redirects users with pending 2FA from %s to /login/2fa', (path) => {
    mockedUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
      pendingChallengeToken: 'challenge-1',
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });

    renderAt(path);

    expect(screen.getByTestId('current-location')).toHaveTextContent('/login/2fa');
  });

  it('uses exam copy and returns to /modules/:moduleId/eindtoets when a TEST item opens via /cases/:caseId', async () => {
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
    mockedListModules.mockResolvedValue([]);
    mockedGetModule.mockResolvedValue({
      uuid: 'mod-1',
      department_uuid: 'dep-1',
      title: 'Kraamzorg',
      description: null,
      estimated_study_time: 30,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValue([]);
    mockedGetModuleCase.mockResolvedValue({
      uuid: 'exam-1',
      module_uuid: 'mod-1',
      name: 'Eindtoets kraamzorg',
      description: 'Toets je kennis.',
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
    });
    mockedListCaseTerms.mockResolvedValue([]);

    const user = userEvent.setup();
    renderAt('/modules/mod-1/cases/exam-1');

    expect(await screen.findByText('EINDTOETS')).toBeInTheDocument();
    expect(screen.getByTestId('case-title')).toHaveTextContent('Eindtoets kraamzorg');

    await user.click(screen.getByTestId('case-intro-back-button'));
    expect(screen.getByTestId('current-location')).toHaveTextContent('/modules/mod-1/eindtoets');
  });
});
