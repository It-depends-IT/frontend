# CMS company view

## Goal

A `general_admin` (for any organization) or a `company_admin` / authorized CMS user (for their own organization) opens `/cms/companies/:id` to view one organization's details, departments, accounts, roles, branding, and course reminder settings in a calm layout matching the Figma `Versie 3` Account view style (`219:2606`).

## Context

- Detail screen navigated to from `/cms/companies` (`Ga Naar Organisatie`, `specs/features/26-cms-companies-list/spec.md`), from `AppHeader` (`Organisatie` for `company_admin`), or from an account's organization link on `/cms/users/:id` (`specs/features/25-cms-account-view/spec.md`).
- Companies was added after the Figma wireframes were completed, so this screen mirrors the visual language of Account view (`219:2606`) and Accounts list (`489:4073`): clean open header metadata block on `#fff9f5`, clear in-page section tabs, and consistent white bordered cards (`1px solid #d9c8b9`, `8px` radius).
- Multi-tenant RBAC boundaries from `/api/docs/Auth/openapi.json` (`CurrentUserDto` and `RolePermissionDto`):
  - `general_admin` (`user.general_admin === true`) can view any company `:id`.
  - `company_admin` (`user.company_admin === true`) can view **only** their own organization (`id === user.company_uuid`); navigating to any other company `:id` redirects to `/cms/companies/${user.company_uuid}`.
  - Granular CMS users who hold at least one company-level read permission (`DEPARTMENTS`, `ROLES`, `COMPANY_BRANDING`, or `COURSE_REMINDERS` with `READ` or `WRITE`) can view **only** their own organization (`id === user.company_uuid`), seeing only the tabs they have permission to read.
- Live backend endpoints from `/api/docs/CMS/openapi.json` and `/api/docs/Auth/openapi.json` (all require Bearer token authentication via `apiRequest`):
  - `GET /api/cms/companies/{id}` → `Company` (`uuid`, `name`, `description`, `domain`, `created_at`, `updated_at`).
  - `GET /api/cms/company-departments?company_uuid={id}` → `CompanyDepartment[] | null` (`uuid`, `name`, `description`, `company_uuid`, `created_at`, `updated_at`).
  - `GET /api/cms/users?company_uuid={id}` → `User[] | null` (plus optional `GET /api/cms/user-departments` when `hasUserDepartmentsReadAccess(user)` to show department labels on account cards).
  - `GET /api/auth/companies/{companyId}/roles` → `Role[] | null` (`uuid`, `company_uuid`, `name`, `description`, `type`: `GENERAL_ADMIN` | `COMPANY_ADMIN` | `CUSTOM`, `is_default`, optional `permissions`, `created_at`, `updated_at`).
  - `GET /api/cms/company-brandings` → `CompanyBranding[] | null` (no `company_uuid` query parameter on the backend; filter client-side for `company_uuid === id`). Each `CompanyBranding` contains `uuid`, `company_uuid`, `primary_color`, `secondary_color`, `logo_asset_uuid`, optional `logo_asset` (with public CDN `url` usable in `<img src>` without a token), `created_at`, `updated_at`.
  - `GET /api/cms/course-reminder-settings` → `CourseReminderSetting[] | null` (no `company_uuid` query parameter on the backend; filter client-side for `company_uuid === id`). Each `CourseReminderSetting` contains `uuid`, `company_uuid`, `enabled`, `send_hour` (`0`–`23`, Dutch time), `inactivity_days`, `interval_days`, `max_reminders`, `created_at`, `updated_at`.
- Follows the header convention from `specs/features/19-cms-module-list-view/spec.md` and `specs/features/20-cms-case-list/spec.md`: `AppHeader` displays `Organisatie - <company name>` with single-line ellipsis truncation.
- Reuses `AppHeader`, `apiRequest`, `AuthContext`, `cmsCompaniesService`, `cmsUsersService`, `cmsRolesService`, `CmsUserCard`, `CmsRolesList`, and UMCG tokens in `src/theme/tokens.ts` and `src/styles/global.css`.

## Constraints

