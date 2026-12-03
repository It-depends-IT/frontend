# App header — Plan

Source: [spec.md](./spec.md)

Extract the inline header from `HomeScreen` into a reusable `AppHeader` component supporting `"nurse"` and `"cms"` variants, update `HomeScreen` and styles in `global.css`, and add unit tests.

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS with custom properties in `src/styles/global.css`, Vitest + Testing Library (`__tests__/`).
- **Existing files reused:**
  - `src/assets/images/umcg-logo.png` (UMCG logo asset)
  - `src/context/AuthContext.tsx` (`useAuth().signOut`)
  - `src/styles/global.css` (CSS variables `--color-surface-card`, `--color-border-header`, `--color-brand-hero`, `--color-brand-primary`, `--color-text-primary`, `--color-text-secondary`, `--color-focus-ring`, and `.umcg-logo-frame` / `.umcg-logo-img`)
  - `src/screens/HomeScreen.tsx` (currently renders inline `<header className="menu-header">`)
  - `__tests__/HomeScreen.test.tsx` and `e2e/login-and-tasks.spec.ts` (rely on `data-testid="logout-button"`)
- **Constraints:**
  - No new dependencies.
  - Variant is controlled explicitly via the `variant` prop (`"nurse"` | `"cms"`), never by inspecting URLs inside `AppHeader`.
  - Keep `data-testid` values `help-button`, `settings-button`, and `logout-button`.
- **Applicable design principles (`AGENTS.md`):**
  - **No surprises:** No new animations, sounds, confirmation popups, or auto-focus jumps.
  - **Still layout:** Switching `"Uitloggen"` to `"Uitloggen..."` or changing active CMS tabs does not shift surrounding buttons or reflow the header; narrow screens wrap cleanly with all buttons visible (no dropdown/hamburger menu).
  - **Big targets:** Every interactive header button has `min-height: 44px` (`>= 40px`).
  - **Literal text:** Short, literal Dutch labels (`Kraamafdeling Oefenen`, `Module`, `Accounts`, `Help`, `Instellingen`, `Uitloggen`, `Uitloggen...`).

## Target structure

- **Add:** `src/components/AppHeader.tsx` — reusable header component (`"nurse"` and `"cms"` variants).
- **Add:** `__tests__/AppHeader.test.tsx` — unit tests for both variants, brand click behavior, CMS button order and active state, and logout flow.
- **Change:** `src/screens/HomeScreen.tsx` — replace inline `<header className="menu-header">` and local `handleLogout` / `isSigningOut` state with `<AppHeader variant="nurse" title="Menu" ... />`.
- **Change:** `src/styles/global.css` — replace `.menu-header*` rules with `.app-header*` rules supporting both 2-group (`nurse`) and 3-group (`cms`) layouts, active CMS pill styling, logout `min-width` stability, and narrow-screen row wrapping.
- **Change:** `__tests__/HomeScreen.test.tsx` — wrap `<HomeScreen />` in `<MemoryRouter>` so `useNavigate()` inside `AppHeader` has router context (and verify `HomeScreen` still renders header controls and logs out).

## Implementation details

### 1. Component API (`src/components/AppHeader.tsx`)

Export a named component `AppHeader` and discriminated-union prop types so invalid variant/prop combinations fail at compile time:

```ts
export type CmsHeaderSection = 'module' | 'accounts';

type BaseAppHeaderProps = {
  title: string;
  onLogoClick?: () => void;
  onSettingsClick?: () => void;
};

type NurseAppHeaderProps = BaseAppHeaderProps & {
  variant: 'nurse';
  onHelpClick?: () => void;
};

type CmsAppHeaderProps = BaseAppHeaderProps & {
  variant: 'cms';
  activeSection?: CmsHeaderSection;
  onModuleClick?: () => void;
  onAccountsClick?: () => void;
};

export type AppHeaderProps = NurseAppHeaderProps | CmsAppHeaderProps;
```

