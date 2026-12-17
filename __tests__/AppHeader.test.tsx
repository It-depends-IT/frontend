import { render, screen, waitFor, within } from '@testing-library/react';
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
    vi.resetAllMocks();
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
    expect(brandButton).toHaveAccessibleName('Menu, Kraamafdeling Oefenen');
    expect(brandButton.querySelector('div')).toBeNull();
    expect(within(brandButton).getByAltText('UMCG')).toBeInTheDocument();
    expect(within(brandButton).getByText('Menu')).toBeInTheDocument();
    expect(within(brandButton).getByText('Kraamafdeling Oefenen')).toBeInTheDocument();

    const actionsNav = screen.getByRole('navigation', { name: 'Hoofdnavigatie' });
    expect(within(actionsNav).getByTestId('help-button')).toHaveTextContent('Help');
    expect(within(actionsNav).getByTestId('settings-button')).toHaveTextContent('Instellingen');
    expect(within(actionsNav).getByTestId('logout-button')).toHaveTextContent('Uitloggen');
    expect(screen.queryByTestId('cms-module-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('cms-accounts-button')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('help-button'));
    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    await user.click(screen.getByTestId('settings-security-option'));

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

  it('renders CMS variant with Modules before Accounts, active state styling, and no Help button', async () => {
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
          onLogoClick={onLogoClick}
          onModuleClick={onModuleClick}
          onAccountsClick={onAccountsClick}
          onSettingsClick={onSettingsClick}
        />
      </MemoryRouter>,
    );

    const cmsNav = screen.getByRole('navigation', { name: 'CMS navigatie' });
    const navButtons = Array.from(cmsNav.querySelectorAll('button')).map((btn) => btn.textContent);
    expect(navButtons).toEqual(['Modules', 'Accounts']);

    const actionsNav = screen.getByRole('navigation', { name: 'Gebruikersacties' });
    expect(within(actionsNav).getByTestId('settings-button')).toBeInTheDocument();
    expect(within(actionsNav).getByTestId('logout-button')).toBeInTheDocument();
    expect(screen.queryByTestId('help-button')).not.toBeInTheDocument();

    // Neither tab is marked active when activeSection is omitted
    expect(screen.getByTestId('cms-module-button')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('cms-module-button')).not.toHaveClass('app-header-nav-button--active');
    expect(screen.getByTestId('cms-accounts-button')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('cms-accounts-button')).not.toHaveClass('app-header-nav-button--active');

    rerender(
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

    const moduleButton = screen.getByTestId('cms-module-button');
    const accountsButton = screen.getByTestId('cms-accounts-button');

    expect(moduleButton).toHaveAttribute('aria-current', 'page');
    expect(moduleButton).toHaveClass('app-header-nav-button--active');
    expect(accountsButton).not.toHaveAttribute('aria-current');
    expect(accountsButton).not.toHaveClass('app-header-nav-button--active');

    await user.click(screen.getByTestId('header-brand-button'));
    await user.click(moduleButton);
    await user.click(accountsButton);
    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    await user.click(screen.getByTestId('settings-security-option'));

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

  it('does not navigate to /menu when CMS brand button is clicked without onLogoClick', async () => {
    const user = userEvent.setup();

    renderHeader({ variant: 'cms', title: 'Beheer' }, '/cases');
    expect(screen.getByTestId('cases-route')).toBeInTheDocument();

    await user.click(screen.getByTestId('header-brand-button'));
    expect(screen.getByTestId('cases-route')).toBeInTheDocument();
    expect(screen.queryByTestId('menu-route')).not.toBeInTheDocument();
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

  it('re-enables Uitloggen button if signOut rejects', async () => {
    signOut.mockRejectedValueOnce(new Error('Network error'));

    const user = userEvent.setup();
    renderHeader({ variant: 'nurse', title: 'Menu' });

    const logoutButton = screen.getByTestId('logout-button');
    await user.click(logoutButton);

    expect(signOut).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(logoutButton).toBeEnabled();
      expect(logoutButton).toHaveTextContent('Uitloggen');
    });
  });

  it('renders optional Organisaties button in fixed order with active state when onCompaniesClick is provided', async () => {
    const onCompaniesClick = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AppHeader
          variant="cms"
          title="Organisaties"
          activeSection="companies"
          onCompaniesClick={onCompaniesClick}
          companiesLabel="Organisatie"
        />
      </MemoryRouter>,
    );

    const cmsNav = screen.getByRole('navigation', { name: 'CMS navigatie' });
    const navButtons = Array.from(cmsNav.querySelectorAll('button')).map((btn) => btn.textContent);
    expect(navButtons).toEqual(['Modules', 'Accounts', 'Organisatie']);

    const companiesButton = screen.getByTestId('cms-companies-button');
    expect(companiesButton).toHaveAttribute('aria-current', 'page');
    expect(companiesButton).toHaveClass('app-header-nav-button--active');

    await user.click(companiesButton);
    expect(onCompaniesClick).toHaveBeenCalledTimes(1);
  });
});
