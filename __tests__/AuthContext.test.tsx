import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { AuthProvider, useAuth } from '../src/context/AuthContext';
import * as authService from '../src/services/authService';
import * as tokenStorage from '../src/services/tokenStorage';

const demoUser: authService.AuthUser = {
  uuid: 'u1',
  name_first: 'Nina',
  name_last: 'Nurse',
  email: 'nina@umcg.nl',
  status: 'ONBOARDING',
  company_uuid: 'c1',
  created: '2026-11-18T12:00:00Z',
  totp_enabled: false,
};

function TestConsumer() {
  const { user, isLoading, pendingChallengeToken, signIn, verifyTwoFactor, registerAccount, signOut } =
    useAuth();

  return (
    <div>
      <span data-testid="loading">{isLoading ? 'loading' : 'ready'}</span>
      <span data-testid="user">{user ? user.email : 'none'}</span>
      <span data-testid="challenge">{pendingChallengeToken ?? 'none'}</span>
      <button type="button" onClick={() => void signIn('nina@umcg.nl', 'password123')}>
        SignIn
      </button>
      <button type="button" onClick={() => void verifyTwoFactor('123456')}>
        Verify2FA
      </button>
      <button
        type="button"
        onClick={() =>
          void registerAccount({
            email: 'nina@umcg.nl',
            password: 'password123',
            name_first: 'Nina',
            name_last: 'Nurse',
          })
        }
      >
        Register
      </button>
      <button type="button" onClick={() => void signOut()}>
        SignOut
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  afterEach(async () => {
    await tokenStorage.clearStoredToken();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('restores an existing session on mount', async () => {
    await tokenStorage.setStoredToken('saved-jwt');
    vi.spyOn(authService, 'getCurrentUser').mockResolvedValue(demoUser);

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
  });

  it('clears an invalid stored token and cached course state on mount', async () => {
    await tokenStorage.setStoredToken('expired-jwt');
    window.localStorage.setItem('umcg_last_opened_case_mod-1', 'case-1');
    vi.spyOn(authService, 'getCurrentUser').mockRejectedValue(new Error('401'));

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(await tokenStorage.getStoredToken()).toBeNull();
    expect(window.localStorage.getItem('umcg_last_opened_case_mod-1')).toBeNull();
  });

  it('supports 2FA sign-in flow and sign-out', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'login').mockResolvedValue({
      two_factor_required: true,
      challenge_token: 'ch-xyz',
    });
    vi.spyOn(authService, 'loginTwoFactor').mockResolvedValue({
      two_factor_required: false,
      token: 'jwt-2fa',
      user: demoUser,
    });
    const logoutSpy = vi.spyOn(authService, 'logout').mockRejectedValue(new Error('network'));

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

    await user.click(screen.getByText('SignIn'));
    expect(screen.getByTestId('challenge')).toHaveTextContent('ch-xyz');

    await user.click(screen.getByText('Verify2FA'));
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
    expect(screen.getByTestId('challenge')).toHaveTextContent('none');

    window.localStorage.setItem('umcg_last_opened_case_mod-1', 'case-1');
    window.localStorage.setItem('umcg_case_replay_mod-1_case-1', '{"questionIndex":0}');

    await user.click(screen.getByText('SignOut'));
    expect(logoutSpy).toHaveBeenCalledWith('jwt-2fa');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(await tokenStorage.getStoredToken()).toBeNull();
    expect(window.localStorage.getItem('umcg_last_opened_case_mod-1')).toBeNull();
    expect(window.localStorage.getItem('umcg_case_replay_mod-1_case-1')).toBeNull();
  });

  it('supports registerAccount via registerAndLogin', async () => {
    const user = userEvent.setup();
    vi.spyOn(authService, 'registerAndLogin').mockResolvedValue({
      two_factor_required: false,
      token: 'jwt-reg',
      user: demoUser,
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

    await user.click(screen.getByText('Register'));
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
  });
});
