import {
  DEFAULT_UI_PREFERENCES,
  isColorMode,
  isLanguage,
  isLetterMode,
  readUiPreferences,
  saveUiPreferences,
  UI_PREFERENCES_STORAGE_KEY,
} from '../src/utils/preferencesStorage';

describe('preferencesStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('validates allowed letter modes', () => {
    expect(isLetterMode('standard')).toBe(true);
    expect(isLetterMode('readable')).toBe(true);
    expect(isLetterMode('large')).toBe(false);
    expect(isLetterMode(null)).toBe(false);
    expect(isLetterMode(undefined)).toBe(false);
    expect(isLetterMode(123)).toBe(false);
  });

  it('validates allowed color modes', () => {
    expect(isColorMode('light')).toBe(true);
    expect(isColorMode('dark')).toBe(true);
    expect(isColorMode('high-contrast')).toBe(true);
    expect(isColorMode('sepia')).toBe(false);
    expect(isColorMode(null)).toBe(false);
    expect(isColorMode(undefined)).toBe(false);
    expect(isColorMode(123)).toBe(false);
  });

  it('validates allowed languages', () => {
    expect(isLanguage('nl')).toBe(true);
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('de')).toBe(false);
    expect(isLanguage(null)).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
    expect(isLanguage(42)).toBe(false);
  });

  it('returns default preferences when storage is empty', () => {
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });
  });

  it('returns a fresh object copy on fallback', () => {
    const first = readUiPreferences();
    first.letterMode = 'readable';
    first.colorMode = 'dark';
    first.language = 'en';

    expect(DEFAULT_UI_PREFERENCES).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });
  });

  it('saves and reads valid preferences', () => {
    saveUiPreferences({ letterMode: 'readable', colorMode: 'dark', language: 'en' });

    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'readable', colorMode: 'dark', language: 'en' }),
    );
    expect(readUiPreferences()).toEqual({
      letterMode: 'readable',
      colorMode: 'dark',
      language: 'en',
    });

    saveUiPreferences({ letterMode: 'standard', colorMode: 'high-contrast', language: 'nl' });
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'high-contrast',
      language: 'nl',
    });

    saveUiPreferences({ letterMode: 'standard', colorMode: 'light', language: 'en' });
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'en',
    });
  });

  it('falls back to defaults when stored JSON is invalid, not an object, or an array', () => {
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, '{broken json');
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });

    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify('readable'));
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });

    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(['readable']));
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });

    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(null));
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });
  });

  it('falls back per field when stored values are missing or unknown', () => {
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify({}));
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });

    window.localStorage.setItem(
      UI_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ letterMode: 'huge', colorMode: 'dark', language: 'en' }),
    );
    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'dark',
      language: 'en',
    });

    window.localStorage.setItem(
      UI_PREFERENCES_STORAGE_KEY,
      JSON.stringify({ letterMode: 'readable', colorMode: 'sepia', language: 'fr' }),
    );
    expect(readUiPreferences()).toEqual({
      letterMode: 'readable',
      colorMode: 'light',
      language: 'nl',
    });
  });

  it('sanitizes invalid values passed to saveUiPreferences', () => {
    saveUiPreferences({
      letterMode: 'unknown' as 'standard',
      colorMode: 'sepia' as 'light',
      language: 'fr' as 'nl',
    });

    expect(window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY)).toBe(
      JSON.stringify({ letterMode: 'standard', colorMode: 'light', language: 'nl' }),
    );
  });

  it('handles localStorage read and write errors without throwing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Quota exceeded');
    });

    expect(readUiPreferences()).toEqual({
      letterMode: 'standard',
      colorMode: 'light',
      language: 'nl',
    });
    expect(() =>
      saveUiPreferences({ letterMode: 'readable', colorMode: 'high-contrast', language: 'en' }),
    ).not.toThrow();
  });
});
