import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  PreferencesProvider,
  usePreferences,
  useTranslation,
} from '../src/context/PreferencesContext';
import { UI_PREFERENCES_STORAGE_KEY } from '../src/utils/preferencesStorage';

function PreferencesConsumer() {
  const { letterMode, setLetterMode, colorMode, setColorMode, language, setLanguage, t } =
    usePreferences();
  const translation = useTranslation();

  return (
    <div>
      <span data-testid="active-letter-mode">{letterMode}</span>
      <span data-testid="active-color-mode">{colorMode}</span>
      <span data-testid="active-language">{language}</span>
      <span data-testid="translated-greeting">{t('menu.greeting', { name: 'Emma' })}</span>
      <span data-testid="hook-language">{translation.language}</span>
      <span data-testid="hook-label">{translation.t('header.settings')}</span>
      <button type="button" onClick={() => setLetterMode('standard')}>
        Zet standaard
      </button>
      <button type="button" onClick={() => setLetterMode('readable')}>
        Zet leesbaar
      </button>
      <button type="button" onClick={() => setColorMode('light')}>
        Zet licht
      </button>
      <button type="button" onClick={() => setColorMode('dark')}>
        Zet donker
      </button>
      <button type="button" onClick={() => setColorMode('high-contrast')}>
        Zet hoog contrast
      </button>
      <button type="button" onClick={() => setLanguage('nl')}>
        Zet nederlands
      </button>
      <button type="button" onClick={() => setLanguage('en')}>
        Zet engels
      </button>
    </div>
  );
}

describe('PreferencesContext', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.letterMode;
    delete document.documentElement.dataset.colorMode;
    document.documentElement.style.colorScheme = '';
    document.documentElement.lang = '';
    vi.restoreAllMocks();
  });

  it('provides a safe standard fallback outside PreferencesProvider', async () => {
    const user = userEvent.setup();

    render(<PreferencesConsumer />);

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('standard');
    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('light');
    expect(screen.getByTestId('active-language')).toHaveTextContent('nl');
    expect(screen.getByTestId('hook-language')).toHaveTextContent('nl');
    expect(screen.getByTestId('translated-greeting')).toHaveTextContent('Welkom terug Emma!');
    expect(screen.getByTestId('hook-label')).toHaveTextContent('Instellingen');

    await user.click(screen.getByRole('button', { name: 'Zet leesbaar' }));
    await user.click(screen.getByRole('button', { name: 'Zet donker' }));
    await user.click(screen.getByRole('button', { name: 'Zet engels' }));

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('standard');
    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('light');
    expect(screen.getByTestId('active-language')).toHaveTextContent('nl');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBeNull();
  });

  it('initializes from localStorage and syncs dataset attributes, colorScheme, and html lang without rewriting storage on mount', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    window.localStorage.setItem(
      UI_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ letterMode: 'readable', colorMode: 'high-contrast', language: 'en' }),
    );
    setItemSpy.mockClear();

    render(
      <PreferencesProvider>
        <PreferencesConsumer />
      </PreferencesProvider>,
    );

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('readable');
    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('high-contrast');
    expect(screen.getByTestId('active-language')).toHaveTextContent('en');
    expect(screen.getByTestId('translated-greeting')).toHaveTextContent('Welcome back Emma!');
    expect(screen.getByTestId('hook-label')).toHaveTextContent('Settings');
    expect(document.documentElement.dataset.letterMode).toBe('readable');
    expect(document.documentElement.dataset.colorMode).toBe('high-contrast');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.lang).toBe('en');
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it('updates state, dataset.letterMode, and localStorage when switching letter mode', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <PreferencesConsumer />
      </PreferencesProvider>,
    );

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('standard');
    expect(document.documentElement.dataset.letterMode).toBe('standard');
    expect(document.documentElement.dataset.colorMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.lang).toBe('nl');

    await user.click(screen.getByRole('button', { name: 'Zet leesbaar' }));

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('readable');
    expect(document.documentElement.dataset.letterMode).toBe('readable');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'light', language: 'nl' }),
    );

    await user.click(screen.getByRole('button', { name: 'Zet standaard' }));

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('standard');
    expect(document.documentElement.dataset.letterMode).toBe('standard');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'standard', colorMode: 'light', language: 'nl' }),
    );
  });

  it('updates state, dataset.colorMode, colorScheme, and localStorage while preserving letterMode and language', async () => {
    const user = userEvent.setup();

    render(
      <PreferencesProvider>
        <PreferencesConsumer />
      </PreferencesProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Zet leesbaar' }));
    await user.click(screen.getByRole('button', { name: 'Zet engels' }));
    await user.click(screen.getByRole('button', { name: 'Zet donker' }));

    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('dark');
    expect(document.documentElement.dataset.colorMode).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'dark', language: 'en' }),
    );

    await user.click(screen.getByRole('button', { name: 'Zet hoog contrast' }));

    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('high-contrast');
    expect(document.documentElement.dataset.colorMode).toBe('high-contrast');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'high-contrast', language: 'en' }),
    );

    await user.click(screen.getByRole('button', { name: 'Zet licht' }));

    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('light');
    expect(document.documentElement.dataset.colorMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'light', language: 'en' }),
    );

    await user.click(screen.getByRole('button', { name: 'Zet nederlands' }));

    expect(screen.getByTestId('active-language')).toHaveTextContent('nl');
    expect(screen.getByTestId('translated-greeting')).toHaveTextContent('Welkom terug Emma!');
    expect(document.documentElement.lang).toBe('nl');
    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'light', language: 'nl' }),
    );
  });

  it('falls back to defaults when localStorage contains invalid data', () => {
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, 'not-json');

    render(
      <PreferencesProvider>
        <PreferencesConsumer />
      </PreferencesProvider>,
    );

    expect(screen.getByTestId('active-letter-mode')).toHaveTextContent('standard');
    expect(screen.getByTestId('active-color-mode')).toHaveTextContent('light');
    expect(screen.getByTestId('active-language')).toHaveTextContent('nl');
    expect(document.documentElement.dataset.letterMode).toBe('standard');
    expect(document.documentElement.dataset.colorMode).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(document.documentElement.lang).toBe('nl');
  });
});
