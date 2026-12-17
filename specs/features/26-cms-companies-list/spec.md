# CMS companies list

## Goal

A `general_admin` can browse, search, and open organizations (hospitals/companies) at `/cms/companies` in a calm card-based overview mirroring the Figma `Versie 3` Accounts list style (`489:4073`), and navigate directly to it from the shared CMS `AppHeader`.

## Context

- Multi-organization management is planned in `specs/product.md` (added after the Figma wireframes were completed), so this screen intentionally mirrors the exact card visual language of Accounts list (`specs/features/24-cms-accounts-list/spec.md`, Figma `489:4073`).
- Role & access boundaries from `/api/docs/Auth/openapi.json` (`CurrentUserDto` and `RolePermissionDto`):
  - There is no granular `COMPANIES` permission resource in `RolePermissionDto`.
  - Listing organizations (`GET /api/cms/companies`) is restricted to **`general_admin`** (`user.general_admin === true`).
  - A `company_admin` (`user.company_admin === true`) or CMS user with company-level read permissions has access only to their own company (`user.company_uuid`), handled by `/cms/companies/:id` (`specs/features/27-cms-company-view/spec.md`).
- Live CMS API endpoint from `/api/docs/CMS/openapi.json` (requires Bearer token authentication via `apiRequest` in `src/services/apiClient.ts`):
  - `GET /api/cms/companies` — returns `Company[] | null`, where each `Company` contains `uuid`, `name` (`string | null`), `description` (`string | null`), `domain` (`string | null`, allowed email domain used during self-registration), `created_at`, and `updated_at`.
- `AppHeader` (`src/components/AppHeader.tsx`, `specs/features/13-app-header/spec.md`) currently defines `CmsHeaderSection = 'module' | 'accounts'` with center navigation buttons `Modules` and `Accounts`. This spec extends `AppHeader` cleanly (staying prop-driven) so CMS screens display an optional third center navigation button (`Organisaties` for `general_admin` → `/cms/companies`, or `Organisatie` for `company_admin` / company-permitted CMS users → `/cms/companies/:company_uuid`) without cluttering the header for regular CMS editors.
- Downstream route wired by this screen:
  - `/cms/companies/:id` — Company detail view (`specs/features/27-cms-company-view/spec.md`), opened by each card's **`Ga Naar Organisatie`** button.
- Reuses `AppHeader`, `apiRequest`, `AuthContext`, and UMCG design tokens in `src/theme/tokens.ts` and `src/styles/global.css`.

## Constraints

- Route URL is `/cms/companies`.
- Accessible only to authenticated `general_admin` users:
  - Unauthenticated users redirect to `/login` (or `/login/2fa`).
  - Nurses without CMS access redirect to `/menu`.
  - Authenticated `company_admin` or company-permitted non-general CMS users visiting `/cms/companies` redirect directly to their own organization at `/cms/companies/${user.company_uuid}`.
  - Other CMS users without company access redirect to `/cms`.
- Full-width single-column CMS layout under `AppHeader` (`variant="cms"`, `title="Organisaties"`, `activeSection="companies"`) on the warm `#fff9f5` page surface (no sidebar, no filter pills).
- Card style mirrors Figma `489:4073` (Accounts list): stacked white rounded cards (`--color-surface-card`, `1px solid #d9c8b9`, `8px` radius, `min-height: 124px`) with a vertical divider (`#d9c8b9`) separating the left organization info from the right **`Ga Naar Organisatie`** orange link button (`#b54708`, white text, `48px` height).
- Read-focused screen: do not render dead create, edit, or delete buttons on the list screen (Company CRUD is a separate future spec).
- `AppHeader` remains explicitly prop-driven (no URL or role inspection inside `AppHeader.tsx`) and keeps all existing `data-testid` attributes (`cms-module-button`, `cms-accounts-button`, `header-brand-button`, `settings-button`, `logout-button`).
- All interactive targets (header nav buttons, search input, `Ga Naar Organisatie` links, `Zoekopdracht wissen`, and `Opnieuw proberen`) are at least `40px` tall (`44px`–`48px` preferred).
- Responsive across desktop and mobile browsers (`900px` and `700px` breakpoints) with clean wrapping and zero horizontal overflow.
- Short, literal **Dutch** UI copy only; calm, neutral empty and error states; no unrequested animations, sounds, or auto-navigation.
- No new dependencies.

