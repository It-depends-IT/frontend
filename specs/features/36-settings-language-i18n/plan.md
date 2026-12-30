# Plan: Taalwissel (Nederlands en English)

## Doel

De opties `Nederlands` en `English` onder `Taal` in de `Instellingen`-dropdown van `AppHeader` werkend maken. De gekozen taal wordt opgeslagen in `localStorage` binnen `umcg_ui_preferences`, direct gesynchroniseerd naar `document.documentElement.lang`, en gebruikt om alle leerling- en inlogschermen, validaties en foutmeldingen te vertalen tussen Nederlands en Engels.

## Aanpak

### 1. Vertaalmodule (`src/i18n/translations.ts`)

- Een kleine, strikt getypeerde module toevoegen zonder nieuwe npm packages.
- Types en constanten exporteren: `AppLanguage` (`'nl' | 'en'`), `DEFAULT_LANGUAGE` (`'nl'`), `LOCALE_BY_LANGUAGE` (`nl-NL` en `en-GB`), `TranslationParams`, `TranslationKey` en de woordenboeken `nl` en `en`.
- `en` typeren als `Record<TranslationKey, string>` zodat `pnpm run typecheck` direct faalt als er een sleutel ontbreekt of te veel is.
- Een helper `translate(language, key, params?)` toevoegen met simpele `{placeholder}`-vervanging voor aantallen, tijden, namen en begroetingen.
- Alle Nederlandse teksten blijven exact gelijk aan de huidige teksten.
- Alle Engelse teksten volgen dezelfde rustige, directe en schuldvrije toon (zoals `Not passed yet`, `Try again`, `Practice again` en `open sessions` in plaats van harde of beschuldigende woorden).
- Voor `TurnstileError`, `WebAuthnError` en `ApiError` met status `0` wordt bij `language === 'nl'` de oorspronkelijke melding teruggegeven; bij `language === 'en'` worden de bekende Nederlandse meldingen uit `apiClient.ts`, `turnstile.ts` en `webauthn.ts` omgezet naar Engels.

### 2. Voorkeurenlaag en ESLint (`src/utils/preferencesStorage.ts`, `src/context/PreferencesContext.tsx`, `eslint.config.js`)

- `UiPreferences` uitbreiden met `language: AppLanguage` (standaard `'nl'`).
- Type guard `isLanguage` toevoegen en `sanitizeUiPreferences` per veld laten valideren zodat een ongeldige `language` terugvalt op `'nl'` zonder geldige `letterMode` of `colorMode` te verliezen.
- `PreferencesContextValue` uitbreiden met `language`, `setLanguage(language)` en `t(key, params?)`.
- In de bestaande `useEffect` naast `dataset.letterMode`, `dataset.colorMode` en `style.colorScheme` ook `document.documentElement.lang = preferences.language` bijwerken.
- `setLanguage` werkt met `preferencesRef` zodat snelle wissels van lettermodus, kleurmodus en taal elkaar niet overschrijven.
- Een handige hook `useTranslation()` exporteren met `{ language, setLanguage, t }`.
- `useTranslation` toevoegen aan `allowExportNames` in `eslint.config.js` zodat `react-refresh/only-export-components` nul waarschuwingen geeft.

### 3. Header en taalkeuzes (`src/components/AppHeader.tsx`)

- De twee statische `<div>`-elementen in de sectie `Taal` vervangen door twee klikbare `<button type="button" role="menuitemradio">` knoppen met `settings-dropdown-option` (minimaal 44px hoog):
  - `data-testid="settings-language-nl"` met label `Nederlands`
  - `data-testid="settings-language-en"` met label `English`
- De actieve taal krijgt `aria-checked="true"`, `settings-dropdown-option--selected` en het vinkje.
- Klikken past de taal direct aan en laat de dropdown open staan.
- Een kleine interne component `CheckIcon` gebruiken om dubbele SVG-code in `AppHeader.tsx` te voorkomen.
- Alle labels en `aria-label`-teksten in `AppHeader` en de dropdown vertalen via `useTranslation()`.

### 4. Services en pure helpers

