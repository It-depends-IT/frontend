import { Pressable, Text } from 'react-native';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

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
    <>
      <Text testID="loading">{isLoading ? 'loading' : 'ready'}</Text>
      <Text testID="user">{user ? user.email : 'none'}</Text>
      <Text testID="challenge">{pendingChallengeToken ?? 'none'}</Text>
      <Pressable onPress={() => void signIn('nina@umcg.nl', 'password123')}>
        <Text>SignIn</Text>
      </Pressable>
      <Pressable onPress={() => void verifyTwoFactor('123456')}>
        <Text>Verify2FA</Text>
      </Pressable>
      <Pressable
        onPress={() =>
          void registerAccount({
            email: 'nina@umcg.nl',
            password: 'password123',
            name_first: 'Nina',
            name_last: 'Nurse',
          })
        }
      >
        <Text>Register</Text>
      </Pressable>
      <Pressable onPress={() => void signOut()}>
        <Text>SignOut</Text>
      </Pressable>
    </>
  );
}

describe('AuthContext', () => {
  afterEach(async () => {
    await tokenStorage.clearStoredToken();
    jest.restoreAllMocks();
  });

  it('restores an existing session on mount', async () => {
    await tokenStorage.setStoredToken('saved-jwt');
    jest.spyOn(authService, 'getCurrentUser').mockResolvedValue(demoUser);

    await render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
  });

  it('clears an invalid stored token on mount', async () => {
    await tokenStorage.setStoredToken('expired-jwt');
    jest.spyOn(authService, 'getCurrentUser').mockRejectedValue(new Error('401'));

    await render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(await tokenStorage.getStoredToken()).toBeNull();
  });

  it('supports 2FA sign-in flow and sign-out', async () => {
    const user = userEvent.setup();
    jest.spyOn(authService, 'login').mockResolvedValue({
      two_factor_required: true,
      challenge_token: 'ch-xyz',
    });
    jest.spyOn(authService, 'loginTwoFactor').mockResolvedValue({
      two_factor_required: false,
      token: 'jwt-2fa',
      user: demoUser,
    });
    const logoutSpy = jest.spyOn(authService, 'logout').mockRejectedValue(new Error('network'));

    await render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));

    await user.press(screen.getByText('SignIn'));
    expect(screen.getByTestId('challenge')).toHaveTextContent('ch-xyz');

    await user.press(screen.getByText('Verify2FA'));
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
    expect(screen.getByTestId('challenge')).toHaveTextContent('none');

    await user.press(screen.getByText('SignOut'));
    expect(logoutSpy).toHaveBeenCalledWith('jwt-2fa');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
    expect(await tokenStorage.getStoredToken()).toBeNull();
  });

  it('supports registerAccount via registerAndLogin', async () => {
    const user = userEvent.setup();
    jest.spyOn(authService, 'registerAndLogin').mockResolvedValue({
      two_factor_required: false,
      token: 'jwt-reg',
      user: demoUser,
    });

    await render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('ready'));
    await user.press(screen.getByText('Register'));
    expect(screen.getByTestId('user')).toHaveTextContent('nina@umcg.nl');
  });
});
