import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  AppLanguage,
  translate,
  TranslationKey,
  TranslationParams,
} from '../i18n/translations';
import {
  ColorMode,
  DEFAULT_UI_PREFERENCES,
  LetterMode,
  readUiPreferences,
  saveUiPreferences,
  UiPreferences,
} from '../utils/preferencesStorage';

type PreferencesContextValue = {
  letterMode: LetterMode;
  setLetterMode: (letterMode: LetterMode) => void;
  colorMode: ColorMode;
  setColorMode: (colorMode: ColorMode) => void;
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const noopSetLetterMode = () => {};
const noopSetColorMode = () => {};
const noopSetLanguage = () => {};
const fallbackTranslate = (key: TranslationKey, params?: TranslationParams) =>
  translate(DEFAULT_UI_PREFERENCES.language, key, params);

const fallbackPreferencesValue: PreferencesContextValue = {
  letterMode: DEFAULT_UI_PREFERENCES.letterMode,
  setLetterMode: noopSetLetterMode,
  colorMode: DEFAULT_UI_PREFERENCES.colorMode,
  setColorMode: noopSetColorMode,
  language: DEFAULT_UI_PREFERENCES.language,
  setLanguage: noopSetLanguage,
  t: fallbackTranslate,
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UiPreferences>(() => readUiPreferences());
  const preferencesRef = useRef<UiPreferences>(preferences);

  useEffect(() => {
    preferencesRef.current = preferences;
    document.documentElement.dataset.letterMode = preferences.letterMode;
    document.documentElement.dataset.colorMode = preferences.colorMode;
    document.documentElement.style.colorScheme =
      preferences.colorMode === 'light' ? 'light' : 'dark';
    document.documentElement.lang = preferences.language;
  }, [preferences]);

  const setLetterMode = useCallback((letterMode: LetterMode) => {
    const nextPreferences: UiPreferences = {
      ...preferencesRef.current,
      letterMode,
    };
    preferencesRef.current = nextPreferences;
    setPreferences(nextPreferences);
    saveUiPreferences(nextPreferences);
  }, []);

  const setColorMode = useCallback((colorMode: ColorMode) => {
    const nextPreferences: UiPreferences = {
      ...preferencesRef.current,
      colorMode,
    };
    preferencesRef.current = nextPreferences;
    setPreferences(nextPreferences);
    saveUiPreferences(nextPreferences);
  }, []);

  const setLanguage = useCallback((language: AppLanguage) => {
    const nextPreferences: UiPreferences = {
      ...preferencesRef.current,
      language,
    };
    preferencesRef.current = nextPreferences;
    setPreferences(nextPreferences);
    saveUiPreferences(nextPreferences);
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(preferences.language, key, params),
    [preferences.language],
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      letterMode: preferences.letterMode,
      setLetterMode,
      colorMode: preferences.colorMode,
      setColorMode,
      language: preferences.language,
      setLanguage,
      t,
    }),
    [
      preferences.letterMode,
      setLetterMode,
      preferences.colorMode,
      setColorMode,
      preferences.language,
      setLanguage,
      t,
    ],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext) ?? fallbackPreferencesValue;
}

export function useTranslation() {
  const { language, setLanguage, t } = usePreferences();
  return { language, setLanguage, t };
}
