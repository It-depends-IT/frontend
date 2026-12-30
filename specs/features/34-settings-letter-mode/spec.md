# Lettermodus (Standaard en Extra goed leesbaar)

## Goal

Make the "Lettermodus" options (`Standaard` and `Extra goed leesbaar`) in the `AppHeader` settings dropdown actually work across the whole application, save the chosen preference in `localStorage`, and improve text readability immediately when `Extra goed leesbaar` is selected.

## Context

- `src/components/AppHeader.tsx` currently renders `Standaard` and `Extra goed leesbaar` as static non-clickable `<div>` elements inside `settings-dropdown`.
- There is no UI preferences context or storage layer yet in `src/context/` or `src/utils/`. Creating a clean `PreferencesContext` here sets up the shared foundation that Spec 31 (`Kleurmodus`) and Spec 32 (`Taal`) will extend without rewriting the provider.
- Preferences are client-side browser accessibility settings (the backend has no user-preferences endpoint). Persisting them in `localStorage` under a single key keeps the user's choice active across page reloads and routes.
- All styling lives in `src/styles/global.css` using CSS custom properties.

## Constraints

- Keep `AppHeader` dropdown layout calm and consistent with the existing `settings-dropdown` design.
- `Lettermodus` options are `Standaard` (`'standard'`, default) and `Extra goed leesbaar` (`'readable'`).
- Store preferences safely in `localStorage` (guarding `try/catch` for restricted storage environments and validating stored values).
- Apply the active letter mode on `document.documentElement` via `data-letter-mode="standard"` or `data-letter-mode="readable"` so every screen (including `/login`, `/menu`, `/modules`, `/theorie`, `/eindtoets`, `/instellingen`, and CMS) responds automatically.
- Keep `Extra goed leesbaar` layout-safe on desktop (>= 900px), mobile (< 900px), and 200%/400% zoom with zero horizontal page overflow.
- All clickable options must be semantic `<button type="button">` elements at least 40px tall with visible `:focus-visible` states.
- No new packages.
- Zero code comments (`//` or `/* */`) in new or modified code files.

## Requirements

### Preferences storage and context (`src/utils/preferencesStorage.ts` and `src/context/PreferencesContext.tsx`)

- Create `src/utils/preferencesStorage.ts` with:
  - `LetterMode = 'standard' | 'readable'`
  - `UiPreferences = { letterMode: LetterMode }` (designed cleanly so Spec 31 and Spec 32 can add `colorMode` and `language` to the same object)
  - `readUiPreferences()` and `saveUiPreferences(prefs)` backed by `localStorage` (key `umcg_ui_preferences`), falling back safely to `{ letterMode: 'standard' }` on missing or corrupted data.
- Create `src/context/PreferencesContext.tsx` exporting `PreferencesProvider` and `usePreferences()`:
  - Initializes state from `readUiPreferences()`.
  - Syncs `document.documentElement.dataset.letterMode = letterMode` via `useEffect` (and initializes cleanly on mount).
  - Exposes `letterMode` and `setLetterMode(mode: LetterMode)` which updates state and persists to `localStorage`.
- Wrap `App` in `PreferencesProvider` inside `src/App.tsx` (or `src/main.tsx`) so every route and modal has access to `usePreferences()`.

### AppHeader dropdown integration (`src/components/AppHeader.tsx`)

- Replace the static `<div>` elements in the `Lettermodus` section with two semantic buttons (`type="button"`, `role="menuitemradio"`, `aria-checked={letterMode === ...}`):
  - `data-testid="settings-letter-standard"`: `Standaard`
  - `data-testid="settings-letter-readable"`: `Extra goed leesbaar`
- Show the active border highlight (`settings-dropdown-option--selected`) and checkmark SVG only on the currently active option.
- Clicking an option updates `letterMode` immediately in place without closing the dropdown unexpectedly or jumping the header layout.
- If `AppHeader` is rendered in an isolated unit test without `PreferencesProvider`, provide a safe default fallback in `usePreferences()` so existing tests do not crash.

### Readable typography styles (`src/styles/global.css`)

- Under `:root[data-letter-mode='readable']`, apply clear, comfortable readability improvements across the app:
  - Increase readable text scale (body, paragraphs, form labels, card titles/descriptions, buttons, question options, rich-text theory and case body text) noticeably (roughly 115% to 120% scale).
  - Increase line height (`1.65` on body/reading text), subtle letter-spacing (`0.03em`), and word-spacing (`0.08em`).
  - Use clear, open sans-serif font stack and ensure buttons/cards use flexible `min-height` and `overflow-wrap: break-word` so larger text never clips or causes horizontal overflow (including at 640px and 320px width).

### ADHD/autism check

- Changing letter mode happens immediately with zero surprise animations, sounds, or page reloads.
- Clicking an option keeps the dropdown open so the user can see the checkmark move and compare calmly.
- Both options are at least 40px tall with clear checked state (`aria-checked` + visual checkmark, never color alone).

## Acceptance Criteria

- [ ] Clicking `Extra goed leesbaar` in the `Instellingen` dropdown switches the active highlight/checkmark and sets `document.documentElement.dataset.letterMode = 'readable'`.
- [ ] Clicking `Standaard` switches back to `'standard'` and restores default typography.
- [ ] The chosen letter mode persists in `localStorage` and restores automatically on reload.
- [ ] `Extra goed leesbaar` visibly enlarges and opens up typography across nurse screens (menu, modules, overview cards, theory reader, case/exam questions, settings) without clipping text or introducing horizontal overflow at desktop, mobile, and 320px zoom.
- [ ] Unit and component tests in `__tests__/` cover `preferencesStorage`, `PreferencesContext`, and `AppHeader` letter-mode switching + persistence.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Color mode (`Kleurmodus`, covered in Spec 31).
- Language switching (`Taal`, covered in Spec 32).
- Saving UI preferences on the backend.
