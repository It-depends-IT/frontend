import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AppHeader, AppHeaderProps } from '../src/components/AppHeader';
import { useAuth } from '../src/context/AuthContext';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

// Render AppHeader inside a MemoryRouter so default /menu navigation can be verified
function renderHeader(props: AppHeaderProps, initialPath = '/cases') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AppHeader {...props} />
      <Routes>
        <Route path="/cases" element={<div data-testid="cases-route">Cases</div>} />
        <Route path="/menu" element={<div data-testid="menu-route">Menu</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AppHeader', () => {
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

  it('renders nurse variant with page title on top, fixed subtitle below, and nurse actions only', async () => {
    const onHelpClick = vi.fn();
    const onSettingsClick = vi.fn();
    const user = userEvent.setup();

    renderHeader({
      variant: 'nurse',
      title: 'Menu',
      onHelpClick,
      onSettingsClick,
    });

    const brandButton = screen.getByTestId('header-brand-button');
    expect(screen.getByAltText('UMCG')).toBeInTheDocument();
    expect(brandButton).toHaveTextContent('MenuKraamafdeling Oefenen');

    expect(screen.getByTestId('help-button')).toHaveTextContent('Help');
    expect(screen.getByTestId('settings-button')).toHaveTextContent('Instellingen');
    expect(screen.getByTestId('logout-button')).toHaveTextContent('Uitloggen');
    expect(screen.queryByTestId('cms-module-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-accounts-button')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('help-button'));
    await user.click(screen.getByTestId('settings-button'));

    expect(onHelpClick).toHaveBeenCalledTimes(1);
    expect(onSettingsClick).toHaveBeenCalledTimes(1);
  });

  it('navigates to /menu on nurse brand click by default, or calls custom onLogoClick when provided', async () => {
    const user = userEvent.setup();

    const { unmount } = renderHeader({ variant: 'nurse', title: 'Kraamzorg' }, '/cases');
    expect(screen.getByTestId('cases-route')).toBeInTheDocument();

    await user.click(screen.getByTestId('header-brand-button'));
    expect(screen.getByTestId('menu-route')).toBeInTheDocument();

    unmount();

    const onLogoClick = vi.fn();
    renderHeader({ variant: 'nurse', title: 'Kraamzorg', onLogoClick }, '/cases');

    await user.click(screen.getByTestId('header-brand-button'));
    expect(onLogoClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cases-route')).toBeInTheDocument();
  });

  it('renders CMS variant with Module before Accounts, active state styling, and no Help button', async () => {
    const onLogoClick = vi.fn();
    const onModuleClick = vi.fn();
    const onAccountsClick = vi.fn();
    const onSettingsClick = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <MemoryRouter>
        <AppHeader
          variant="cms"
          title="Beheer"
          activeSection="module"
          onLogoClick={onLogoClick}
          onModuleClick={onModuleClick}
          onAccountsClick={onAccountsClick}
          onSettingsClick={onSettingsClick}
        />
      </MemoryRouter>,
    );

    const cmsNav = screen.getByRole('navigation', { name: 'CMS navigatie' });
    const navButtons = Array.from(cmsNav.querySelectorAll('button')).map((btn) => btn.textContent);
    expect(navButtons).toEqual(['Module', 'Accounts']);

    const moduleButton = screen.getByTestId('cms-module-button');
    const accountsButton = screen.getByTestId('cms-accounts-button');

    expect(moduleButton).toHaveAttribute('aria-current', 'page');
    expect(moduleButton).toHaveClass('app-header-nav-button--active');
    expect(accountsButton).not.toHaveAttribute('aria-current');
    expect(accountsButton).not.toHaveClass('app-header-nav-button--active');

    expect(screen.queryByTestId('help-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('settings-button')).toBeInTheDocument();
    expect(screen.getByTestId('logout-button')).toBeInTheDocument();

    await user.click(screen.getByTestId('header-brand-button'));
    await user.click(moduleButton);
    await user.click(accountsButton);
    await user.click(screen.getByTestId('settings-button'));

    expect(onLogoClick).toHaveBeenCalledTimes(1);
    expect(onModuleClick).toHaveBeenCalledTimes(1);
    expect(onAccountsClick).toHaveBeenCalledTimes(1);
    expect(onSettingsClick).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <AppHeader
          variant="cms"
          title="Accounts"
          activeSection="accounts"
          onLogoClick={onLogoClick}
          onModuleClick={onModuleClick}
          onAccountsClick={onAccountsClick}
          onSettingsClick={onSettingsClick}
        />
      </MemoryRouter>,
    );

    expect(screen.getByTestId('cms-accounts-button')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('cms-accounts-button')).toHaveClass('app-header-nav-button--active');
    expect(screen.getByTestId('cms-module-button')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('cms-module-button')).not.toHaveClass('app-header-nav-button--active');
  });

  it('signs out immediately on Uitloggen click, disables button while pending, and resets afterward', async () => {
    let resolveSignOut: (() => void) | undefined;
    signOut.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveSignOut = resolve;
        }),
    );

    const user = userEvent.setup();
    renderHeader({ variant: 'nurse', title: 'Menu' });

    const logoutButton = screen.getByTestId('logout-button');
    expect(logoutButton).toBeEnabled();
    expect(logoutButton).toHaveTextContent('Uitloggen');

    await user.click(logoutButton);

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(logoutButton).toBeDisabled();
    expect(logoutButton).toHaveTextContent('Uitloggen...');

    resolveSignOut?.();

    await waitFor(() => {
      expect(logoutButton).toBeEnabled();
      expect(logoutButton).toHaveTextContent('Uitloggen');
    });
  });
});
