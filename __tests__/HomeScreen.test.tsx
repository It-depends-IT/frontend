import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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
    render(
      <MemoryRouter>
        <HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />
      </MemoryRouter>,
    );

    const brandButton = screen.getByTestId('header-brand-button');
    expect(within(brandButton).getByText('Menu')).toBeInTheDocument();
    expect(within(brandButton).getByText('Kraamafdeling Oefenen')).toBeInTheDocument();
    expect(screen.getByTestId('welcome-text')).toHaveTextContent('Welkom terug Emma de Vries!');
    expect(screen.getByTestId('menu-cases-button')).toBeInTheDocument();
    expect(screen.getByTestId('menu-theory-button')).toBeInTheDocument();
    expect(screen.getByTestId('menu-exam-button')).toBeInTheDocument();

    await user.click(screen.getByTestId('help-button'));
    expect(screen.getByTestId('menu-info')).toHaveTextContent(
      'Hulp en uitleg worden in een volgende sprint toegevoegd.',
    );

    await user.click(screen.getByTestId('logout-button'));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1);
    });
  });

  it('navigates to /instellingen when clicking Instellingen', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/menu']}>
        <Routes>
          <Route
            path="/menu"
            element={<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />}
          />
          <Route
            path="/instellingen"
            element={<div data-testid="settings-screen">Instellingen scherm</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    await user.click(screen.getByTestId('settings-security-option'));
    expect(screen.getByTestId('settings-screen')).toBeInTheDocument();
  });

  it('navigates to /modules when clicking Oefenen met een casus', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/menu']}>
        <Routes>
          <Route
            path="/menu"
            element={<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />}
          />
          <Route path="/modules" element={<div data-testid="modules-screen">Modules scherm</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('menu-cases-button'));
    expect(screen.getByTestId('modules-screen')).toBeInTheDocument();
  });

  it('navigates to /theorie when clicking Theorie bekijken', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/menu']}>
        <Routes>
          <Route
            path="/menu"
            element={<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />}
          />
          <Route path="/theorie" element={<div data-testid="theory-modules-screen">Theorie scherm</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('menu-theory-button'));
    expect(screen.getByTestId('theory-modules-screen')).toBeInTheDocument();
  });

  it('navigates to /eindtoets when clicking Eindtoets', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/menu']}>
        <Routes>
          <Route
            path="/menu"
            element={<HomeScreen email="emma@umcg.nl" displayName="Emma de Vries" />}
          />
          <Route
            path="/eindtoets"
            element={<div data-testid="exam-modules-screen">Eindtoets scherm</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByTestId('menu-exam-button'));
    expect(screen.getByTestId('exam-modules-screen')).toBeInTheDocument();
  });
});
