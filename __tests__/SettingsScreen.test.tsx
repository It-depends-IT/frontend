import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { useAuth } from '../src/context/AuthContext';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import {
  beginPasskeyRegistration,
  deletePasskey,
  enableTwoFactor,
  finishPasskeyRegistration,
  listPasskeys,
  listSessions,
  revokeSession,
  setupTwoFactor,
} from '../src/services/accountSecurityService';
import { TurnstileRenderOptions } from '../src/services/turnstile';
import { createPasskeyCredential, isWebAuthnSupported } from '../src/utils/webauthn';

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

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCKQR'),
  },
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../src/services/accountSecurityService', async () => {
  const actual = await vi.importActual<typeof import('../src/services/accountSecurityService')>(
    '../src/services/accountSecurityService',
  );
  return {
    ...actual,
    setupTwoFactor: vi.fn(),
    enableTwoFactor: vi.fn(),
    disableTwoFactor: vi.fn(),
    listPasskeys: vi.fn(),
    beginPasskeyRegistration: vi.fn(),
    finishPasskeyRegistration: vi.fn(),
    deletePasskey: vi.fn(),
    listSessions: vi.fn(),
    revokeSession: vi.fn(),
  };
});

vi.mock('../src/utils/webauthn', async () => {
  const actual = await vi.importActual<typeof import('../src/utils/webauthn')>(
    '../src/utils/webauthn',
  );
  return {
    ...actual,
    isWebAuthnSupported: vi.fn(),
    createPasskeyCredential: vi.fn(),
  };
});