### 2. Behavior & semantics (`src/components/AppHeader.tsx`)

- **Brand button (left):**
  - Rendered as `<button type="button" className="app-header-brand" data-testid="header-brand-button">` containing `.umcg-logo-frame > img.umcg-logo-img` (`alt="UMCG"`) and `.app-header-brand-names`:
    - Top line (bold primary): `<span className="app-header-title">{title}</span>`
    - Bottom line (secondary): `<span className="app-header-subtitle">Kraamafdeling Oefenen</span>`
  - Click handling: if `onLogoClick` is passed, call `onLogoClick()`. Otherwise, if `variant === 'nurse'`, call `navigate('/menu')`. In `"cms"` without `onLogoClick`, clicking is a safe no-op (future CMS screens pass `onLogoClick` or route handler).
- **Center navigation (`variant === 'cms'` only):**
  - `<nav className="app-header-center" aria-label="CMS navigatie">`
  - Left-to-right order:
    1. `Module` button (`data-testid="cms-module-button"`, `onClick={onModuleClick}`, prepared for `/cms/modules`)
    2. `Accounts` button (`data-testid="cms-accounts-button"`, `onClick={onAccountsClick}`, prepared for `/cms/users`)
  - Active button gets class `app-header-nav-button--active` and `aria-current="page"`; inactive button omits `aria-current`.
- **Right actions (both variants):**
  - `<nav className="app-header-actions" aria-label="Hoofdnavigatie">`
  - `"nurse"` only: `Help` button (`data-testid="help-button"`, `onClick={onHelpClick}`).
  - Both: `Instellingen` button (`data-testid="settings-button"`, `onClick={onSettingsClick}`).
  - Both: `Uitloggen` button (`data-testid="logout-button"`, `className="app-header-link app-header-link--logout"`), calling `useAuth().signOut()`.
  - Logout state lives inside `AppHeader` (`isSigningOut`): sets `isSigningOut = true`, awaits `signOut()`, resets in `finally`. Disables the button and displays `"Uitloggen..."` while signing out. No confirmation popup.

### 3. Styles (`src/styles/global.css`)

- Replace `.menu-header`, `.menu-brand-group`, `.menu-brand-names`, `.menu-brand-title`, `.menu-brand-subtitle`, `.menu-header-actions`, `.menu-header-link` (and `.menu-header` inside `@media (max-width: 600px)`) with `.app-header*` classes:
  - `.app-header`: full width, `min-height: 76px`, `background-color: var(--color-surface-card)`, `border-bottom: 1px solid var(--color-border-header)`, `padding: 14px 40px`, `display: flex`, `flex-wrap: wrap`, `align-items: center`, `justify-content: space-between`, `gap: 12px`.
  - `.app-header--cms`: on desktop (`@media (min-width: 769px)`), use `display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;` with `.app-header-brand` aligned start, `.app-header-center` aligned center, and `.app-header-actions` aligned end. Below `769px`, flex-wrap keeps all three groups visible on neat rows without overflow or dropdowns.
  - `.app-header-brand`: button reset (`border: none; background: transparent; padding: 4px 8px; margin-left: -8px; text-align: left; cursor: pointer;`), `min-height: 44px`, `display: inline-flex; align-items: center; gap: 12px; border-radius: 8px;`, focus-visible outline using `var(--color-focus-ring)`.
  - `.app-header-title`: `font-size: 16px; line-height: 24px; font-weight: 600; color: var(--color-text-primary);`
  - `.app-header-subtitle`: `font-size: 14px; line-height: 20px; font-weight: 400; color: var(--color-text-secondary);`
  - `.app-header-center`: `display: flex; align-items: center; gap: 12px;`
  - `.app-header-nav-button`: `min-height: 44px; padding: 0 16px; border: none; border-radius: 10px; background: transparent; color: var(--color-brand-primary); font-size: 14px; line-height: 20px; font-weight: 600; cursor: pointer;`
  - `.app-header-nav-button--active`: `background-color: var(--color-brand-hero); color: var(--color-text-primary);`
  - `.app-header-link`: `min-height: 44px; padding: 0 8px;` (keeps existing visual styling and `focus-visible` ring).
  - `.app-header-link--logout`: `min-width: 96px; text-align: center;` so `"Uitloggen"` → `"Uitloggen..."` causes zero horizontal shift.
  - Mobile (`@media (max-width: 600px)`): `.app-header { padding: 14px 20px; }` and compact action gap (`gap: 12px`) while keeping all buttons `>= 44px` tall.

