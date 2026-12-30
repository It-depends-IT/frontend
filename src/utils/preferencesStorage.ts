import { AppLanguage, DEFAULT_LANGUAGE } from '../i18n/translations';

export type LetterMode = 'standard' | 'readable';

export type ColorMode = 'light' | 'dark' | 'high-contrast';

export type UiPreferences = {
  letterMode: LetterMode;
  colorMode: ColorMode;
  language: AppLanguage;
};

export const UI_PREFERENCES_STORAGE_KEY = 'umcg_ui_preferences';

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  letterMode: 'standard',
  colorMode: 'light',
  language: DEFAULT_LANGUAGE,
};

export function isLetterMode(value: unknown): value is LetterMode {
  return value === 'standard' || value === 'readable';
}

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'light' || value === 'dark' || value === 'high-contrast';
}

export function isLanguage(value: unknown): value is AppLanguage {
  return value === 'nl' || value === 'en';
}

function sanitizeUiPreferences(record: {
  letterMode?: unknown;
  colorMode?: unknown;
  language?: unknown;
}): UiPreferences {
  return {
    letterMode: isLetterMode(record.letterMode)
      ? record.letterMode
      : DEFAULT_UI_PREFERENCES.letterMode,
    colorMode: isColorMode(record.colorMode)
      ? record.colorMode
      : DEFAULT_UI_PREFERENCES.colorMode,
    language: isLanguage(record.language)
      ? record.language
      : DEFAULT_UI_PREFERENCES.language,
  };
}

export function readUiPreferences(): UiPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_UI_PREFERENCES };
  }
  try {
    const raw = window.localStorage.getItem(UI_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_UI_PREFERENCES };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_UI_PREFERENCES };
    }
    return sanitizeUiPreferences(parsed as Record<string, unknown>);
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

export function saveUiPreferences(prefs: UiPreferences): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const sanitized = sanitizeUiPreferences(prefs);
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    return;
  }
}
