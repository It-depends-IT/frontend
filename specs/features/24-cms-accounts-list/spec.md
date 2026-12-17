# CMS accounts list

## Goal

An admin or authorized CMS user can browse, filter, search, and open accounts at `/cms/users` in a calm card-based overview matching the Figma `Versie 3` design (`489:4073` & `493:5035`), replacing the temporary `CmsScreen` placeholder.

## Context

- Replaces the placeholder accounts view currently rendered at `/cms/users` in `src/App.tsx` and `src/screens/CmsScreen.tsx`.
- Visual reference: Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 91` (`489:4073`, `Actief`) and `Frame 92` (`493:5035`, `Inactief`).
- Protected CMS route at `/cms/users`, accessible only to authenticated CMS users with `USERS` read access via `src/services/authService.ts`:
  - Read access (`hasUsersReadAccess(user)`): `user.general_admin === true`, `user.company_admin === true`, or `user.permissions` includes `{ resource: 'USERS', access: 'READ' | 'WRITE' }` (`WRITE` includes `READ`).
- Live CMS API endpoints from `/api/docs/CMS/openapi.json` (all require Bearer token authentication via `apiRequest` in `src/services/apiClient.ts`):
  - `GET /api/cms/users` — optional query parameters: `company_uuid`, `department_uuid`, `status` (`ONBOARDING` | `ONBOARDING_EXTENDED` | `ACTIVE` | `INACTIVE`). Returns `User[] | null`, where each `User` contains `uuid`, `name_first` (`string | null`), `name_last` (`string | null`), `email` (`string`), `status` (`UserStatus`), `company_uuid`, optional `company` (`{ uuid, name, description, domain, created_at, updated_at }`), `created_at`, `updated_at`, `email_verified_at` (`string | null`), and `totp_enabled` (`boolean`).
  - `GET /api/cms/user-departments` — returns `UserDepartment[] | null` (`{ user_uuid, department_uuid, department?: { uuid, name, ... } }`). Used to display each account's department label (`Kraamzorg`, `It-Afdeling`, etc.) on the card just like Figma; gracefully skipped on `403` when the user lacks `USER_DEPARTMENTS: READ`.
  - `GET /api/cms/company-departments` — optional query parameter `company_uuid`. Returns `CompanyDepartment[] | null` (used for the optional department filter dropdown when multiple departments exist; gracefully skipped on `403`).
  - `GET /api/cms/companies` — returns `Company[] | null` (fetched only when `user.general_admin === true`, used for the optional organization filter dropdown and multi-organization metadata).
- Live-API status safeguard: the backend defines 4 user statuses (`ACTIVE`, `ONBOARDING`, `ONBOARDING_EXTENDED`, `INACTIVE`), while Figma shows 2 filter pills (`Actief`, `Inactief`). Under the **`Actief`** pill, include `ACTIVE`, `ONBOARDING`, and `ONBOARDING_EXTENDED` (while showing each card's exact literal status label: `Actief`, `Inwerken`, or `Verlengd`) so onboarding nurses are never hidden.
- Downstream route wired by this screen:
  - `/cms/users/:id` — Account detail view (`specs/features/25-cms-account-view/spec.md`), opened by each card's **`Ga Naar Profiel`** button.
- Reuses `AppHeader` (`src/components/AppHeader.tsx`), `apiRequest` (`src/services/apiClient.ts`), `AuthContext` (`src/context/AuthContext.tsx`), and UMCG design tokens in `src/theme/tokens.ts` and `src/styles/global.css`.

## Constraints

- Route URL is `/cms/users` (supports optional URL query parameters `?status=actief|inactief`, `?department=`, and `?company=` for deep-linking from Company View).
- Full-width single-column CMS layout under `AppHeader` (`variant="cms"`, `title="Accounts"`, `activeSection="accounts"`) on the warm `#fff9f5` page surface (no sidebar).
- Card style matches Figma `489:4073` / `493:5035`: stacked white rounded cards (`--color-surface-card`, `1px solid #d9c8b9`, `8px` radius, `min-height: 124px`) with a vertical divider (`#d9c8b9`) separating the left account info from the right **`Ga Naar Profiel`** orange button (`#b54708`, white text, `48px` height).
- Read-focused screen: do not render dead create, edit, or delete buttons on the list screen (Account CRUD is a separate future spec).
- All interactive targets (status filter pills, search input, optional dropdowns, `Ga Naar Profiel` links, `Filters wissen`, and `Opnieuw proberen`) are at least `40px` tall (`44px`–`48px` preferred).
- Responsive across desktop and mobile browsers (`900px` and `700px` breakpoints) with the vertical divider collapsing cleanly into a full-width action row on narrow screens and zero horizontal overflow.
- Short, literal **Dutch** UI copy only; calm, neutral empty and error states; no unrequested animations, sounds, or auto-navigation.
- No new dependencies.

