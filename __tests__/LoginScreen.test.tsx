import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuthProvider } from '../src/context/AuthContext';
import { LoginScreen } from '../src/screens/LoginScreen';
import * as accountSecurityService from '../src/services/accountSecurityService';
import { ApiError } from '../src/services/apiClient';
import * as authService from '../src/services/authService';
import * as tokenStorage from '../src/services/tokenStorage';
import { TurnstileRenderOptions } from '../src/services/turnstile';
import * as webauthn from '../src/utils/webauthn';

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

function renderLoginScreen(props: Parameters<typeof LoginScreen>[0] = {}) {
  return render(
    <AuthProvider>
      <LoginScreen {...props} />
    </AuthProvider>,
  );
}

describe('LoginScreen', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(async () => {
    delete window.turnstile;
    await tokenStorage.clearStoredToken();
    vi.restoreAllMocks();
  });

  it('shows field validation errors when submitted empty', async () => {
    const loginSpy = vi.spyOn(authService, 'login');
    const user = userEvent.setup();
    renderLoginScreen();

    await user.click(screen.getByTestId('login-button'));

    expect(screen.getByTestId('email-input-error')).toHaveTextContent('Vul je e-mailadres in.');
    expect(screen.getByTestId('password-input-error')).toHaveTextContent('Vul je wachtwoord in.');
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('calls login service and displays Dutch error on 401', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'login').mockRejectedValue(new ApiError(401, 'invalid credentials'));
    renderLoginScreen();

    await user.type(screen.getByTestId('email-input'), 'nina@umcg.nl');
    await user.type(screen.getByTestId('password-input'), 'foutwachtwoord');
    await user.click(screen.getByTestId('login-button'));

    await waitFor(() => {
      expect(screen.getByTestId('login-error')).toHaveTextContent(
        'Onjuist e-mailadres of wachtwoord.',
      );
    });
  });

  it('triggers onTwoFactorRequired when 2FA is needed', async () => {
    const onTwoFactorRequired = vi.fn();
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(authService, 'login').mockResolvedValue({
      two_factor_required: true,
      challenge_token: 'ch-123',
    });

    renderLoginScreen({ onTwoFactorRequired });

    await user.type(screen.getByTestId('email-input'), 'sophie@umcg.nl');
    await user.type(screen.getByTestId('password-input'), 'password123');
    await user.click(screen.getByTestId('login-button'));

    await waitFor(() => {
      expect(onTwoFactorRequired).toHaveBeenCalledTimes(1);
    });
    expect(loginSpy).toHaveBeenCalledWith(
      { email: 'sophie@umcg.nl', password: 'password123' },
      'mock-turnstile-token',
    );
  });

  it('calls navigation callbacks for forgot password and register', async () => {
    const onForgotPassword = vi.fn();
    const onNavigateToRegister = vi.fn();
    const user = userEvent.setup();

    renderLoginScreen({ onForgotPassword, onNavigateToRegister });

    await user.click(screen.getByTestId('forgot-password-link'));
    await user.click(screen.getByTestId('register-link'));

    expect(onForgotPassword).toHaveBeenCalledTimes(1);
    expect(onNavigateToRegister).toHaveBeenCalledTimes(1);
  });

  it('signs in with a passkey when WebAuthn is supported', async () => {
    const user = userEvent.setup();
    vi.spyOn(webauthn, 'isWebAuthnSupported').mockReturnValue(true);
    vi.spyOn(accountSecurityService, 'beginPasskeyLogin').mockResolvedValue({
      challenge_token: 'pk-ch-1',
      options: { publicKey: { challenge: 'abc' } },
    });
    vi.spyOn(webauthn, 'getPasskeyAssertion').mockResolvedValue({ id: 'cred-1' });
    const completeSpy = vi.spyOn(accountSecurityService, 'completePasskeyLogin').mockResolvedValue({
      two_factor_required: false,
      token: 'jwt-passkey-1',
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
    });

    renderLoginScreen();

    await user.click(screen.getByTestId('passkey-login-button'));

    await waitFor(() => {
      expect(completeSpy).toHaveBeenCalledWith('pk-ch-1', { id: 'cred-1' });
    });
    expect(await tokenStorage.getStoredToken()).toBe('jwt-passkey-1');
  });
});