- Optionele parameter `language: AppLanguage = 'nl'` toevoegen zodat alle bestaande aanroepen en Nederlandse tests zonder aanpassing blijven werken:
  - `mapAuthError` in `src/services/authService.ts`
  - `mapCoursesError` in `src/services/coursesService.ts`
  - `mapSecurityError` in `src/services/accountSecurityService.ts` (de bestaande naam in de codebase is `mapSecurityError`, die behouden blijft)
  - `validateLoginFields`, `validateNewPasswordFields`, `validateRegisterFields` en `validateTotpCode` in `src/utils/validation.ts` (`validateLogin` voor legacy blijft ongewijzigd zodat de bestaande test groen blijft)
  - `toDisplayModuleItem` en `formatModuleCountLabel` in `src/utils/modules.ts`
  - `toDisplayTheoryItem` en `formatTheoryCountLabel` in `src/utils/theory.ts`
  - `toDisplayExamItem`, `formatExamCountLabel`, `getExamStatusLabel` en `getExamActionLabel` in `src/utils/exams.ts`
  - `getQuestionTypeLabel`, `getPracticeCopy`, `getFeedbackContent` en `getNextStepButtonLabel` in `src/utils/practiceRunner.ts`

### 5. Auth- en leerlingschermen en gedeelde componenten

- Auth: `AuthSplitLayout.tsx`, `FormField.tsx`, `TurnstileField.tsx`, `ForgotPasswordModal.tsx`, `LoginScreen.tsx`, `RegisterScreen.tsx`, `TwoFactorScreen.tsx`, `ResetPasswordScreen.tsx`, `VerifyEmailScreen.tsx` en het laadlabel in `App.tsx`.
- In `TurnstileField.tsx` de taal via een ref uitlezen zodat het Turnstile-widget niet opnieuw wordt opgebouwd bij een taalwissel.
- Leerling: `HomeScreen.tsx`, `LearnerModulePicker.tsx`, `ModulesScreen.tsx`, `TheoryModulesScreen.tsx`, `FinalExamModulesScreen.tsx`, `ModuleOverviewScreen.tsx`, `TheoryOverviewScreen.tsx`, `TheoryReaderScreen.tsx`, `FinalExamOverviewScreen.tsx`, `CasePracticeScreen.tsx`, `PracticeQuestionStep.tsx`, `PracticeModals.tsx` en `SettingsScreen.tsx`.
- Waar schermen fouten of helpteksten opslaan, zoveel mogelijk de ruwe foutbron of een boolean bewaren en tijdens het renderen vertalen. Zo werkt een taalwissel direct zonder extra API-aanvragen.
- In `SettingsScreen.tsx` datum- en tijdweergave (`Intl.DateTimeFormat`) koppelen aan `LOCALE_BY_LANGUAGE[language]` (`nl-NL` vs `en-GB`).
- Inhoud uit het CMS/backend (moduletitels, casusteksten, vragen, antwoorden, theorie-inhoud) wordt ongewijzigd weergegeven zoals de API die teruggeeft.
- CMS-beheerschermen (`Cms*Screen.tsx` en `DashboardScreen.tsx`) worden niet aangepast.
- Alle bestaande `data-testid`-attributen blijven behouden.

### 6. Tests

- Nieuwe unit tests in `__tests__/translations.test.ts` voor gelijke sleutels in `nl` en `en`, overeenkomende placeholders, interpolatie en fallback voor onbekende placeholders.
- Bestaande tests uitbreiden voor `language`:
  - `__tests__/preferencesStorage.test.ts`
  - `__tests__/PreferencesContext.test.tsx`
  - `__tests__/AppHeader.test.tsx`
  - `__tests__/authService.test.ts`, `__tests__/coursesService.test.ts`, `__tests__/accountSecurityService.test.ts`
  - `__tests__/validation.test.ts`, `__tests__/modules.test.ts`, `__tests__/theory.test.ts`, `__tests__/exams.test.ts`
- Engelse weergave testen op belangrijke schermen (menu, login, theorie/eindtoets, casus oefenen en instellingen met Engelse datumweergave) in een gericht testbestand `__tests__/LanguageI18n.test.tsx`.

### 7. Eindcontrole

- Controleren dat er geen comments (`//` of `/* */`) staan in nieuwe of aangepaste codebestanden.
- Controleren dat alle gewijzigde bestanden binnen `C:\UMCG\frontend` vallen en dat er geen CMS-beheerschermen zijn geraakt.
- Draaien in PowerShell: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`.
- Niet committen en niet pushen.

## Buiten scope

- Vertalen van CMS-inhoud uit de database.
- Vertalen van CMS-beheerschermen (`Cms*Screen.tsx`, `DashboardScreen.tsx`).
- Externe i18n-libraries toevoegen.
