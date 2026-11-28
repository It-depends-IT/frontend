# App header

## Goal

Extract the app header into a reusable component that supports both the nurse screens and the CMS screens, so every logged-in screen shares one consistent header with the right navigation and actions for its section.

## Constraints

- Reusable component at `src/components/AppHeader.tsx`, replacing the inline `<header className="menu-header">` in `src/screens/HomeScreen.tsx`.
- Driven by an explicit `variant` prop (`"nurse"` | `"cms"`) rather than URL checks inside the header.
- Reuses `src/assets/images/umcg-logo.png`, `useAuth().signOut` from `src/context/AuthContext.tsx`, and existing CSS variables and styles in `src/styles/global.css`.
- Keeps existing `data-testid` attributes (`help-button`, `settings-button`, `logout-button`) so current unit and Playwright tests keep passing.
- All interactive header targets (brand button, `Module`, `Accounts`, `Help`, `Instellingen`, `Uitloggen`) are at least 40px tall.
- Still layout: clicking or switching states does not jump or reflow the header; on narrow screens, header groups wrap cleanly onto rows with all buttons staying visible (no hamburger or dropdown menu).
- Short, literal Dutch labels only; no new animations, sounds, or confirmation popups.
- No new dependencies.

## Acceptance Criteria

- [ ] Left side always displays a clickable brand button containing the UMCG logo, a required page title on top (for example `"Menu"` on `HomeScreen`), and the fixed subtitle `"Kraamafdeling Oefenen"` underneath.
- [ ] Clicking the left brand button calls `onLogoClick` when provided; in the `"nurse"` variant it defaults to navigating to `/menu` when `onLogoClick` is omitted.
- [ ] In the `"nurse"` variant, the right side shows `Help` (calls `onHelpClick`), `Instellingen` (calls `onSettingsClick`), and `Uitloggen`, and no center navigation buttons are rendered.
- [ ] In the `"cms"` variant, the center shows `Module` on the left and `Accounts` on the right, controlled by props (`activeSection`: `"module"` | `"accounts"` | `undefined`, plus `onModuleClick` and `onAccountsClick`, prepared to later navigate to `/cms/modules` and `/cms/users`).
- [ ] The active CMS center button uses the warm peach highlight background (`--color-brand-hero`, `#ffe3c7`) with dark primary text (`--color-text-primary`, `#2b2118`) and `aria-current="page"`; the inactive button uses `--color-brand-primary` text on a transparent background.
- [ ] In the `"cms"` variant, the right side shows `Instellingen` (calls `onSettingsClick`) and `Uitloggen`, with no `Help` button.
- [ ] Clicking `Uitloggen` signs out immediately without a confirmation popup, disables the button, and changes its label to `"Uitloggen..."` while signing out.
- [ ] On narrow screens, the `"cms"` header wraps its groups cleanly onto rows so all buttons remain visible and at least 40px tall.
- [ ] `HomeScreen` renders `AppHeader` with `variant="nurse"` and `title="Menu"`, keeping existing `Help`, `Instellingen`, and `Uitloggen` behavior intact.
- [ ] Unit tests in `__tests__/AppHeader.test.tsx` cover both `"nurse"` and `"cms"` variants, clickable brand behavior, center button order (`Module`, then `Accounts`), active highlight/`aria-current="page"`, and immediate logout loading/click behavior.

## Out of Scope

- Building the Help, Instellingen, Module (`/cms/modules`), or Accounts (`/cms/users`) screens themselves (wire up callbacks only).
- Role-based routing or automatic nurse/CMS switching via `AuthUser` (no `role` field exists yet).
- High-contrast logo switching and reading-settings state.
- Changing the brand header on unauthenticated auth screens (`src/components/AuthSplitLayout.tsx`).