## Requirements

### Route guard & access control

- Update `/cms/users` in `src/App.tsx` to render the new accounts list screen instead of `CmsScreen`:
  - Unauthenticated users redirect to `/login` (or `/login/2fa` when a 2FA challenge is pending).
  - Authenticated users without CMS access redirect to `/menu`.
  - Authenticated CMS users without `hasUsersReadAccess(user)` redirect to `/cms`.

### Header & page layout

- Render `AppHeader` with `variant="cms"`, `title="Accounts"`, `activeSection="accounts"`, logo navigating to `/cms`, `Modules` navigating to `/cms/modules`, `Accounts` navigating to `/cms/users`, `Instellingen` navigating to `/leesinstellingen`, and immediate `Uitloggen` (plus `Organisaties` / `Organisatie` when wired by Spec 26).
- Keep the exact same `AppHeader` mounted across loading, error, and ready states so the page shell never shifts.
- Page header & toolbar matching Figma `489:4073` / `493:5035`:
  - `<h1>` heading `"Accounts"` (`32px` bold) aligned left.
  - Controls row directly underneath:
    - Left side:
      - Status filter pills (`role="group"`, `aria-label="Filter op accountstatus"`):
        - **`Actief`** (default active; filled `#b54708` with white text when selected, white with `1.5px solid #92745f` border and `#b54708` text when inactive). Shows accounts with status `ACTIVE`, `ONBOARDING`, or `ONBOARDING_EXTENDED`.
        - **`Inactief`** (same active/inactive styling). Shows accounts with status `INACTIVE`.
      - Optional `Organisatie` `<select>` dropdown (`aria-label="Filter op organisatie"`, default `"Alle organisaties"`): rendered only for `general_admin` when more than one organization exists.
      - Optional `Afdeling` `<select>` dropdown (`aria-label="Filter op afdeling"`, default `"Alle afdelingen"`): rendered only when departments loaded and more than one department exists for the active organization scope.
    - Right side:
      - Search input (`type="search"`, placeholder `"Zoek Account..."`, `aria-label="Zoek account"`, white rounded input with `#92745f` border, `>= 44px` tall).

### Data loading, filtering & search

- Keep all account API calls in `src/services/cmsUsersService.ts` using `apiRequest` with the current Bearer token, normalizing `null` list responses safely to `[]`. Keep pure filtering, status mapping, display-name formatting, and URL query-param helpers in `src/utils/cmsUsers.ts`.
- Fetch accounts via `GET /api/cms/users` (passing `company_uuid` and `department_uuid` when selected; do not filter by `status=ACTIVE` on the server under the `Actief` pill because `Actief` groups `ACTIVE`, `ONBOARDING`, and `ONBOARDING_EXTENDED` — filter active vs. inactive cleanly client-side so switching between `Actief` and `Inactief` is instant and zero onboarding nurses are missed).
- Load optional metadata in parallel on initial mount (with race-safe cancellation flags in `useEffect`):
  - `GET /api/cms/user-departments` (when `hasUserDepartmentsReadAccess(user)`; swallow `403` gracefully) to map each `user_uuid` to its department name(s).
  - `GET /api/cms/company-departments` (when `hasDepartmentsReadAccess(user)`; swallow `403` gracefully) for the optional department dropdown.
  - `GET /api/cms/companies` (only when `user.general_admin === true`; swallow `403` gracefully) for the optional organization dropdown.
- Synchronize active `?status=actief|inactief`, `?department=`, and `?company=` (for `general_admin` only) URL search params with the filter controls so deep links from Company View open pre-filtered.
- Changing the `Organisatie` dropdown resets an incompatible `Afdeling` selection back to `"Alle afdelingen"`.
- Filter visible accounts client-side by the `Actief` / `Inactief` pill and by `Zoek Account...` (case-insensitive match on full display name, `email`, department names, and organization name when shown).
- Show one calm loading state (`role="status"`, `"Accounts laden"`) during initial load, and an error alert (`role="alert"`, `"De accounts kunnen niet worden geladen."`) with an `"Opnieuw proberen"` button when loading fails.
- Show calm, literal empty states:
  - When zero accounts exist in total: `"Er zijn nog geen accounts."`
  - When active status pill, dropdowns, or search match zero accounts: `"Geen accounts gevonden."` with a `>= 44px` `"Filters wissen"` button when search or dropdown filters are active.

### Account cards