- Route URL is `/cms/companies/:id` (supports optional `?tab=afdelingen|accounts|rollen|instellingen` query parameter).
- Full-width single-column CMS layout under `AppHeader` (`variant="cms"`, `activeSection="companies"`) on the warm `#fff9f5` surface: clean open organization header metadata block on top, calm in-page tabs (`role="tablist"`) below, and white bordered cards (`1px solid #d9c8b9`, `8px` radius) inside each tab.
- Multi-tenant safety: non-`general_admin` users can never view another company's UUID (redirect to `/cms/companies/${user.company_uuid}` if they can access their own company, otherwise `/cms`).
- Read-focused screen: do not render dead create, edit, or delete buttons (Company/Department/Role/Branding/Reminder CRUD are separate future specs).
- All interactive targets (back link, tabs, search inputs, `Ga Naar Profiel`, `Bekijk accounts`, `Alle accounts bekijken`, and `Opnieuw proberen`) are at least `40px` tall (`44px`–`48px` preferred).
- Responsive across desktop and mobile browsers (`900px` and `700px` breakpoints) with zero horizontal overflow or layout jumps.
- Short, literal **Dutch** UI copy only; calm, neutral empty/error states; no unrequested animations, sounds, or auto-navigation.
- No new dependencies.

## Requirements

### Route guard & access control

- Register `/cms/companies/:id` in `src/App.tsx`:
  - Unauthenticated users redirect to `/login` (or `/login/2fa` when a 2FA challenge is pending).
  - Authenticated users without CMS access redirect to `/menu`.
  - `general_admin` users can access any `:id`.
  - `company_admin` or CMS users with read access to `DEPARTMENTS`, `ROLES`, `COMPANY_BRANDING`, or `COURSE_REMINDERS`:
    - Allowed when `:id === user.company_uuid`.
    - Redirected to `/cms/companies/${user.company_uuid}` when attempting to open a different `:id`.
  - CMS users without any company-level access redirect to `/cms`.
- If `GET /api/cms/companies/{id}` returns `404`, show `"Deze organisatie kon niet worden gevonden."` with a back button (`Terug naar organisaties` → `/cms/companies` for `general_admin`, or `Terug naar dashboard` → `/cms` otherwise).
- If `GET /api/cms/companies/{id}` returns `403`, show `"Je hebt geen toegang tot deze organisatie."` with the same back button.

### Header & organization header block

- Render `AppHeader` with `variant="cms"`, `title="Organisatie - <company name>"` (single-line ellipsis truncation; falls back to `"Organisatie"` while loading or on error), `activeSection="companies"`, wired with `getCmsCompaniesNavProps(user, navigate)`.
- For `general_admin`, render a `← Terug naar organisaties` back button/link (`>= 44px` tall) navigating to `/cms/companies`. (Omit this back link for `company_admin` users who only access their own organization.)
- Show one unified loading state (`role="status"`, `"Organisatie laden"`) while fetching `GET /api/cms/companies/{id}`; on network/server error show an error alert (`role="alert"`, `"Deze organisatie kan niet worden geladen."`) with an `"Opnieuw proberen"` button.
- Render the clean open organization header block directly on the page surface (matching Account view `219:2606`):
  - `<h1>` organization name (`32px` bold, fallback `"Naamloze organisatie"` when `name` is `null` or blank).
  - Compact vertical metadata stack underneath (`14px`):
    - **`E-maildomein:`** `company.domain` (with neutral note `" — nieuwe gebruikers kunnen zich met dit domein registreren"`) or `"Geen e-maildomein ingesteld"`.
    - **`Beschrijving:`** `company.description` (shown when non-empty).
    - **`Aangemaakt op:`** `dd-mm-yyyy` formatted from `created_at` (fallback `"Datum onbekend"`).

### In-page detail tabs (`Afdelingen`, `Accounts`, `Rollen`, `Huisstijl & herinneringen`)

- Render a tablist (`role="tablist"`, matching existing CMS pill/tab styling) below the header block containing only the tabs the signed-in user has read access to:
  1. `Afdelingen` (when `hasDepartmentsReadAccess(user)`)
  2. `Accounts` (when `hasUsersReadAccess(user)`)
  3. `Rollen` (when `hasRolesReadAccess(user)`)
  4. `Huisstijl & herinneringen` (when `hasCompanyBrandingReadAccess(user)` or `hasCourseRemindersReadAccess(user)`)