## Requirements

### `AppHeader` navigation extension

- Extend `CmsHeaderSection` in `src/components/AppHeader.tsx` to `'module' | 'accounts' | 'companies'`.
- Add optional props to `CmsAppHeaderProps`:
  - `onCompaniesClick?: () => void`
  - `companiesLabel?: string` (defaults to `"Organisaties"`)
- Render the third CMS center navigation button (`data-testid="cms-companies-button"`, `aria-current={activeSection === 'companies' ? 'page' : undefined}`) **only** when `onCompaniesClick` is provided, in fixed order: `Modules`, `Accounts`, `Organisaties` (or `companiesLabel`).
- Wire CMS screens using a shared helper (`src/utils/cmsHeaderNav.ts`):
  - `general_admin`: passes `onCompaniesClick={() => navigate('/cms/companies')}` with label `"Organisaties"`.
  - `company_admin` or company-permitted non-general CMS user (`canAccessAnyCompanyView(user)`): passes `onCompaniesClick={() => navigate(`/cms/companies/${user.company_uuid}`)}` with label `"Organisatie"`.
  - Other CMS users: omit `onCompaniesClick` so no unreachable button is rendered.
- On narrow screens (`< 900px`), header buttons wrap cleanly onto rows with all buttons visible and `>= 40px` tall (no hamburger or dropdown menu, preserving `specs/features/13-app-header/spec.md`).

### Route guard & access control

- Register `/cms/companies` in `src/App.tsx`:
  - Unauthenticated → `/login` (or `/login/2fa` when a 2FA challenge is pending).
  - Non-CMS nurse → `/menu`.
  - Non-general CMS user with `canAccessAnyCompanyView(user)` → `/cms/companies/${user.company_uuid}`.
  - Other CMS user → `/cms`.
  - `general_admin` → renders the companies list screen.

### Page layout, data loading & search

- Reuse `getCmsCompanies(token)` in `src/services/cmsCompaniesService.ts` (added in Spec 24) using `apiRequest` with the current Bearer token, normalizing `null` responses safely to `[]`. Keep pure display/filter helpers in `src/utils/cmsCompanies.ts`.
- Fetch organizations from `GET /api/cms/companies` on mount with race-safe cancellation (`cancelled` flag in `useEffect`).
- Keep the shared `AppHeader` (`variant="cms"`, `title="Organisaties"`, `activeSection="companies"`) mounted identically across loading, error, and ready states.
- Page header & toolbar matching Accounts list (`489:4073`):
  - `<h1>` heading `"Organisaties"` (`32px` bold) aligned left.
  - Search input (`type="search"`, placeholder `"Zoek organisatie..."`, `aria-label="Zoek organisatie"`, white rounded input with `#92745f` border, `>= 44px` tall) aligned right.
- Filter organizations client-side by the search input (case-insensitive match on `name`, `domain`, and `description`).
- Show one calm loading state (`role="status"`, `"Organisaties laden"`) while fetching, and an error alert (`role="alert"`, `"De organisaties kunnen niet worden geladen."`) with an `"Opnieuw proberen"` button when loading fails.
- Show calm, literal empty states:
  - When zero organizations exist: `"Er zijn nog geen organisaties."`
  - When search matches zero organizations: `"Geen organisaties gevonden."` with a `>= 44px` `"Zoekopdracht wissen"` button.

### Company cards

