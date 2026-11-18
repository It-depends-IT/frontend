import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { AuthProvider } from '../src/context/AuthContext';
import { LoginScreen } from '../src/screens/LoginScreen';
import { ApiError } from '../src/services/apiClient';
import * as authService from '../src/services/authService';
import * as tokenStorage from '../src/services/tokenStorage';

function renderLoginScreen(props: Parameters<typeof LoginScreen>[0] = {}) {
  return render(
    <AuthProvider>
      <LoginScreen {...props} />
    </AuthProvider>,
  );
}

describe('LoginScreen', () => {
  afterEach(async () => {
    await tokenStorage.clearStoredToken();
    jest.restoreAllMocks();
  });

  it('shows field validation errors when submitted empty', async () => {
    const loginSpy = jest.spyOn(authService, 'login');
    const user = userEvent.setup();
    await renderLoginScreen();

    await user.press(screen.getByTestId('login-button'));

    expect(screen.getByTestId('email-input-error')).toHaveTextContent('Vul je e-mailadres in.');
    expect(screen.getByTestId('password-input-error')).toHaveTextContent('Vul je wachtwoord in.');
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it('calls login service and displays Dutch error on 401', async () => {
    const user = userEvent.setup();
    jest.spyOn(authService, 'login').mockRejectedValue(new ApiError(401, 'invalid credentials'));
    await renderLoginScreen();

    await user.type(screen.getByTestId('email-input'), 'nina@umcg.nl');
    await user.type(screen.getByTestId('password-input'), 'foutwachtwoord');
    await user.press(screen.getByTestId('login-button'));

    await waitFor(() => {
      expect(screen.getByTestId('login-error')).toHaveTextContent(
        'Onjuist e-mailadres of wachtwoord.',
      );
    });
  });

  it('triggers onTwoFactorRequired when 2FA is needed', async () => {
    const onTwoFactorRequired = jest.fn();
    const user = userEvent.setup();
    jest.spyOn(authService, 'login').mockResolvedValue({
      two_factor_required: true,
      challenge_token: 'ch-123',
    });

    await renderLoginScreen({ onTwoFactorRequired });

    await user.type(screen.getByTestId('email-input'), 'sophie@umcg.nl');
    await user.type(screen.getByTestId('password-input'), 'password123');
    await user.press(screen.getByTestId('login-button'));

    await waitFor(() => {
      expect(onTwoFactorRequired).toHaveBeenCalledTimes(1);
    });
  });

  it('calls navigation callbacks for forgot password and register', async () => {
    const onForgotPassword = jest.fn();
    const onNavigateToRegister = jest.fn();
    const user = userEvent.setup();

    await renderLoginScreen({ onForgotPassword, onNavigateToRegister });

    await user.press(screen.getByTestId('forgot-password-link'));
    await user.press(screen.getByTestId('register-link'));

    expect(onForgotPassword).toHaveBeenCalledTimes(1);
    expect(onNavigateToRegister).toHaveBeenCalledTimes(1);
  });
});
