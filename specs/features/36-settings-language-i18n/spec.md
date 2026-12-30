# Taalwissel (Nederlands en English)

## Goal

Make the "Taal" options (`Nederlands` and `English`) in the `AppHeader` settings dropdown functional, save the chosen language in `localStorage`, sync `<html lang="...">`, and translate the learner and authentication interface cleanly between Dutch and English.

## Context

- `src/components/AppHeader.tsx` currently renders `Nederlands` and `English` as static non-clickable `<div>` elements inside `settings-dropdown`.
- Specs 30 and 31 establish `src/utils/preferencesStorage.ts` and `src/context/PreferencesContext.tsx`. This spec extends that same preferences context with `language: 'nl' | 'en'` (default `'nl'`).
- Backend domain content (module titles/descriptions, case stories, questions, options, theory articles) is single-language content authored in the CMS. Switching language translates all application UI copy (headers, menus, buttons, labels, hints, status badges, empty states, modals, validation messages, and mapped API errors), while rendering backend-authored content as returned by the API.
- Minimal dependencies rule from `AGENTS.md`: build a small, strictly typed translation module in `src/i18n/` instead of adding heavy third-party i18n libraries.

## Constraints

- Supported languages: `'nl'` (`Nederlands`, default) and `'en'` (`English`).
- Persist `language` inside `umcg_ui_preferences` in `localStorage` and update `document.documentElement.lang = language`.
- Keep all existing Dutch default text and `data-testid` attributes unchanged when `language === 'nl'` so existing tests and Dutch UX remain 100% consistent.
- English translations must follow the same calm, literal, guilt-free style as the Dutch copy (no "failed", "too late", or "you forgot"; use calm labels like `"Not passed yet"` and `"Try again"`).
- Do not modify CMS-only admin screens (`Cms*Screen.tsx`, `DashboardScreen.tsx`) beyond shared `AppHeader` controls.
- Keep `src/i18n/` type-safe so missing translation keys are caught by `pnpm run typecheck`.
- No new packages.
- Zero code comments (`//` or `/* */`) in new or modified code files.

## Requirements

### Preferences layer and typed i18n module (`src/i18n/` and `src/context/PreferencesContext.tsx`)

- Extend `UiPreferences` in `src/utils/preferencesStorage.ts` with `language: AppLanguage` (`'nl' | 'en'`, defaulting to `'nl'`).
- Expose `language`, `setLanguage(lang: AppLanguage)`, and a typed `t(key, params?)` helper via `usePreferences()` (and a convenience `useTranslation()` hook).
- Sync `document.documentElement.lang = language` whenever `language` changes.
- Create `src/i18n/translations.ts` with two complete, type-checked dictionaries (`nl` and `en`, where `en` satisfies `Record<TranslationKey, string>`) plus simple `{placeholder}` interpolation (for counts like `{visible} van {total}`, study time `{minutes} min`, and greeting `Welkom terug {name}!` / `Welcome back {name}!`).

### AppHeader dropdown integration (`src/components/AppHeader.tsx`)

- Replace the static `<div>` elements in the `Taal` section with two semantic `menuitemradio` buttons (`>= 40px` tall):
  - `data-testid="settings-language-nl"`: `Nederlands`
  - `data-testid="settings-language-en"`: `English`
- Move the selected highlight and checkmark SVG to whichever language is active.
- Translate all `AppHeader` labels (`Help`, `Instellingen` / `Settings`, `Uitloggen` / `Log out`, `Lettermodus` / `Text mode`, `Standaard` / `Standard`, `Extra goed leesbaar` / `Extra readable`, `Kleurmodus` / `Color mode`, `Lichte modus` / `Light mode`, `Donkere modus` / `Dark mode`, `Hoog contrast` / `High contrast`, `Taal` / `Language`, `Account & beveiliging` / `Account & security`, plus `aria-label`s).

### Screens and error/validation messages translated (`nl` and `en`)

- Auth screens and helpers:
  - `LoginScreen.tsx`, `RegisterScreen.tsx`, `TwoFactorScreen.tsx`, `ForgotPasswordModal.tsx`, `ResetPasswordScreen.tsx`, `VerifyEmailScreen.tsx` (if present), `AuthSplitLayout.tsx`
  - `mapAuthError` in `src/services/authService.ts` (accept optional `language: AppLanguage = 'nl'`) and `src/utils/validation.ts` auth validators (accept optional `language: AppLanguage = 'nl'`).
- Learner screens and helpers:
  - `HomeScreen.tsx`
  - `LearnerModulePicker.tsx`, `ModulesScreen.tsx`, `TheoryModulesScreen.tsx`, `FinalExamModulesScreen.tsx`, `src/utils/modules.ts`
  - `ModuleOverviewScreen.tsx`
  - `TheoryOverviewScreen.tsx`, `TheoryReaderScreen.tsx`, `src/utils/theory.ts`
  - `FinalExamOverviewScreen.tsx`, `src/utils/exams.ts`
  - `CasePracticeScreen.tsx`, `PracticeQuestionStep.tsx`, `PracticeModals.tsx`, `src/utils/practiceRunner.ts`
  - `SettingsScreen.tsx` (2FA, passkeys, active sessions)
  - `mapCoursesError` in `src/services/coursesService.ts` and `mapAccountSecurityError` in `src/services/accountSecurityService.ts` (accept optional `language: AppLanguage = 'nl'`).
- Date/time formatting (for example active session timestamps in `SettingsScreen`) respects the active locale (`nl-NL` vs `en-GB`).
- Keep optional `language = 'nl'` default parameter on pure helper and error-mapper functions so existing callers and unit tests keep working cleanly without breaking signatures.

### ADHD/autism check

- Switching language updates the visible UI immediately with no reload or surprise navigation.
- English copy uses the same short, literal, guilt-free wording as Dutch.
- Both language options are at least 40px tall with clear checked state (`aria-checked` + checkmark).

## Acceptance Criteria

- [ ] Clicking `English` in the `Instellingen` dropdown immediately switches header, dropdown, menu, module cards, case overview/practice, theory overview/reader, final exam overview/runner, settings, and auth screens to English and sets `<html lang="en">`.
- [ ] Clicking `Nederlands` switches back to Dutch and sets `<html lang="nl">`.
- [ ] The chosen language persists in `localStorage` and restores on page reload.
- [ ] Validation messages and mapped API error messages match the active language (`nl` or `en`).
- [ ] All Dutch defaults and existing `data-testid` attributes remain intact so existing tests pass without regressions.
- [ ] TypeScript verifies that `nl` and `en` dictionaries contain the exact same translation keys.
- [ ] Unit and component tests in `__tests__/` cover `translations`, `preferencesStorage`, `AppHeader` language switching, and English rendering on key screens (menu, login, theory/exam, settings).
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Translating CMS-authored database content (case stories, question texts, theory articles) or adding multi-language columns to the backend.
- Translating CMS admin screens (`CmsModulesScreen`, `CmsCaseEditorScreen`, `CmsCaseStepEditorScreen`, `DashboardScreen`, etc.).
- Third-party i18n libraries (`i18next`, `react-intl`).