### 4. `HomeScreen` integration (`src/screens/HomeScreen.tsx`)

- Remove unused `umcgLogo`, `useAuth`, `isSigningOut`, and `handleLogout` from `HomeScreen`.
- Render:
  ```tsx
  <AppHeader
    variant="nurse"
    title="Menu"
    onHelpClick={() => setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.')}
    onSettingsClick={() => setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.')}
  />
  ```
- Keep `<main className="menu-main">` and all existing buttons and messages unchanged.

### 5. Unit tests (`__tests__/AppHeader.test.tsx` & `__tests__/HomeScreen.test.tsx`)

- `__tests__/AppHeader.test.tsx` (wrapped in `<MemoryRouter>` with mocked `useAuth`):
  - Nurse variant: renders UMCG logo, page title on top, `"Kraamafdeling Oefenen"` below, `Help`, `Instellingen`, `Uitloggen`; does not render `Module` or `Accounts`.
  - Nurse brand click: navigates to `/menu` by default when `onLogoClick` is omitted; calls `onLogoClick` instead when provided.
  - Nurse callbacks: clicking `Help` and `Instellingen` invokes `onHelpClick` and `onSettingsClick`.
  - CMS variant: renders `Module` before `Accounts` in DOM order, renders `Instellingen` and `Uitloggen`, does not render `Help`.
  - CMS active state: passing `activeSection="module"` sets `aria-current="page"` and `app-header-nav-button--active` on `Module` only (and vice versa for `"accounts"`).
  - CMS callbacks: clicking `Module`, `Accounts`, `Instellingen`, and brand button invokes `onModuleClick`, `onAccountsClick`, `onSettingsClick`, and `onLogoClick`.
  - Logout behavior: clicking `Uitloggen` calls `signOut` immediately (no popup), disables button and shows `"Uitloggen..."` while pending, and re-enables once resolved.
- `__tests__/HomeScreen.test.tsx`:
  - Wrap `<HomeScreen />` in `<MemoryRouter>` and verify welcome greeting, `"Menu"` / `"Kraamafdeling Oefenen"` header, module buttons, `Help` / `Instellingen` info messages, and `Uitloggen` calling `signOut`.

## Implementation order

1. Update header styles in `src/styles/global.css` (`.app-header*` classes, desktop CMS grid, mobile wrapping, active pill, logout `min-width`).
2. Create `src/components/AppHeader.tsx` with the discriminated-union props, brand button, nurse/CMS variants, and sign-out handling.
3. Refactor `src/screens/HomeScreen.tsx` to use `<AppHeader variant="nurse" title="Menu" ... />`.
4. Update `__tests__/HomeScreen.test.tsx` (add `<MemoryRouter>`) and add `__tests__/AppHeader.test.tsx`.
5. Run lint, typecheck, unit tests, and build to verify everything passes.

## Out of scope

- Building the Help, Instellingen, Module (`/cms/modules`), or Accounts (`/cms/users`) screens or adding CMS routes to `src/App.tsx`.
- Role-based routing or reading a `role` field on `AuthUser` (does not exist yet).
- High-contrast logo switching and reading-settings state.
- Modifying the unauthenticated brand header in `src/components/AuthSplitLayout.tsx`.
- Adding layout wrapper routes (`<Outlet />`) in `src/App.tsx` (can be introduced when a second logged-in route is added).
