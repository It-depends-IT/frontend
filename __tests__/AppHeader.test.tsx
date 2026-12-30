import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AppHeader, AppHeaderProps } from '../src/components/AppHeader';
import { useAuth } from '../src/context/AuthContext';
import { PreferencesProvider } from '../src/context/PreferencesContext';
import { UI_PREFERENCES_STORAGE_KEY } from '../src/utils/preferencesStorage';

vi.mock('../src/context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const mockedUseAuth = vi.mocked(useAuth);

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
    window.localStorage.clear();
    delete document.documentElement.dataset.letterMode;
    delete document.documentElement.dataset.colorMode;
    document.documentElement.style.colorScheme = '';
    document.documentElement.lang = '';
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

  it('falls back safely to standard letter mode when rendered without PreferencesProvider', async () => {
    const user = userEvent.setup();

    renderHeader({ variant: 'nurse', title: 'Menu' });

    await user.click(screen.getByTestId('settings-button'));

    const standardButton = screen.getByTestId('settings-letter-standard');
    const readableButton = screen.getByTestId('settings-letter-readable');

    expect(standardButton.tagName).toBe('BUTTON');
    expect(readableButton.tagName).toBe('BUTTON');
    expect(standardButton).toHaveAttribute('role', 'menuitemradio');
    expect(readableButton).toHaveAttribute('role', 'menuitemradio');
    expect(standardButton).toHaveAttribute('aria-checked', 'true');
    expect(readableButton).toHaveAttribute('aria-checked', 'false');
    expect(standardButton.querySelector('svg')).not.toBeNull();
    expect(readableButton.querySelector('svg')).toBeNull();

    await user.click(readableButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(standardButton).toHaveAttribute('aria-checked', 'true');
    expect(readableButton).toHaveAttribute('aria-checked', 'false');
  });

  it('switches letter mode in place, keeps dropdown open, updates dataset, and persists across reload', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.dataset.letterMode).toBe('standard');

    await user.click(screen.getByTestId('settings-button'));

    const standardButton = screen.getByTestId('settings-letter-standard');
    const readableButton = screen.getByTestId('settings-letter-readable');

    expect(standardButton).toHaveAttribute('aria-checked', 'true');
    expect(standardButton).toHaveClass('settings-dropdown-option--selected');
    expect(standardButton.querySelector('svg')).not.toBeNull();
    expect(readableButton).toHaveAttribute('aria-checked', 'false');
    expect(readableButton).not.toHaveClass('settings-dropdown-option--selected');
    expect(readableButton.querySelector('svg')).toBeNull();

    await user.click(readableButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.dataset.letterMode).toBe('readable');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'light', language: 'nl' }),
    );
    expect(readableButton).toHaveAttribute('aria-checked', 'true');
    expect(readableButton).toHaveClass('settings-dropdown-option--selected');
    expect(readableButton.querySelector('svg')).not.toBeNull();
    expect(standardButton).toHaveAttribute('aria-checked', 'false');
    expect(standardButton).not.toHaveClass('settings-dropdown-option--selected');
    expect(standardButton.querySelector('svg')).toBeNull();

    unmount();

    render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.dataset.letterMode).toBe('readable');

    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-letter-readable')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('settings-letter-standard')).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByTestId('settings-letter-standard'));

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.dataset.letterMode).toBe('standard');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'standard', colorMode: 'light', language: 'nl' }),
    );
    expect(screen.getByTestId('settings-letter-standard')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('settings-letter-readable')).toHaveAttribute('aria-checked', 'false');
  });

  it('falls back safely to light color mode when rendered without PreferencesProvider', async () => {
    const user = userEvent.setup();

    renderHeader({ variant: 'nurse', title: 'Menu' });

    await user.click(screen.getByTestId('settings-button'));

    const lightButton = screen.getByTestId('settings-color-light');
    const darkButton = screen.getByTestId('settings-color-dark');
    const highContrastButton = screen.getByTestId('settings-color-high-contrast');

    expect(lightButton.tagName).toBe('BUTTON');
    expect(darkButton.tagName).toBe('BUTTON');
    expect(highContrastButton.tagName).toBe('BUTTON');
    expect(lightButton).toHaveAttribute('role', 'menuitemradio');
    expect(darkButton).toHaveAttribute('role', 'menuitemradio');
    expect(highContrastButton).toHaveAttribute('role', 'menuitemradio');
    expect(lightButton).toHaveAttribute('aria-checked', 'true');
    expect(darkButton).toHaveAttribute('aria-checked', 'false');
    expect(highContrastButton).toHaveAttribute('aria-checked', 'false');
    expect(lightButton.querySelector('.settings-dropdown-check')).not.toBeNull();
    expect(darkButton.querySelector('.settings-dropdown-check')).toBeNull();
    expect(highContrastButton.querySelector('.settings-dropdown-check')).toBeNull();

    await user.click(darkButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(lightButton).toHaveAttribute('aria-checked', 'true');
    expect(darkButton).toHaveAttribute('aria-checked', 'false');
    expect(highContrastButton).toHaveAttribute('aria-checked', 'false');
  });

  it('switches color mode in place, keeps dropdown open, updates dataset and colorScheme, and persists across reload', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.dataset.colorMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');

    await user.click(screen.getByTestId('settings-button'));
    await user.click(screen.getByTestId('settings-letter-readable'));

    const lightButton = screen.getByTestId('settings-color-light');
    const darkButton = screen.getByTestId('settings-color-dark');
    const highContrastButton = screen.getByTestId('settings-color-high-contrast');

    expect(lightButton).toHaveTextContent('Lichte modus');
    expect(darkButton).toHaveTextContent('Donkere modus');
    expect(highContrastButton).toHaveTextContent('Hoog contrast');
    expect(lightButton).toHaveAttribute('aria-checked', 'true');
    expect(lightButton).toHaveClass('settings-dropdown-option--selected');
    expect(lightButton.querySelectorAll('svg')).toHaveLength(2);
    expect(darkButton.querySelectorAll('svg')).toHaveLength(1);
    expect(highContrastButton.querySelectorAll('svg')).toHaveLength(1);

    await user.click(darkButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.dataset.colorMode).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'dark', language: 'nl' }),
    );
    expect(darkButton).toHaveAttribute('aria-checked', 'true');
    expect(darkButton).toHaveClass('settings-dropdown-option--selected');
    expect(darkButton.querySelector('.settings-dropdown-check')).not.toBeNull();
    expect(lightButton).toHaveAttribute('aria-checked', 'false');
    expect(lightButton.querySelector('.settings-dropdown-check')).toBeNull();

    await user.click(highContrastButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.dataset.colorMode).toBe('high-contrast');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'high-contrast', language: 'nl' }),
    );
    expect(highContrastButton).toHaveAttribute('aria-checked', 'true');
    expect(highContrastButton).toHaveClass('settings-dropdown-option--selected');
    expect(highContrastButton.querySelector('.settings-dropdown-check')).not.toBeNull();
    expect(darkButton).toHaveAttribute('aria-checked', 'false');
    expect(darkButton.querySelector('.settings-dropdown-check')).toBeNull();

    unmount();

    render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.dataset.colorMode).toBe('high-contrast');
    expect(document.documentElement.dataset.letterMode).toBe('readable');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-color-high-contrast')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('settings-color-dark')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('settings-color-light')).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByTestId('settings-color-light'));

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.dataset.colorMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'light', language: 'nl' }),
    );
    expect(screen.getByTestId('settings-color-light')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('settings-color-high-contrast')).toHaveAttribute('aria-checked', 'false');
  });

  it('falls back safely to Dutch when language buttons are clicked without PreferencesProvider', async () => {
    const user = userEvent.setup();

    renderHeader({ variant: 'nurse', title: 'Menu' });

    await user.click(screen.getByTestId('settings-button'));

    const nlButton = screen.getByTestId('settings-language-nl');
    const enButton = screen.getByTestId('settings-language-en');

    expect(nlButton.tagName).toBe('BUTTON');
    expect(enButton.tagName).toBe('BUTTON');
    expect(nlButton).toHaveAttribute('role', 'menuitemradio');
    expect(enButton).toHaveAttribute('role', 'menuitemradio');
    expect(nlButton).toHaveAttribute('aria-checked', 'true');
    expect(enButton).toHaveAttribute('aria-checked', 'false');
    expect(nlButton.querySelector('.settings-dropdown-check')).not.toBeNull();
    expect(enButton.querySelector('.settings-dropdown-check')).toBeNull();

    await user.click(enButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(nlButton).toHaveAttribute('aria-checked', 'true');
    expect(enButton).toHaveAttribute('aria-checked', 'false');
  });

  it('switches language in place, translates header and dropdown, updates html lang, keeps dropdown open, and persists across reload', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.lang).toBe('nl');

    await user.click(screen.getByTestId('settings-button'));
    await user.click(screen.getByTestId('settings-letter-readable'));
    await user.click(screen.getByTestId('settings-color-dark'));

    const nlButton = screen.getByTestId('settings-language-nl');
    const enButton = screen.getByTestId('settings-language-en');

    expect(nlButton).toHaveTextContent('Nederlands');
    expect(enButton).toHaveTextContent('English');
    expect(nlButton).toHaveAttribute('aria-checked', 'true');
    expect(enButton).toHaveAttribute('aria-checked', 'false');

    await user.click(enButton);

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'dark', language: 'en' }),
    );
    expect(enButton).toHaveAttribute('aria-checked', 'true');
    expect(enButton).toHaveClass('settings-dropdown-option--selected');
    expect(enButton.querySelector('.settings-dropdown-check')).not.toBeNull();
    expect(nlButton).toHaveAttribute('aria-checked', 'false');
    expect(nlButton.querySelector('.settings-dropdown-check')).toBeNull();

    expect(screen.getByTestId('header-brand-button')).toHaveAccessibleName(
      'Menu, Maternity Ward Practice',
    );
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByTestId('settings-button')).toHaveTextContent('Settings');
    expect(screen.getByTestId('logout-button')).toHaveTextContent('Log out');
    expect(screen.getByRole('menu', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Text mode')).toBeInTheDocument();
    expect(screen.getByTestId('settings-letter-standard')).toHaveTextContent('Standard');
    expect(screen.getByTestId('settings-letter-readable')).toHaveTextContent('Extra readable');
    expect(screen.getByText('Color mode')).toBeInTheDocument();
    expect(screen.getByTestId('settings-color-light')).toHaveTextContent('Light mode');
    expect(screen.getByTestId('settings-color-dark')).toHaveTextContent('Dark mode');
    expect(screen.getByTestId('settings-color-high-contrast')).toHaveTextContent('High contrast');
    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(screen.getByTestId('settings-security-option')).toHaveTextContent('Account & security');

    unmount();

    render(
      <MemoryRouter>
        <PreferencesProvider>
          <AppHeader variant="nurse" title="Menu" />
        </PreferencesProvider>
      </MemoryRouter>,
    );

    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByTestId('settings-button')).toHaveTextContent('Settings');

    await user.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-language-en')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('settings-language-nl')).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByTestId('settings-language-nl'));

    expect(screen.getByTestId('settings-dropdown')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('nl');
    expect(screen.getByTestId('settings-button')).toHaveTextContent('Instellingen');
    expect(screen.getByTestId('logout-button')).toHaveTextContent('Uitloggen');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'dark', language: 'nl' }),
    );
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
