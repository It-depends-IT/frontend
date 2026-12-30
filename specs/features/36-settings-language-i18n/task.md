# Taken: Taalwissel (Nederlands en English)

- [x] Bestaande code, `AGENTS.md` en `specs/features/32-settings-language-i18n/spec.md` gelezen.
- [x] `plan.md` en `task.md` aangemaakt in `specs/features/32-settings-language-i18n/`.
- [x] `src/i18n/translations.ts` aanmaken met strikt getypeerde `nl`- en `en`-woordenboeken, `{placeholder}`-interpolatie en foutmelding-vertalers (zonder comments).
- [x] `src/utils/preferencesStorage.ts` uitbreiden met `language: AppLanguage`, `isLanguage` en opschoning per veld (standaard `'nl'`, zonder comments).
- [x] `src/context/PreferencesContext.tsx` uitbreiden met `language`, `setLanguage`, `t`, `useTranslation` en synchronisatie naar `document.documentElement.lang` (zonder comments).
- [x] `eslint.config.js` bijwerken met `useTranslation` in `allowExportNames` (zonder comments).
- [x] `src/components/AppHeader.tsx` aanpassen met klikbare `menuitemradio`-knoppen `settings-language-nl` en `settings-language-en`, open dropdown bij klikken en vertaalde labels en `aria-label`-teksten (zonder comments).
- [x] Pure helpers en error mappers uitbreiden met optionele parameter `language: AppLanguage = 'nl'`: `authService.ts`, `coursesService.ts`, `accountSecurityService.ts`, `validation.ts`, `modules.ts`, `theory.ts`, `exams.ts` en `practiceRunner.ts` (zonder comments).
- [x] Auth-componenten en -schermen vertalen: `App.tsx`, `AuthSplitLayout.tsx`, `FormField.tsx`, `TurnstileField.tsx`, `ForgotPasswordModal.tsx`, `LoginScreen.tsx`, `RegisterScreen.tsx`, `TwoFactorScreen.tsx`, `ResetPasswordScreen.tsx` en `VerifyEmailScreen.tsx` (zonder comments).
- [x] Leerlingcomponenten en -schermen vertalen: `HomeScreen.tsx`, `LearnerModulePicker.tsx`, `ModulesScreen.tsx`, `TheoryModulesScreen.tsx`, `FinalExamModulesScreen.tsx`, `ModuleOverviewScreen.tsx`, `TheoryOverviewScreen.tsx`, `TheoryReaderScreen.tsx`, `FinalExamOverviewScreen.tsx`, `CasePracticeScreen.tsx`, `PracticeQuestionStep.tsx`, `PracticeModals.tsx` en `SettingsScreen.tsx` inclusief locale-afhankelijke datumweergave (zonder comments).
- [x] Unit tests toevoegen en uitbreiden voor `translations`, `preferencesStorage`, `PreferencesContext`, `AppHeader`, services en utils (zonder comments).
- [x] Componenttests toevoegen voor Engelse weergave van belangrijke schermen (menu, login, theorie/eindtoets, casus oefenen en instellingen) (zonder comments).
- [x] Controleren dat geen CMS-beheerschermen zijn geraakt en dat geen nieuwe of aangepaste codebestanden comments bevatten.
- [x] `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings laten slagen.
