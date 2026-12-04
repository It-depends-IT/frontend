import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useAuth } from '../src/context/AuthContext';
import { TwoFactorScreen } from '../src/screens/TwoFactorScreen';
import { ApiError } from '../src/services/apiClient';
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

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

describe('TwoFactorScreen', () => {
  const verifyTwoFactor = vi.fn();
  const cancelTwoFactor = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    installMockTurnstile();
    mockedUseAuth.mockReturnValue({
      user: null,
      token: null,
      isLoading: false,
      pendingChallengeToken: 'challenge-token',
      signIn: vi.fn(),
      verifyTwoFactor,
      cancelTwoFactor,
      registerAccount: vi.fn(),
      signOut: vi.fn(),
    });
  });

  afterEach(() => {
    delete window.turnstile;
  });

  it('renders heading, code input, verify button and back link', () => {
    render(<TwoFactorScreen />);

    expect(screen.getByText('Tweestapsverificatie (2FA)')).toBeInTheDocument();
    expect(screen.getByTestId('totp-input')).toBeInTheDocument();
    expect(screen.getByTestId('verify-button')).toBeInTheDocument();
    expect(screen.getByTestId('back-to-login-link')).toBeInTheDocument();
  });

  it('shows validation error when code is invalid and does not call verifyTwoFactor', async () => {
    const user = userEvent.setup();
    render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '123');
    await user.click(screen.getByTestId('verify-button'));

    expect(screen.getByTestId('totp-input-error')).toHaveTextContent(
      'Vul een geldige 6-cijferige verificatiecode in.',
    );
    expect(verifyTwoFactor).not.toHaveBeenCalled();
  });

  it('strips non-digits and submits a 6-digit code', async () => {
    verifyTwoFactor.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '12a34b56');
    await user.click(screen.getByTestId('verify-button'));

    await waitFor(() => {
      expect(verifyTwoFactor).toHaveBeenCalledWith('123456', 'mock-turnstile-token');
    });
  });

  it('shows mapped error message when verification fails', async () => {
    verifyTwoFactor.mockRejectedValueOnce(new ApiError(401, 'Invalid code'));
    const user = userEvent.setup();
    render(<TwoFactorScreen />);

    await user.type(screen.getByTestId('totp-input'), '654321');
    await user.click(screen.getByTestId('verify-button'));

    await waitFor(() => {
      expect(screen.getByTestId('two-factor-error')).toHaveTextContent(
        'Ongeldige verificatiecode. Probeer het opnieuw.',
      );
    });
  });

  it('cancels two-factor flow and navigates back to login', async () => {
    const onBackToLogin = vi.fn();
    const user = userEvent.setup();
    render(<TwoFactorScreen onBackToLogin={onBackToLogin} />);

    await user.click(screen.getByTestId('back-to-login-link'));

    expect(cancelTwoFactor).toHaveBeenCalledTimes(1);
    expect(onBackToLogin).toHaveBeenCalledTimes(1);
  });
});