- Render each matching account as a separate white rounded card (`<article>` inside a list, matching Figma `489:4073` / `493:5035`):
  - Left content column:
    - Primary heading (`18px` SemiBold): trimmed full name (`"<name_first> <name_last>"`), falling back to `email` when both name fields are `null` or blank.
    - Secondary line (`14px`): `email` (omitted when `email` is already used as the primary heading).
    - Bottom metadata row (`14px`, horizontal flex with wrapping):
      - Department name(s) joined with `", "` (e.g. `Kraamzorg`, `It-Afdeling`) when loaded and non-empty.
      - Organization name (`company.name`) **only** when `user.general_admin === true` and loaded accounts span more than one organization.
      - Status indicator with inline accessible SVG icon (`aria-hidden="true"`) + literal Dutch label:
        - `ACTIVE` → green check-circle (`#326330`) + `"Actief"`
        - `ONBOARDING` → amber clock/ring (`#a95a08`) + `"Inwerken"`
        - `ONBOARDING_EXTENDED` → amber clock/ring (`#a95a08`) + `"Verlengd"`
        - `INACTIVE` → red cross-circle (`#d34d4d`) + `"Inactief"`
      - Neutral secondary label `"E-mail niet bevestigd"` only when `email_verified_at === null` (no blame wording).
  - Vertical divider (`1px solid #d9c8b9`) separating the left info column from the right action column on desktop (`> 700px`).
  - Right action column:
    - Primary orange `<Link to="/cms/users/:uuid">` styled as a button (`#b54708`, white text, `height: 48px`, `border-radius: 8px`) labeled **`Ga Naar Profiel`** (`data-testid="account-profile-link-${user.uuid}"`).

### ADHD/autism check

- **Small first step:** Opens directly on `"Actief"` accounts with a simple 2-pill toggle (`Actief` / `Inactief`), one search box (`Zoek Account...`), and one clear **`Ga Naar Profiel`** button per card.
- **No surprises:** Switching `Actief` / `Inactief` or typing in search updates only the card list in place with zero animations, sounds, or automatic navigation; onboarding nurses stay visible under `Actief`.
- **Still layout:** Header, heading, filter bar, and card geometry stay fixed across states; cards never shift horizontally on narrow screens.
- **Big targets:** Filter pills, search input, dropdowns, retry button, and `48px` `Ga Naar Profiel` buttons are all at least `40px` tall.
- **Literal text & no guilt:** Concrete Dutch labels (`Actief`, `Inwerken`, `Verlengd`, `Inactief`, `E-mail niet bevestigd`, `Ga Naar Profiel`) and neutral empty/error states.
- **Safe data:** Read-only overview with zero destructive actions on the list screen.

## Acceptance Criteria

- [ ] Navigating to `/cms/users` as a CMS user with `USERS` read access renders `AppHeader` (`variant="cms"`, `title="Accounts"`, `activeSection="accounts"`) and fetches accounts from `GET /api/cms/users` with the Bearer token.
- [ ] Unauthenticated users redirect to `/login` (or `/login/2fa`), nurses without CMS access redirect to `/menu`, and CMS users without `USERS` read access redirect to `/cms`.
- [ ] Loading shows one calm loading state; load failure shows an error alert with `"Opnieuw proberen"` that retries `GET /api/cms/users`.
- [ ] Accounts render as separate white bordered cards (`#d9c8b9` border, `8px` radius) with vertical divider and **`Ga Naar Profiel`** orange link button navigating to `/cms/users/:id`.
- [ ] Each card displays full name (or email fallback), email, department name(s) when loaded from `GET /api/cms/user-departments` (gracefully omitted on `403`), status icon + Dutch label (`Actief`, `Inwerken`, `Verlengd`, `Inactief`), conditional organization name for multi-company `general_admin`, and neutral `"E-mail niet bevestigd"` label when `email_verified_at` is `null`.
- [ ] `Actief` pill (default) displays `ACTIVE`, `ONBOARDING`, and `ONBOARDING_EXTENDED` accounts; `Inactief` pill displays `INACTIVE` accounts; `Zoek Account...` filters by name, email, department, and organization; `?status=`, `?department=`, and `?company=` URL params stay in sync.
- [ ] Empty states display `"Er zijn nog geen accounts."` or `"Geen accounts gevonden."` (with `"Filters wissen"` when search or dropdown filters are active).
- [ ] No unimplemented create, edit, or delete buttons are rendered on the list screen.
- [ ] All interactive targets are at least `40px` tall (`Ga Naar Profiel` is `48px`), and desktop/mobile layouts (`900px` and `700px` breakpoints) render without horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover `cmsUsersService`, pure account helpers, `authService` RBAC helpers, card rendering, department lookup + `403` fallback, `Actief` (including onboarding) vs. `Inactief` filtering, search, URL sync, empty states, loading/error retry, and route guards.

## Out of Scope

- Creating, editing, or deleting accounts (`/cms/users/nieuw`, `/cms/users/:id/bewerken`, `POST/PUT/DELETE /api/cms/users`) — separate Account CRUD spec.
- Account detail view (`/cms/users/:id`) — covered by `specs/features/25-cms-account-view/spec.md`.
- Assigning departments or roles from the list screen.
- Bulk actions, CSV import/export, or server-side pagination.
- Showing a nurse's case answers anywhere in the CMS.