- Render each matching organization as a separate white rounded card (`<article>` inside a list, mirroring Accounts' Figma card style):
  - Left content column:
    - Primary heading (`18px` SemiBold): trimmed organization name (fallback `"Naamloze organisatie"` when `name` is `null` or blank).
    - Secondary line (`14px`): allowed email domain (`domain`, e.g. `umcg.nl`, or `"Geen e-maildomein"` when `null`/blank).
    - Bottom metadata line (`14px`, muted): optional single-line truncated `description` preview when non-empty, or `Aangemaakt op dd-mm-yyyy` when description is empty.
  - Vertical divider (`1px solid #d9c8b9`) separating the left info column from the right action column on desktop (`> 700px`).
  - Right action column:
    - Primary orange `<Link to="/cms/companies/:uuid">` styled as a button (`#b54708`, white text, `height: 48px`, `border-radius: 8px`) labeled **`Ga Naar Organisatie`** (`data-testid="company-detail-link-${company.uuid}"`).

### ADHD/autism check

- **Small first step:** Opens on one calm card list with a single search input and one unmistakable **`Ga Naar Organisatie`** button per card.
- **No surprises:** No animations, sounds, or automatic navigation; non-`general_admin` users with own-company access who visit `/cms/companies` are cleanly directed to their own organization instead of seeing an error wall.
- **Still layout:** Header, search bar, and card geometry stay stable across states and collapse cleanly on narrow screens.
- **Big targets:** Header nav buttons, search input, retry button, and `48px` `Ga Naar Organisatie` buttons are all at least `40px` tall.
- **Literal text & no guilt:** Concrete Dutch labels (`Organisaties`, `Organisatie`, `Naamloze organisatie`, `Geen e-maildomein`, `Ga Naar Organisatie`) and neutral empty/error messages.
- **Safe data:** Read-only overview with zero destructive actions on the list screen.

## Acceptance Criteria

- [ ] `AppHeader` supports optional `activeSection="companies"`, `onCompaniesClick`, and `companiesLabel` props (without internal URL/role checks), renders `data-testid="cms-companies-button"` in order (`Modules`, `Accounts`, `Organisaties`) only when `onCompaniesClick` is passed, and keeps all existing `AppHeader` tests passing.
- [ ] Navigating to `/cms/companies` as a `general_admin` renders `AppHeader` (`variant="cms"`, `title="Organisaties"`, `activeSection="companies"`) and fetches organizations via `GET /api/cms/companies` with the Bearer token.
- [ ] Unauthenticated users redirect to `/login` (or `/login/2fa`), nurses redirect to `/menu`, `company_admin` / company-permitted CMS users redirect to `/cms/companies/${user.company_uuid}`, and other CMS users redirect to `/cms`.
- [ ] Loading shows one calm loading state; failures show an error alert with `"Opnieuw proberen"` that retries `GET /api/cms/companies`.
- [ ] Loaded organizations render as separate white bordered cards (`#d9c8b9` border, `8px` radius) with vertical divider and **`Ga Naar Organisatie`** orange link button navigating to `/cms/companies/:id`.
- [ ] Each card displays organization name (`"Naamloze organisatie"` fallback), email domain (or `"Geen e-maildomein"`), and optional truncated description (or creation date).
- [ ] Typing in `Zoek organisatie...` filters cards by name, domain, or description; empty states show `"Er zijn nog geen organisaties."` or `"Geen organisaties gevonden."` with `"Zoekopdracht wissen"`.
- [ ] No unimplemented create, edit, or delete buttons are rendered on the list screen.
- [ ] All interactive targets are at least `40px` tall (`Ga Naar Organisatie` is `48px`), and desktop/mobile layouts (`900px` and `700px` breakpoints) render without horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover `AppHeader` changes, `getCmsCompaniesNavProps`, `cmsCompanies` pure helpers, card rendering, search + empty states, loading/error retry, and RBAC route guards (including `company_admin` redirect).

## Out of Scope

- Creating, editing, or deleting organizations (`/cms/companies/nieuw`, `/cms/companies/:id/bewerken`, `POST/PUT/DELETE /api/cms/companies`) — separate Company CRUD spec.
- Building the organization detail view (`/cms/companies/:id`) — covered by `specs/features/27-cms-company-view/spec.md`.
- Inline creation or editing of departments, branding, roles, or course reminder settings.
- Multi-domain email lists (the backend `Company` schema currently stores a single `domain: string | null`).
- Pagination or sorting controls.
