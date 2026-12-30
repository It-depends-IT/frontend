# Taken: Kleurmodus (Lichte modus, Donkere modus en Hoog contrast)

- [x] `plan.md` en `task.md` aanmaken in `specs/features/31-settings-color-mode/`.
- [x] `src/utils/preferencesStorage.ts` uitbreiden met `ColorMode`, `isColorMode` en validatie voor `colorMode` (standaard `'light'`, zonder comments).
- [x] `src/context/PreferencesContext.tsx` uitbreiden met `colorMode`, `setColorMode` en synchronisatie naar `document.documentElement.dataset.colorMode` en `document.documentElement.style.colorScheme` (zonder comments).
- [x] `src/components/AppHeader.tsx` aanpassen: statische `Kleurmodus`-rij vervangen door drie klikbare `menuitemradio`-knoppen (`settings-color-light`, `settings-color-dark`, `settings-color-high-contrast`) met icoon, label en vinkje, dropdown open houden en `Taal` niet aanraken (zonder comments).
- [x] `src/styles/global.css` uitbreiden met `.settings-dropdown-option-main`, complete `:root[data-color-mode='dark']` stijlen en complete `:root[data-color-mode='high-contrast']` stijlen voor alle schermen, badges, alerts, modals, dropdowns, inputs, CMS-onderdelen, QR-kader, UMCG-logo frame en moeder/baby lijntekeningen (zonder comments).
- [x] Unit tests uitbreiden in `__tests__/preferencesStorage.test.ts` voor `colorMode` (zonder comments).
- [x] Unit tests uitbreiden in `__tests__/PreferencesContext.test.tsx` voor `colorMode` en `style.colorScheme` (zonder comments).
- [x] Componenttests uitbreiden in `__tests__/AppHeader.test.tsx` voor fallback, schakelen tussen de drie kleurmodi, open dropdown en persistentie (zonder comments).
- [x] Controleren dat nieuwe en aangepaste code geen nieuwe comments bevat en dat alle documenten natuurlijk Nederlands zijn.
- [x] `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder fouten en zonder waarschuwingen draaien.
