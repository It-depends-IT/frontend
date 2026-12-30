# Taken: Lettermodus (Standaard en Extra goed leesbaar)

- [x] `plan.md` en `task.md` aanmaken in `specs/features/30-settings-letter-mode/`.
- [x] `src/utils/preferencesStorage.ts` maken met `LetterMode`, `UiPreferences`, `readUiPreferences` en `saveUiPreferences` op key `umcg_ui_preferences` (zonder comments).
- [x] `src/context/PreferencesContext.tsx` maken met `PreferencesProvider` en `usePreferences` inclusief veilige fallback (zonder comments).
- [x] `eslint.config.js` bijwerken met `'usePreferences'` in `allowExportNames` (zonder comments).
- [x] `src/App.tsx` aanpassen zodat `PreferencesProvider` de app omhult (zonder comments).
- [x] `src/components/AppHeader.tsx` aanpassen: statische Lettermodus-divs vervangen door toegankelijke `menuitemradio`-knoppen met testids `settings-letter-standard` en `settings-letter-readable`, dropdown open houden bij klikken, `Kleurmodus` en `Taal` ongemoeid laten.
- [x] `src/styles/global.css` aanpassen: stijlen voor `button.settings-dropdown-option` en `:root[data-letter-mode='readable']` met grotere tekst, ruimere regelafstand, letter- en woordspatiëring, en veilige wrapping zonder clipping of horizontale scroll op desktop, mobiel en 320px/640px zoom.
- [x] Unit tests toevoegen in `__tests__/preferencesStorage.test.ts`.
- [x] Unit tests toevoegen in `__tests__/PreferencesContext.test.tsx`.
- [x] Componenttests uitbreiden in `__tests__/AppHeader.test.tsx` voor fallback en wisselen van lettermodus met persistentie.
- [x] Controleren dat nieuwe en aangepaste code geen nieuwe comments bevat en alle teksten natuurlijk Nederlands zijn.
- [x] `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder fouten en waarschuwingen draaien.
