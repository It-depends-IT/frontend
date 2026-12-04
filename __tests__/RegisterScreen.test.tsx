import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuthProvider } from '../src/context/AuthContext';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import { ApiError } from '../src/services/apiClient';
import * as authService from '../src/services/authService';
import * as tokenStorage from '../src/services/tokenStorage';
import { TurnstileRenderOptions } from '../src/services/turnstile';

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

function renderRegisterScreen(props: Parameters<typeof RegisterScreen>[0] = {}) {
  return render(
    <AuthProvider>
      <RegisterScreen {...props} />
    </AuthProvider>,
  );
}

describe('RegisterScreen', () => {
  beforeEach(() => {
    installMockTurnstile();
  });

  afterEach(async () => {
    delete window.turnstile;
    await tokenStorage.clearStoredToken();
    vi.restoreAllMocks();
  });

  it('shows validation errors on empty submit and mismatched passwords', async () => {
    const registerSpy = vi.spyOn(authService, 'registerAndLogin');
    const user = userEvent.setup();
    renderRegisterScreen();

    await user.click(screen.getByTestId('register-button'));
    expect(screen.getByTestId('register-email-input-error')).toHaveTextContent(
      'Vul je werkmailadres in.',
    );
    expect(screen.getByTestId('register-password-input-error')).toHaveTextContent(
      'Kies een wachtwoord.',
    );
    expect(registerSpy).not.toHaveBeenCalled();

    await user.type(screen.getByTestId('register-email-input'), 'nina@umcg.nl');
    await user.type(screen.getByTestId('register-password-input'), 'password123');
    await user.type(screen.getByTestId('register-password-confirm-input'), 'anders123');
    await user.click(screen.getByTestId('register-button'));

    expect(screen.getByTestId('register-password-confirm-input-error')).toHaveTextContent(
      'De wachtwoorden komen niet overeen.',
    );
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('submits registration and displays Dutch error on 409 or 422', async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(authService, 'registerAndLogin')
      .mockRejectedValueOnce(new ApiError(409, 'user exists'))
      .mockRejectedValueOnce(new ApiError(422, 'no company is registered for this email domain'));

    renderRegisterScreen();

    await user.type(screen.getByTestId('name-first-input'), 'Nina');
    await user.type(screen.getByTestId('name-last-input'), 'Bakker');
    await user.type(screen.getByTestId('register-email-input'), 'nina@umcg.nl');
    await user.type(screen.getByTestId('register-password-input'), 'password123');
    await user.type(screen.getByTestId('register-password-confirm-input'), 'password123');
    await user.click(screen.getByTestId('register-button'));

    await waitFor(() => {
      expect(screen.getByTestId('register-error')).toHaveTextContent(
        'Er bestaat al een account met dit e-mailadres.',
      );
    });
    expect(spy).toHaveBeenCalledWith(
      {
        name_first: 'Nina',
        name_last: 'Bakker',
        email: 'nina@umcg.nl',
        password: 'password123',
      },
      expect.any(Function),
    );

    await user.click(screen.getByTestId('register-button'));
    await waitFor(() => {
      expect(screen.getByTestId('register-error')).toHaveTextContent(
        'Dit e-maildomein is nog niet gekoppeld aan een ziekenhuis of organisatie.',
      );
    });
  });

  it('calls onNavigateToLogin when login link is pressed', async () => {
    const onNavigateToLogin = vi.fn();
    const user = userEvent.setup();
    renderRegisterScreen({ onNavigateToLogin });

    await user.click(screen.getByTestId('login-link'));
    expect(onNavigateToLogin).toHaveBeenCalledTimes(1);
  });
});
