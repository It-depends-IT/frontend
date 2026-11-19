import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { useAuth } from '../src/context/AuthContext';
import { TwoFactorScreen } from '../src/screens/TwoFactorScreen';
import { ApiError } from '../src/services/apiClient';

jest.mock('../src/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const mockedUseAuth = jest.mocked(useAuth);

describe('TwoFactorScreen', () => {
  const verifyTwoFactor = jest.fn();
  const cancelTwoFactor = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: null,
      token: null,
      isLoading: false,
      pendingChallengeToken: 'challenge-token',
      signIn: jest.fn(),
      verifyTwoFactor,
      cancelTwoFactor,
      registerAccount: jest.fn(),
      signOut: jest.fn(),
    });
  });

  it('renders heading, code input, verify button and back link', async () => {
    await render(<TwoFactorScreen />);

    expect(screen.getByText('Tweestapsverificatie (2FA)')).toBeTruthy();
    expect(screen.getByTestId('totp-input')).toBeTruthy();
    expect(screen.getByTestId('verify-button')).toBeTruthy();
    expect(screen.getByTestId('back-to-login-link')).toBeTruthy();
  });

  it('shows validation error when code is invalid and does not call verifyTwoFactor', async () => {
    const user = userEvent.setup();
    await render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '123');
    await user.press(screen.getByTestId('verify-button'));

    expect(screen.getByTestId('totp-input-error')).toHaveTextContent(
      'Vul een geldige 6-cijferige verificatiecode in.',
    );
    expect(verifyTwoFactor).not.toHaveBeenCalled();
  });

  it('strips non-digits and submits a 6-digit code', async () => {
    verifyTwoFactor.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    await render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '12a34b56');
    await user.press(screen.getByTestId('verify-button'));

    await waitFor(() => {
      expect(verifyTwoFactor).toHaveBeenCalledWith('123456');
    });
  });

  it('shows mapped error message when verification fails', async () => {
    verifyTwoFactor.mockRejectedValueOnce(new ApiError(401, 'Invalid code'));
    const user = userEvent.setup();
    await render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '654321');
    await user.press(screen.getByTestId('verify-button'));

    await waitFor(() => {
      expect(screen.getByTestId('two-factor-error')).toHaveTextContent(
        'Ongeldige verificatiecode. Probeer het opnieuw.',
      );
    });
  });

  it('cancels two-factor flow and navigates back to login', async () => {
    const onBackToLogin = jest.fn();
    const user = userEvent.setup();
    await render(<TwoFactorScreen onBackToLogin={onBackToLogin} />);

    await user.press(screen.getByTestId('back-to-login-link'));

    expect(cancelTwoFactor).toHaveBeenCalledTimes(1);
    expect(onBackToLogin).toHaveBeenCalledTimes(1);
  });
});