- Default to the first permitted tab (or honor `?tab=afdelingen|accounts|rollen|instellingen` when permitted). Sync tab switches with `?tab=` in place without scrolling or layout jumps.
- Fetch permitted tab data in parallel after `company` resolves, using race-safe `cancelled` guards. Each tab handles its own `403` / network error independently with a per-tab `"Opnieuw proberen"` button so one failed request never blocks other tabs.

#### Tab 1: `Afdelingen` (`GET /api/cms/company-departments?company_uuid={id}`)

- Show a search input (`placeholder="Zoek afdeling..."`, `aria-label="Zoek afdeling"`) when at least one department exists.
- Render departments as stacked white bordered cards (`1px solid #d9c8b9`, `8px` radius) showing each department's name (`dept.name?.trim() || "Naamloze afdeling"`), optional description, and a vertical divider + `"Bekijk accounts"` orange link button navigating to `/cms/users?company={id}&department={dept.uuid}` when `hasUsersReadAccess(user)`.
- Calm empty states: `"Er zijn nog geen afdelingen voor deze organisatie."` or `"Geen afdelingen gevonden."` with `"Zoekopdracht wissen"`.

#### Tab 2: `Accounts` (`GET /api/cms/users?company_uuid={id}`)

- Show compact status summary counts (`Totaal`, `Actief`, `Inwerken`, `Verlengd`, `Inactief`), a link `"Alle accounts bekijken"` navigating to `/cms/users?company={id}`, and a search input (`placeholder="Zoek account..."`, `aria-label="Zoek account binnen organisatie"`).
- Render the organization's accounts reusing `CmsUserCard` (same white bordered card with vertical divider and **`Ga Naar Profiel`** button opening `/cms/users/:userId`).
- Calm empty states: `"Er zijn nog geen accounts voor deze organisatie."` or `"Geen accounts gevonden."` with `"Zoekopdracht wissen"`.

#### Tab 3: `Rollen` (`GET /api/auth/companies/{id}/roles`)

- Render roles reusing `CmsRolesList` (stacked white bordered cards) showing role name, Dutch type badge (`Algemeen beheerder` / `Organisatiebeheerder` / `Aangepaste rol`), optional `"Standaardrol bij registratie"` badge when `role.is_default === true`, optional description, and readable Dutch permission summary chips.
- Calm empty state: `"Er zijn nog geen rollen gevonden voor deze organisatie."`.

#### Tab 4: `Huisstijl & herinneringen`

- Show up to two calm white bordered cards (`1px solid #d9c8b9`, `8px` radius) based on read permissions:
  - **Huisstijl** (when `hasCompanyBrandingReadAccess(user)`, loaded from `GET /api/cms/company-brandings` filtered client-side by `company_uuid === id`):
    - If configured: logo preview (`<img src={branding.logo_asset.url} alt="Logo van <company name>">` when `branding.logo_asset?.url` is non-empty, or literal `"Logo gekoppeld"` / `"Geen logo ingesteld"` when absent), plus visual color swatches alongside hex codes for **Primaire kleur** (`primary_color`) and **Secundaire kleur** (`secondary_color`).
    - If not configured: `"Er is nog geen eigen huisstijl ingesteld voor deze organisatie."`.
  - **Herinneringen** (when `hasCourseRemindersReadAccess(user)`, loaded from `GET /api/cms/course-reminder-settings` filtered client-side by `company_uuid === id`):
    - If configured: status badge (`"Ingeschakeld"` / `"Uitgeschakeld"`), **Verzendtijd** (`Vanaf <send_hour>:00 uur (Nederlandse tijd)`), **Na inactiviteit** (`<inactivity_days> dagen`), **Herhalen elke** (`<interval_days> dagen`), and **Maximaal aantal herinneringen** (`<max_reminders>`).
    - If not configured: `"Er zijn nog geen herinneringsinstellingen ingesteld voor deze organisatie."`.

### ADHD/autism check

