# Kleurmodus (Lichte modus, Donkere modus en Hoog contrast)

## Goal

Make the "Kleurmodus" section in the `AppHeader` settings dropdown functional across the entire application, supporting `Lichte modus`, `Donkere modus`, and `Hoog contrast` with persistent storage and full WCAG contrast compliance.

## Context

- `src/components/AppHeader.tsx` currently renders a non-interactive sun/moon toggle indicator labeled `Lichte modus`.
- `specs/product.md` plans high-contrast support for nurses who need stronger visual contrast, and the header dropdown already introduces dark/light mode under `Kleurmodus`. Supporting all three modes (`Lichte modus`, `Donkere modus`, `Hoog contrast`) covers both everyday comfort and high-contrast accessibility.
- Spec 30 (`30-settings-letter-mode`) introduces `src/utils/preferencesStorage.ts` and `src/context/PreferencesContext.tsx`. This spec extends that exact preferences layer rather than creating a second provider.
- `src/styles/global.css` defines core color CSS custom properties under `:root` (`--color-surface-page`, `--color-surface-card`, `--color-brand-hero`, `--color-brand-primary`, `--color-text-primary`, `--color-text-secondary`, `--color-border-default`, `--color-error`, `--color-error-bg`, `--color-focus-ring`, etc.), plus some component-specific surface and status colors that must also adapt cleanly in dark and high-contrast modes.

## Constraints

- Supported color modes:
  - `'light'` (`Lichte modus`, default)
  - `'dark'` (`Donkere modus`)
  - `'high-contrast'` (`Hoog contrast`)
- Persist `colorMode` inside `umcg_ui_preferences` in `localStorage` via `preferencesStorage.ts` and apply `document.documentElement.dataset.colorMode = colorMode`.
- Keep all interactive dropdown items as semantic `<button type="button" role="menuitemradio" aria-checked={...}>` controls at least 40px tall.
- Every color mode must meet WCAG AA contrast (>= 4.5:1 for normal text, >= 3:1 for large text and UI borders); `Hoog contrast` must meet WCAG AAA contrast (>= 7:1 for body text and clear high-contrast borders and focus outlines).
- UMCG logo (`umcg-logo.png`) and illustrations (`mother-illustration.png`, `baby-illustration.png`) must remain clearly visible on dark and high-contrast backgrounds (for example via a clean light logo frame or adapted styling, never invisible black-on-black).
- No new animations, sounds, or layout shifts when switching modes.
- No new packages.
- Zero code comments (`//` or `/* */`) in new or modified code files.

## Requirements

### Preferences layer (`src/utils/preferencesStorage.ts` and `src/context/PreferencesContext.tsx`)

- Extend `UiPreferences` with `colorMode: ColorMode` (`'light' | 'dark' | 'high-contrast'`), defaulting to `'light'`.
- Validate stored values safely so invalid values fall back to `'light'`.
- Expose `colorMode` and `setColorMode(mode: ColorMode)` from `usePreferences()`.
- Sync `document.documentElement.dataset.colorMode = colorMode` (and `color-scheme: light` / `dark`) whenever `colorMode` changes.

### AppHeader dropdown integration (`src/components/AppHeader.tsx`)

- Replace the static non-clickable `Kleurmodus` row with three semantic `menuitemradio` buttons matching the exact visual style of `Lettermodus` and `Taal` (with icon + label + checkmark on the selected option):
  - `data-testid="settings-color-light"`: `Lichte modus`
  - `data-testid="settings-color-dark"`: `Donkere modus`
  - `data-testid="settings-color-high-contrast"`: `Hoog contrast`
- Clicking any option updates `colorMode` immediately in place without closing the dropdown unexpectedly or shifting the layout.

### Theme styles (`src/styles/global.css`)

- Define complete CSS custom property overrides for `:root[data-color-mode='dark']`:
  - Calm dark charcoal page/card surfaces (e.g. `#141210` page, `#1f1b18` cards/modals/dropdowns, `#2b241e` subtle hero/banner surfaces).
  - High-legibility light text (`#f7f3ef` primary, `#d4c9bf` secondary, `#b8aba0` placeholder).
  - Accessible warm orange accent tuned for dark surfaces (`#f08c4b` / `#d96b27` with high-contrast button text), crisp borders (`#4a3f37`), readable error/info/success/warning banners, badges, inputs, and focus rings (`#7cc4fa`).
  - Keep `umcg-logo-frame` readable (subtle light pill/surface behind the logo) and invert/adjust line-art illustrations (`mother-illustration`, `baby-illustration`) so lines stay crisp on dark backgrounds.
- Define complete CSS custom property overrides for `:root[data-color-mode='high-contrast']`:
  - Maximum contrast palette: pure black (`#000000`) page/card background with pure white (`#ffffff`) text, bold `2px` white borders (`#ffffff`) around cards, inputs, modals, and buttons, stark high-contrast primary actions (e.g. `#ffd400` background with `#000000` bold text, or inverted `#ffffff`/`#000000` controls), bold `3px` high-contrast focus outlines (`#ffd400`), and unmistakable status badges/alerts with borders (never color alone).
  - Keep the UMCG logo clearly visible inside a crisp white frame and make line-art illustrations clearly visible on black.
- Audit all hardcoded hex backgrounds/colors across nurse screens, auth screens, modals, and settings dropdown in `src/styles/global.css` so no white-on-white or dark-on-dark unreadable boxes remain in dark or high-contrast mode.

### ADHD/autism check

- Switching color mode is instant with no transition flash, animation, or layout movement.
- Dropdown stays open on click so the user can compare modes calmly.
- All 3 options have literal Dutch labels, icons, and a visible checkmark + border when selected.

## Acceptance Criteria

- [ ] `Kleurmodus` in the `Instellingen` dropdown offers 3 working options: `Lichte modus`, `Donkere modus`, and `Hoog contrast`.
- [ ] Clicking each option updates `document.documentElement.dataset.colorMode`, updates the selected highlight/checkmark, and persists across page reloads.
- [ ] `Donkere modus` styles header, dropdown, auth screens, menu, module cards, overview cards, theory reader, case/exam questions, modals, and `/instellingen` cleanly with readable contrast and visible logo/illustrations.
- [ ] `Hoog contrast` provides strong black/white/yellow high-contrast surfaces, thick borders, unmistakable focus rings, and readable logo/illustrations across all screens.
- [ ] Switching modes produces zero horizontal overflow at desktop, mobile, and 320px/640px zoom.
- [ ] Unit and component tests in `__tests__/` cover `preferencesStorage`, `PreferencesContext`, and `AppHeader` color-mode switching + persistence.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Letter mode (`Lettermodus`, covered in Spec 30).
- Language switching (`Taal`, covered in Spec 32).
- Custom hospital branding colors from `/api/cms/company-brandings`.
