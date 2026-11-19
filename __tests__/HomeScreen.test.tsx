import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { useAuth } from '../src/context/AuthContext';
import { HomeScreen } from '../src/screens/HomeScreen';

jest.mock('../src/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

const mockedUseAuth = jest.mocked(useAuth);

describe('HomeScreen', () => {
  const signOut = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: null,
      token: 'token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: jest.fn(),
      verifyTwoFactor: jest.fn(),
      cancelTwoFactor: jest.fn(),
      registerAccount: jest.fn(),
      signOut,
    });
  });

  it('renders UMCG menu greeting, module buttons and logs out on click', async () => {
    signOut.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    await render(<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />);

    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Emma de Vries!');
    expect(screen.getByTestId('menu-cases-button')).toBeTruthy();
    expect(screen.getByTestId('menu-theory-button')).toBeTruthy();
    expect(screen.getByTestId('menu-exam-button')).toBeTruthy();

    await user.press(screen.getByTestId('logout-button'));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1);
    });
  });
});