- **Small first step:** Opens on a concise organization header block with one active tab at a time so departments, accounts, roles, and settings never compete for attention at once.
- **No surprises:** Switching tabs updates only the tab panel in place with zero animations, sounds, or unexpected navigation; non-`general_admin` users who enter another company URL are calmly redirected to their own organization.
- **Still layout:** Header, organization details, and tab bar stay steady across tab switches and search updates.
- **Big targets:** Back link, tabs, search inputs, card CTA buttons (`48px`), and retry buttons are all at least `40px` tall.
- **Literal text & no guilt:** Concrete Dutch labels (`Geen e-maildomein ingesteld`, `Ingeschakeld`, `Uitgeschakeld`, `Vanaf 9:00 uur`) and neutral empty/error messages.
- **Safe data:** Strictly read-only overview with multi-tenant isolation enforced on the route.

## Acceptance Criteria

- [ ] Navigating to `/cms/companies/:id` as a `general_admin` (any `:id`) or as a `company_admin` / authorized CMS user (`:id === user.company_uuid`) renders `AppHeader` (`title="Organisatie - <name>"`, truncated with ellipsis, `activeSection="companies"`) and loads `GET /api/cms/companies/{id}`.
- [ ] Unauthenticated users redirect to `/login` (or `/login/2fa`), nurses redirect to `/menu`, non-`general_admin` users visiting another company's `:id` redirect to `/cms/companies/${user.company_uuid}` (or `/cms` if they lack company-level access).
- [ ] `404` renders `"Deze organisatie kon niet worden gevonden."` and `403` renders `"Je hebt geen toegang tot deze organisatie."` with the appropriate back button; other errors show an alert with `"Opnieuw proberen"`.
- [ ] Open header metadata block displays organization name (`"Naamloze organisatie"` fallback), email domain (or `"Geen e-maildomein ingesteld"`), optional description, and creation date in `dd-mm-yyyy`.
- [ ] Only tabs permitted by user permissions (`Afdelingen`, `Accounts`, `Rollen`, `Huisstijl & herinneringen`) render; tab switching updates in place and syncs `?tab=`; a failed or `403` tab shows a per-tab retry alert without breaking other tabs.
- [ ] `Afdelingen` renders white bordered cards from `GET /api/cms/company-departments?company_uuid={id}` with search and conditional `"Bekijk accounts"` button (`/cms/users?company={id}&department={deptId}`).
- [ ] `Accounts` renders status summary counts, `"Alle accounts bekijken"` (`/cms/users?company={id}`), search, and reused `CmsUserCard` cards (`Ga Naar Profiel` → `/cms/users/:userId`) from `GET /api/cms/users?company_uuid={id}`.
- [ ] `Rollen` renders roles from `GET /api/auth/companies/{id}/roles` via reused `CmsRolesList` with Dutch type badges, default-role badge, descriptions, and readable permission summaries.
- [ ] `Huisstijl & herinneringen` filters `GET /api/cms/company-brandings` and `GET /api/cms/course-reminder-settings` client-side by `company_uuid === id`, displays logo preview (`logo_asset.url` or text fallback), color swatches + hex codes, and reminder schedule fields (with calm empty states when unconfigured).
- [ ] No unimplemented create, edit, or delete buttons are rendered on the view screen.
- [ ] All interactive targets are at least `40px` tall, and desktop/mobile layouts (`900px` and `700px` breakpoints) render without horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover company detail services (including client-side filtering for brandings and reminders), multi-tenant RBAC route guards, all 4 tabs, `404`/`403`/error retry states, and per-tab error isolation.

## Out of Scope

- Creating, editing, or deleting an organization (`/cms/companies/nieuw`, `/cms/companies/:id/bewerken`, `POST/PUT/DELETE /api/cms/companies`) — separate Company CRUD spec.
- Department CRUD (`POST/PUT/DELETE /api/cms/company-departments`).
- Role CRUD (`POST/PUT/DELETE /api/auth/companies/{companyId}/roles`).
- Uploading a company logo or editing branding colors (`POST/PUT/DELETE /api/cms/company-brandings`) and live theme switching.
- Creating, editing, or deleting course reminder settings (`POST/PUT/DELETE /api/cms/course-reminder-settings`).
