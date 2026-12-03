# App header — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Do not add any new npm dependencies.
- Do not detect nurse vs. CMS via URL checks inside `AppHeader` (always use the explicit `variant` prop).
- Keep existing `data-testid` attributes (`help-button`, `settings-button`, `logout-button`).
- Do not create Help, Instellingen, Module (`/cms/modules`), or Accounts (`/cms/users`) screens or routes.
- Do not edit `src/components/AuthSplitLayout.tsx` or add animations, sounds, or confirmation popups.

## Styles (`src/styles/global.css`)

- [x] Replace `.menu-header*` header rules in `src/styles/global.css` with `.app-header*` rules using existing CSS variables.
- [x] Add `.app-header-brand` button reset, focus-visible outline (`--color-focus-ring`), and `min-height: 44px` styling.
- [x] Style `.app-header-title` (top bold primary text) and `.app-header-subtitle` (bottom secondary text).
- [x] Add `.app-header--cms` 3-column desktop grid layout (`>= 769px`) and clean flex-wrap row fallback on narrow screens (`< 769px` and `<= 600px`) with no dropdown/hamburger menu.
- [x] Add `.app-header-center`, `.app-header-nav-button` (`min-height: 44px`), and `.app-header-nav-button--active` (`--color-brand-hero` background, `--color-text-primary` text).
- [x] Add `.app-header-link--logout` with fixed `min-width` so `"Uitloggen"` → `"Uitloggen..."` does not shift neighboring buttons.

## Component (`src/components/AppHeader.tsx`)

- [x] Create `src/components/AppHeader.tsx` with discriminated-union `AppHeaderProps` (`variant: 'nurse' | 'cms'`).
- [x] Render the clickable left brand button (`data-testid="header-brand-button"`) with UMCG logo, required `title` on top, and fixed `"Kraamafdeling Oefenen"` subtitle underneath.
- [x] Wire brand click to call `onLogoClick` when provided, and default to `navigate('/menu')` in the `"nurse"` variant when omitted.
- [x] Render center `<nav>` in `"cms"` variant only with `Module` (`data-testid="cms-module-button"`) on the left and `Accounts` (`data-testid="cms-accounts-button"`) on the right, applying `.app-header-nav-button--active` and `aria-current="page"` based on `activeSection`.
- [x] Render right `<nav>` with `Help` (`"nurse"` only, `data-testid="help-button"`), `Instellingen` (`data-testid="settings-button"`), and `Uitloggen` (`data-testid="logout-button"`).
- [x] Implement immediate `useAuth().signOut()` handling inside `AppHeader` with disabled state and `"Uitloggen..."` label while signing out (no confirmation popup).

## Screen integration (`src/screens/HomeScreen.tsx`)

- [x] Replace the inline `<header className="menu-header">` and local logout logic in `src/screens/HomeScreen.tsx` with `<AppHeader variant="nurse" title="Menu" onHelpClick={...} onSettingsClick={...} />`.
- [x] Remove unused `umcgLogo` and `useAuth` imports from `src/screens/HomeScreen.tsx`.

## Tests

- [x] Create `__tests__/AppHeader.test.tsx` testing `"nurse"` variant rendering, `Help` / `Instellingen` callbacks, default `/menu` navigation vs. custom `onLogoClick`, and absence of CMS buttons.
- [x] Add tests in `__tests__/AppHeader.test.tsx` for `"cms"` variant: `Module` before `Accounts`, active state class + `aria-current="page"`, `onModuleClick` / `onAccountsClick` / `onSettingsClick` / `onLogoClick`, and absence of `Help` button.
- [x] Add tests in `__tests__/AppHeader.test.tsx` verifying immediate logout, disabled button + `"Uitloggen..."` label while signing out, and re-enabling after completion.
- [x] Update `__tests__/HomeScreen.test.tsx` to wrap `<HomeScreen />` in `<MemoryRouter>` and verify existing greeting, module buttons, and logout behavior still pass.

## Verify

- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit tests (including `AppHeader.test.tsx` and `HomeScreen.test.tsx`) pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all interactive header buttons have click/tap target height of at least 40px (`44px`).
- [x] Verify switching `"Uitloggen"` to `"Uitloggen..."` or toggling active CMS tabs does not shift or reflow the header layout.
- [x] Verify no new animations, sounds, or confirmation popups were added.
- [x] Verify all header labels are short, literal, and in Dutch (`Kraamafdeling Oefenen`, `Menu`, `Module`, `Accounts`, `Help`, `Instellingen`, `Uitloggen`, `Uitloggen...`).
