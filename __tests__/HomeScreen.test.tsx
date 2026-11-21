import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useAuth } from '../src/context/AuthContext';
import { HomeScreen } from '../src/screens/HomeScreen';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

describe('HomeScreen', () => {
  const signOut = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseAuth.mockReturnValue({
      user: null,
      token: 'token',
      isLoading: false,
      pendingChallengeToken: null,
      signIn: vi.fn(),
      verifyTwoFactor: vi.fn(),
      cancelTwoFactor: vi.fn(),
      registerAccount: vi.fn(),
      signOut,
    });
  });

  it('renders UMCG menu greeting, module buttons and logs out on click', async () => {
    signOut.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />);

    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Emma de Vries!');
    expect(screen.getByTestId('menu-cases-button')).toBeInTheDocument();
    expect(screen.getByTestId('menu-theory-button')).toBeInTheDocument();
    expect(screen.getByTestId('menu-exam-button')).toBeInTheDocument();

    await user.click(screen.getByTestId('logout-button'));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1);
    });
  });
});