const mockedUseAuth = vi.mocked(useAuth);
const mockedSetupTwoFactor = vi.mocked(setupTwoFactor);
const mockedEnableTwoFactor = vi.mocked(enableTwoFactor);
const mockedListPasskeys = vi.mocked(listPasskeys);
const mockedBeginPasskeyRegistration = vi.mocked(beginPasskeyRegistration);
const mockedFinishPasskeyRegistration = vi.mocked(finishPasskeyRegistration);
const mockedDeletePasskey = vi.mocked(deletePasskey);
const mockedListSessions = vi.mocked(listSessions);
const mockedRevokeSession = vi.mocked(revokeSession);
const mockedIsWebAuthnSupported = vi.mocked(isWebAuthnSupported);
const mockedCreatePasskeyCredential = vi.mocked(createPasskeyCredential);

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/instellingen']}>
      <Routes>
        <Route path="/menu" element={<div data-testid="menu-screen">Menu</div>} />
        <Route path="/instellingen" element={<SettingsScreen />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SettingsScreen', () => {
  const refreshUser = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    installMockTurnstile();
    mockedIsWebAuthnSupported.mockReturnValue(true);
    mockedListPasskeys.mockResolvedValue([]);
    mockedListSessions.mockResolvedValue([
      {
        uuid: 'sess-current',
        login_method: 'PASSWORD',
        ip_address: '10.0.0.1',
        user_agent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0.0.0',
        created_at: '2026-12-09T09:00:00Z',
        expires_at: '2026-12-10T09:00:00Z',
        current: true,
      },
      {
        uuid: 'sess-other',
        login_method: 'PASSKEY',
        ip_address: '10.0.0.2',
        user_agent: 'Mozilla/5.0 (Macintosh) Safari/605.1.15',
        created_at: '2026-12-08T14:00:00Z',
        expires_at: '2026-12-09T14:00:00Z',
        current: false,
      },
    ]);
  });

  afterEach(() => {
    delete window.turnstile;
  });

  it('sets up and enables TOTP 2FA and revokes another active session', async () => {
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
      refreshUser,
      signOut: vi.fn(),
    });
    mockedSetupTwoFactor.mockResolvedValueOnce({
      secret: 'JBSWY3DPEHPK3PXP',
      url: 'otpauth://totp/UMCG:emma@umcg.nl?secret=JBSWY3DPEHPK3PXP',
    });
    mockedEnableTwoFactor.mockResolvedValueOnce(undefined);
    mockedRevokeSession.mockResolvedValueOnce(undefined);

    const user = userEvent.setup();
    renderSettings();

    expect(await screen.findByTestId('settings-2fa-badge')).toHaveTextContent('Uitgeschakeld');
    expect(screen.getByTestId('passkey-requires-2fa-note')).toBeInTheDocument();

    await user.click(screen.getByTestId('totp-start-setup-button'));
    expect(await screen.findByTestId('totp-secret-value')).toHaveTextContent('JBSWY3DPEHPK3PXP');

    await user.type(screen.getByTestId('totp-enable-code-input'), '123456');
    await user.click(screen.getByTestId('totp-confirm-enable-button'));

    expect(mockedEnableTwoFactor).toHaveBeenCalledWith('123456');
    expect(refreshUser).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('settings-2fa-status')).toHaveTextContent(
      'Tweefactorauthenticatie (2FA) is ingeschakeld.',
    );

    expect(screen.getByTestId('session-item-sess-current')).toHaveTextContent('Huidige sessie');
    expect(screen.queryByTestId('revoke-session-sess-current')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('revoke-session-sess-other'));
    expect(mockedRevokeSession).toHaveBeenCalledWith('sess-other');
    expect(screen.queryByTestId('session-item-sess-other')).not.toBeInTheDocument();
  });

  it('registers and deletes a passkey when 2FA is enabled', async () => {
    mockedUseAuth.mockReturnValue({
      user: {
        uuid: 'u-1',
        name_first: 'Emma',
        name_last: 'de Vries',
        email: 'emma@umcg.nl',
        status: 'ACTIVE',
        company_uuid: 'c-1',
        created: '2026-12-01T10:00:00Z',
        totp_enabled: true,
      },
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      refreshUser,
      signOut: vi.fn(),
    });
    mockedBeginPasskeyRegistration.mockResolvedValueOnce({
      challenge_token: 'ch-reg',
      options: { publicKey: { challenge: 'abc' } },
    });
    mockedCreatePasskeyCredential.mockResolvedValueOnce({ id: 'cred-1', type: 'public-key' });
    mockedFinishPasskeyRegistration.mockResolvedValueOnce({
      uuid: 'pk-1',
      user_uuid: 'u-1',
      name: 'Werklaptop',
      created_at: '2026-12-09T10:00:00Z',
      last_used: null,
    });
    mockedDeletePasskey.mockResolvedValueOnce(undefined);

    const user = userEvent.setup();
    renderSettings();

    expect(await screen.findByTestId('settings-2fa-badge')).toHaveTextContent('Ingeschakeld');
    await user.click(screen.getByTestId('passkey-open-form-button'));

    await user.type(screen.getByTestId('passkey-name-input'), 'Werklaptop');
    await user.type(screen.getByTestId('passkey-password-input'), 'MijnWachtwoord1!');
    await user.type(screen.getByTestId('passkey-totp-input'), '654321');
    await user.click(screen.getByTestId('passkey-register-submit-button'));

    expect(mockedBeginPasskeyRegistration).toHaveBeenCalledWith(
      'MijnWachtwoord1!',
      '654321',
      'mock-turnstile-token',
    );
    expect(mockedFinishPasskeyRegistration).toHaveBeenCalledWith(
      'ch-reg',
      'Werklaptop',
      {
        id: 'cred-1',
        type: 'public-key',
      },
      'mock-turnstile-token',
    );
    expect(await screen.findByTestId('passkeys-list')).toHaveTextContent('Werklaptop');
    expect(screen.getByTestId('totp-open-disable-button')).toBeDisabled();

    await user.click(screen.getByTestId('delete-passkey-pk-1'));
    expect(screen.getByTestId('delete-passkey-modal')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-delete-passkey-button'));

    expect(mockedDeletePasskey).toHaveBeenCalledWith('pk-1', 'mock-turnstile-token');
    expect(screen.getByTestId('passkeys-empty-state')).toBeInTheDocument();
  });
});
