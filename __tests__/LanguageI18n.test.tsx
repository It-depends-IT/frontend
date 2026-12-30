import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { PreferencesProvider } from '../src/context/PreferencesContext';
import { CasePracticeScreen } from '../src/screens/CasePracticeScreen';
import { FinalExamOverviewScreen } from '../src/screens/FinalExamOverviewScreen';
import { HomeScreen } from '../src/screens/HomeScreen';
import { LoginScreen } from '../src/screens/LoginScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { TheoryOverviewScreen } from '../src/screens/TheoryOverviewScreen';
import { listPasskeys, listSessions } from '../src/services/accountSecurityService';
import {
  getModule,
  getModuleCase,
  listCaseTerms,
  listModuleCases,
  listModuleTheories,
} from '../src/services/coursesService';
import { TurnstileRenderOptions } from '../src/services/turnstile';
import { UI_PREFERENCES_STORAGE_KEY } from '../src/utils/preferencesStorage';
import { isWebAuthnSupported } from '../src/utils/webauthn';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCKQR'),
  },
}));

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
    listModuleCases: vi.fn(),
    getModuleCase: vi.fn(),
    listCaseTerms: vi.fn(),
  };
});

vi.mock('../src/services/accountSecurityService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/accountSecurityService')>(
    '../src/services/accountSecurityService',
  );
  return {
    ...actual,
    listPasskeys: vi.fn(),
    listSessions: vi.fn(),
  };
});

vi.mock('../src/utils/webauthn', async () => {
  const actual = await vi.importActual<typeof import('../src/utils/webauthn')>(
    '../src/utils/webauthn',
  );
  return {
    ...actual,
    isWebAuthnSupported: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedGetModule = vi.mocked(getModule);
const mockedListModuleTheories = vi.mocked(listModuleTheories);
const mockedListModuleCases = vi.mocked(listModuleCases);
const mockedGetModuleCase = vi.mocked(getModuleCase);
const mockedListCaseTerms = vi.mocked(listCaseTerms);
const mockedListPasskeys = vi.mocked(listPasskeys);
const mockedListSessions = vi.mocked(listSessions);
const mockedIsWebAuthnSupported = vi.mocked(isWebAuthnSupported);

function installMockTurnstile(token = 'mock-turnstile-token') {
  let options: TurnstileRenderOptions | undefined;
  window.turnstile = {
    ready: (cb) => cb(),
    render: (_container, opts) => {
      options = opts;
      return 'mock-widget';
    },
    execute: () => {
      options?.callback?.(token);
    },
    reset: vi.fn(),
    remove: vi.fn(),
  };
}

function setStoredLanguage(language: 'nl' | 'en') {
  window.localStorage.setItem(
    UI_PREFERENCES_STORAGE_KEY,
    JSON.stringify({ letterMode: 'standard', colorMode: 'light', language }),
  );
}

describe('Language i18n screen rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    document.documentElement.lang = '';
    installMockTurnstile();
    mockedIsWebAuthnSupported.mockReturnValue(true);
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u-1',
        name_first: 'Emma',
        name_last: 'de Vries',
        email: 'emma@umcg.nl',
        status: 'ACTIVE',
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
      refreshUser: vi.fn(),
      signOut: vi.fn(),
    });
  });

  afterEach(() => {
    delete window.turnstile;
  });

  it('switches HomeScreen immediately to English via the header dropdown and updates html lang', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <PreferencesProvider>
          <HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Emma de Vries!');
    await user.click(screen.getByTestId('help-button'));
    expect(screen.getByTestId('menu-info')).toHaveTextContent(
      'Hulp en uitleg worden in een volgende sprint toegevoegd.',
    );

    await user.click(screen.getByTestId('settings-button'));
    await user.click(screen.getByTestId('settings-language-en'));

    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welcome back Emma de Vries!');
    expect(screen.getByTestId('menu-info')).toHaveTextContent(
      'Help and guidance will be added in a next sprint.',
    );
    expect(screen.getByTestId('menu-cases-button')).toHaveTextContent('Practice with a case');
    expect(screen.getByTestId('menu-theory-button')).toHaveTextContent('View theory');
    expect(screen.getByTestId('menu-exam-button')).toHaveTextContent('Final exam');
  });

  it('renders LoginScreen and validation errors in English when en is stored', async () => {
    setStoredLanguage('en');
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <LoginScreen />
      </PreferencesProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Maternity Ward Practice')).toBeInTheDocument();
    expect(screen.getByTestId('forgot-password-link')).toHaveTextContent('Forgot password?');

    await user.click(screen.getByTestId('login-button'));

    expect(screen.getByTestId('email-input-error')).toHaveTextContent('Enter your email address.');
    expect(screen.getByTestId('password-input-error')).toHaveTextContent('Enter your password.');

    await user.click(screen.getByTestId('forgot-password-link'));
    expect(screen.getByRole('heading', { name: 'Forgot password?' })).toBeInTheDocument();
    expect(screen.getByTestId('forgot-submit-button')).toHaveTextContent('Request reset link');
  });

  it('renders TheoryOverviewScreen in English while keeping CMS content intact', async () => {
    setStoredLanguage('en');
    mockedGetModule.mockResolvedValue({
      uuid: 'mod-1',
      department_uuid: 'dep-1',
      title: 'Kraamzorg Basis',
      description: '<p>CMS beschrijving</p>',
      estimated_study_time: 20,
      certificate_enabled: false,
    });
    mockedListModuleTheories.mockResolvedValue([
      {
        uuid: 't-1',
        module_uuid: 'mod-1',
        name: 'Vitale controles',
        description: '<p>Meet pols en bloeddruk.</p>',
        estimated_study_time: 10,
        sort_index: 0,
        status: 'PUBLISHED',
        created_at: '2026-12-01T10:00:00Z',
        updated_at: '2026-12-01T10:00:00Z',
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/modules/mod-1/theories']}>
        <PreferencesProvider>
          <Routes>
            <Route path="/modules/:moduleId/theories" element={<TheoryOverviewScreen />} />
          </Routes>
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('theory-overview-heading')).toHaveTextContent('View theory');
    expect(screen.getByTestId('back-to-modules-button')).toHaveTextContent('← Back to modules');
    expect(screen.getByTestId('theory-count')).toHaveTextContent('1 of 1 topic');
    expect(screen.getByTestId('theory-card-t-1')).toHaveTextContent('Vitale controles');
    expect(screen.getByTestId('theory-card-t-1')).toHaveTextContent('Estimated time: 10 min');
    expect(screen.getByTestId('theory-action-t-1')).toHaveTextContent('Read theory');
  });

  it('renders FinalExamOverviewScreen in English with calm guilt-free status labels', async () => {
    setStoredLanguage('en');
    mockedGetModule.mockResolvedValue({
      uuid: 'mod-1',
      department_uuid: 'dep-1',
      title: 'Kraamzorg Basis',
      description: null,
      estimated_study_time: 20,
      certificate_enabled: true,
    });
    mockedListModuleCases.mockResolvedValue([
      {
        uuid: 'case-1',
        module_uuid: 'mod-1',
        name: 'Casus 1',
        description: null,
        background_text: null,
        estimated_study_time: 10,
        sort_index: 0,
        type: 'CASE',
        start_question_uuid: 'q-1',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'case-1',
          status: 'COMPLETED',
          current_question_uuid: null,
          started_at: '2026-12-01T10:00:00Z',
          completed_at: '2026-12-01T10:10:00Z',
          deadline: null,
        },
      },
      {
        uuid: 'exam-1',
        module_uuid: 'mod-1',
        name: 'Eindtoets Basis',
        description: '<p>Toetsomschrijving</p>',
        background_text: null,
        estimated_study_time: 15,
        sort_index: 1,
        type: 'TEST',
        start_question_uuid: 'q-2',
        progress: {
          user_uuid: 'u-1',
          case_uuid: 'exam-1',
          status: 'FAILED',
          current_question_uuid: null,
          started_at: '2026-12-02T10:00:00Z',
          completed_at: null,
          deadline: null,
        },
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/modules/mod-1/eindtoets']}>
        <PreferencesProvider>
          <Routes>
            <Route path="/modules/:moduleId/eindtoets" element={<FinalExamOverviewScreen />} />
          </Routes>
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('exam-overview-heading')).toHaveTextContent('Final exam');
    expect(screen.getByTestId('exam-prerequisite-card')).toHaveTextContent(
      'Practice cases: 1 of 1 completed',
    );
    expect(screen.getByTestId('exam-card-exam-1')).toHaveTextContent('Not passed yet');
    expect(screen.getByTestId('exam-action-exam-1')).toHaveTextContent('Try again');
    expect(screen.getByTestId('exam-certificate-note')).toHaveTextContent(
      'After completing all practice cases and passing the final exam',
    );
  });

  it('renders CasePracticeScreen intro copy in English when en is stored', async () => {
    setStoredLanguage('en');
    mockedGetModuleCase.mockResolvedValue({
      uuid: 'case-1',
      module_uuid: 'mod-1',
      name: 'Bloedverlies na bevalling',
      description: '<p>Casus beschrijving</p>',
      background_text: '<p>Achtergrond</p>',
      estimated_study_time: 12,
      sort_index: 0,
      type: 'CASE',
      start_question_uuid: 'q-1',
      progress: {
        user_uuid: 'u-1',
        case_uuid: 'case-1',
        status: 'FAILED',
        current_question_uuid: null,
        started_at: null,
        completed_at: null,
        deadline: null,
      },
    });
    mockedListCaseTerms.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/modules/mod-1/cases/case-1']}>
        <PreferencesProvider>
          <Routes>
            <Route path="/modules/:moduleId/cases/:caseId" element={<CasePracticeScreen />} />
          </Routes>
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId('case-intro-step')).toBeInTheDocument();
    expect(screen.getByTestId('case-failed-notice')).toHaveTextContent(
      'This attempt is not complete yet. Read through the case calmly and try again.',
    );
    expect(screen.getByText('Practice step by step')).toBeInTheDocument();
    expect(screen.getByText('Estimated time: 12 min')).toBeInTheDocument();
    expect(screen.getByTestId('case-intro-next-button')).toHaveTextContent('Next');
  });

  it('renders SettingsScreen in English with en-GB formatted session timestamps', async () => {
    setStoredLanguage('en');
    const createdAt = '2026-12-09T09:00:00Z';
    const expiresAt = '2026-12-10T09:00:00Z';
    const expectedCreated = new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(createdAt));
    const expectedExpires = new Intl.DateTimeFormat('en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(expiresAt));

    mockedListPasskeys.mockResolvedValue([]);
    mockedListSessions.mockResolvedValue([
      {
        uuid: 'sess-current',
        login_method: 'PASSWORD',
        ip_address: '10.0.0.1',
        user_agent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0',
        created_at: createdAt,
        expires_at: expiresAt,
        current: true,
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/instellingen']}>
        <PreferencesProvider>
          <SettingsScreen />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('session-item-sess-current')).toBeInTheDocument();
    });

    expect(screen.getByTestId('settings-heading')).toHaveTextContent('Account & security');
    expect(screen.getByTestId('settings-back-button')).toHaveTextContent('← Back to menu');
    expect(screen.getByTestId('settings-2fa-badge')).toHaveTextContent('Disabled');
    expect(screen.getByTestId('passkeys-empty-state')).toHaveTextContent(
      'You have not registered any passkeys yet.',
    );
    expect(screen.getByTestId('session-item-sess-current')).toHaveTextContent(
      'Google Chrome on Windows',
    );
    expect(screen.getByTestId('session-item-sess-current')).toHaveTextContent('Current session');
    expect(screen.getByTestId('session-item-sess-current')).toHaveTextContent('Password');
    expect(screen.getByTestId('session-item-sess-current')).toHaveTextContent(
      `Signed in: ${expectedCreated} · Valid until: ${expectedExpires}`,
    );
  });
});
