# CMS account view

## Goal

An admin or authorized CMS user opens `/cms/users/:id` to view one account's profile details (`Afdeling`, `Email`, `Status`), filterable color-coded per-case progress cards matching Figma `Versie 3` (`219:2606`, `219:2620`, `219:2632`, `464:3474`), and an optional read-only `Rollen` section for admins with `ROLES: READ` — without ever exposing a nurse's individual answers.

## Context

- Detail screen navigated to from `/cms/users` (`Ga Naar Profiel`, `specs/features/24-cms-accounts-list/spec.md`) and from a company's accounts tab (`/cms/companies/:id`, `specs/features/27-cms-company-view/spec.md`).
- Visual reference: Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 80` (`219:2606`, `Alle Casussen`), `Frame 81` (`219:2620`, `Nog niet gestart`), `Frame 82` (`219:2632`, `Afgerond`), and `Frame 89` (`464:3474`, `Gestart`).
- Protected CMS route at `/cms/users/:id`, accessible only to authenticated CMS users with `USERS` read access (`hasUsersReadAccess(user)` in `src/services/authService.ts`):
  - `USERS: READ | WRITE` (or `general_admin` / `company_admin`) is required to open the screen.
  - Secondary data loads only when the signed-in user has matching read access (`WRITE` includes `READ`):
    - **Afdeling** header line: `USER_DEPARTMENTS: READ | WRITE` (`hasUserDepartmentsReadAccess(user)`).
    - **Case progress** (`Alle Casussen` / `Nog niet gestart` / `Gestart` / `Afgerond`): `USER_CASE_PROGRESS: READ | WRITE` (`hasUserCaseProgressReadAccess(user)`).
    - **Rollen** optional section below progress: `ROLES: READ | WRITE` (`hasRolesReadAccess(user)`).
- Live backend endpoints from `/api/docs/CMS/openapi.json` and `/api/docs/Auth/openapi.json` (all require Bearer token authentication via `apiRequest`):
  - `GET /api/cms/users/{id}` → `User` (`uuid`, `name_first`, `name_last`, `email`, `status`, `company_uuid`, optional `company`, `created_at`, `updated_at`, `email_verified_at`, `totp_enabled`).
  - `GET /api/cms/user-departments?user_uuid={id}` → `UserDepartment[] | null` (`user_uuid`, `department_uuid`, `created_at`, optional `department`).
  - `GET /api/cms/user-case-progress?user_uuid={id}` → `UserCaseProgress[] | null` (`user_uuid`, `case_uuid`, `status`: `NOT_STARTED` | `DOING` | `COMPLETED` | `EXTENDED` | `FAILED`, `started_at`, `completed_at`, `deadline`, `created_at`, `updated_at`, optional `case`, `current_question_uuid`, optional `current_question`).
  - `GET /api/auth/companies/{companyId}/users/{userId}/roles` → `Role[] | null` (`uuid`, `company_uuid`, `name`, `description`, `type`: `GENERAL_ADMIN` | `COMPANY_ADMIN` | `CUSTOM`, `is_default`, optional `permissions`, `created_at`, `updated_at`).
- Strict privacy rule from `specs/product.md`: supervisors and admins may **only** see a nurse's progress status (`Nog niet gestart`, `Gestart`, `Verlengd`, `Opnieuw proberen`, `Afgerond`) and optional dates — **never** individual answers, chosen options, or `current_question` / `current_question_uuid`.
- Follows the header convention from `specs/features/19-cms-module-list-view/spec.md` and `specs/features/20-cms-case-list/spec.md`: `AppHeader` displays `Account - <display name>` with single-line ellipsis truncation.
- Reuses `AppHeader`, `apiRequest`, `AuthContext`, `cmsUsersService`, and existing UMCG tokens in `src/theme/tokens.ts` and `src/styles/global.css`.

## Constraints

- Route URL is `/cms/users/:id` (supports optional `?progress=alle|niet-gestart|gestart|afgerond` query parameter).
- Full-width single-column CMS layout under `AppHeader` (`variant="cms"`, `activeSection="accounts"`) on the warm `#fff9f5` surface, matching Figma `219:2606`: clean open profile header on top, 4 large color-coded filter buttons (`Alle Casussen`, `Nog niet gestart`, `Gestart`, `Afgerond`), full-width color-bordered white case cards underneath, and an optional `Rollen` section below only when `hasRolesReadAccess(user)`.
- Accessibility refinement on Figma's `Alle Casussen` active button: use dark primary text (`#2b2118`) on the warm `#d9c8b9` active fill (instead of white text on light taupe) so contrast meets WCAG AA.
- Privacy boundary: never display `current_question`, `current_question_uuid`, question text, or nurse answer content anywhere on the screen.
- Read-focused screen: do not render dead edit/delete/assignment buttons (Account CRUD and role/department assignment are separate future specs).
- All interactive targets (back link, optional organization link, 4 progress filter buttons, and `Opnieuw proberen` buttons) are at least `40px` tall (`48px`–`56px` for the 4 progress filter buttons matching Figma).
- Responsive across desktop and mobile browsers (`900px` breakpoint) with zero horizontal overflow or layout jumps.
- Short, literal **Dutch** UI copy only; calm, neutral empty/error states; no unrequested animations, sounds, or auto-navigation.
- No new dependencies.

## Requirements

### Route guard & access control

- Register `/cms/users/:id` in `src/App.tsx`:
  - Unauthenticated users redirect to `/login` (or `/login/2fa` when a 2FA challenge is pending).
  - Authenticated users without CMS access redirect to `/menu`.
  - Authenticated CMS users without `hasUsersReadAccess(user)` redirect to `/cms`.
- If `GET /api/cms/users/{id}` returns `403`, show a calm literal notice (`"Je hebt geen toegang tot dit account."`) with a `Terug naar accounts` button navigating to `/cms/users`.
- If `GET /api/cms/users/{id}` returns `404`, show `"Dit account kon niet worden gevonden."` with a `Terug naar accounts` button navigating to `/cms/users`.

### Header & profile header block (Figma `219:2606`)

- Render `AppHeader` with `variant="cms"`, `title="Account - <display name>"` (single-line ellipsis truncation; falls back to `"Account"` while loading or on error), `activeSection="accounts"`, logo → `/cms`, `Modules` → `/cms/modules`, `Accounts` → `/cms/users`, `Instellingen` → `/leesinstellingen`, and immediate `Uitloggen` (plus `Organisaties` / `Organisatie` when wired by Spec 26).
- Above the account heading, render a `← Terug naar accounts` back button/link (`>= 44px` tall) navigating to `/cms/users`.
- Show one unified loading state (`role="status"`, `"Account laden"`) while fetching the core `GET /api/cms/users/{id}` record; on network/server error show an error alert (`role="alert"`, `"Dit account kan niet worden geladen."`) with an `"Opnieuw proberen"` button.
- Render the clean open profile header block directly on the page surface (matching Figma `219:2606`):
  - `<h1>` full display name (`"<name_first> <name_last>"`, fallback to `email` when both are blank/null, `32px` bold).
  - Compact vertical metadata stack underneath (`14px`):
    - **`Afdeling:`** comma-separated department names from `GET /api/cms/user-departments?user_uuid={id}` (shows `"Geen afdeling gekoppeld"` when empty; omitted cleanly if user lacks `USER_DEPARTMENTS: READ` or endpoint returns `403`).
    - **`Email:`** `account.email` (with neutral `" · Nog niet bevestigd"` suffix only when `email_verified_at === null`).
    - **`Status:`** literal Dutch status (`Actief`, `Inwerken`, `Verlengd`, or `Inactief`).
    - **`Organisatie:`** shown when `account.company?.name` is present and the signed-in user can access that company (`canAccessCompany(currentUser, account.company_uuid)`), rendered as a `<Link to="/cms/companies/:company_uuid">`.

### Case progress section (Figma `219:2606`, `219:2620`, `219:2632`, `464:3474`)

- Shown when `hasUserCaseProgressReadAccess(user)` is `true` (fetches `GET /api/cms/user-case-progress?user_uuid={id}` with race-safe cancellation; handles `403` or network error independently with a section `"Opnieuw proberen"` button without breaking the profile header).
- Render the 4 large color-coded filter buttons (`role="group"`, `aria-label="Filter casusvoortgang"`, `min-height: 52px`, `border-radius: 8px`, `3px` colored borders matching Figma):
  1. **`Alle Casussen`** — default active (`#d9c8b9` border; `#d9c8b9` fill with `#2b2118` text when active, white fill when inactive). Shows all progress items.
  2. **`Nog niet gestart`** — `#8d8c8c` grey border + grey filled dot icon (`aria-hidden="true"`). Shows `NOT_STARTED` items.
  3. **`Gestart`** — `#d97706` amber border + amber clock icon (`aria-hidden="true"`). Shows `DOING`, `EXTENDED`, and `FAILED` items so no started/in-progress case disappears.
  4. **`Afgerond`** — `#31862f` green border + green check-circle icon (`aria-hidden="true"`). Shows `COMPLETED` items.
- Highlight the currently active filter button clearly (`aria-pressed="true"`, subtle tinted fill matching its status color, and strong dark/readable text) and sync selection with optional `?progress=` URL param.
- Render matching progress items as stacked full-width white rounded cards (`border-radius: 8px`, `min-height: 101px`, `1px` colored border matching status):
  - `DOING` / `EXTENDED` / `FAILED`: `#d97706` amber border, amber clock icon + literal Dutch status (`"Gestart"`, `"Verlengd"`, or `"Opnieuw proberen"`).
  - `COMPLETED`: `#326330` green border, green check-circle icon + `"Afgerond"`.
  - `NOT_STARTED`: `#8d8c8c` grey border, grey dot icon + `"Nog niet gestart"`.
  - Top-left: Case title (`18px` SemiBold, `item.case?.name?.trim() || "Naamloze casus"`).
  - Top-right: Optional category pill badge (`Inwerken` / `Verdieping`, `#fff3df` background, `#a95a08` text, `999px` radius) — rendered **only** when a category value is available on the case.
  - Bottom-left: Status icon + Dutch status text, followed optionally by neutral muted dates (`Gestart op dd-mm-yyyy`, `Afgerond op dd-mm-yyyy`, `Deadline: dd-mm-yyyy`) when non-null.
- **Never** display `current_question`, `current_question_uuid`, question text, or nurse answers anywhere in the DOM.
- Calm empty states:
  - No progress records at all: `"Er is nog geen casusvoortgang voor dit account."`
  - Active filter matches zero items: `"Geen casussen gevonden voor dit filter."` with a `>= 44px` `"Toon alle casussen"` button.

### Optional `Rollen` section (for admins with `ROLES: READ`)

- Shown below the case progress section **only** when `hasRolesReadAccess(user)` is `true` (fetches `GET /api/auth/companies/{account.company_uuid}/users/{account.uuid}/roles` in parallel after `account` resolves, with independent `403`/error retry handling).
- Render `<section aria-labelledby="account-roles-heading">` with `<h2>` `"Rollen"` and reusable `CmsRolesList` displaying each assigned role as a clean white card:
  - Role name (`role.name`), Dutch type badge (`Algemeen beheerder` / `Organisatiebeheerder` / `Aangepaste rol`), optional `role.description`, and readable Dutch permission summary chips (or full-access summary for built-in admin roles).
- Calm empty state when no CMS roles are assigned: `"Dit account heeft geen beheerdersrollen (standaard verpleegkundige)."`

### ADHD/autism check

- **Small first step:** Opens immediately on the account's name, 3 key facts (`Afdeling`, `Email`, `Status`), and the 4 unmistakable color-coded progress buttons (`Alle Casussen` active by default).
- **No surprises:** Clicking a progress filter updates only the cards below in place with zero animations, sounds, or automatic navigation.
- **Still layout:** Header, back link, profile metadata, and 4 filter buttons keep fixed positions across filter changes.
- **Big targets:** Back link (`>= 44px`), 4 progress filter buttons (`>= 52px`), and retry buttons (`>= 44px`) all exceed the `40px` minimum.
- **Literal text & no guilt:** Concrete Dutch status labels (`Nog niet gestart`, `Gestart`, `Verlengd`, `Opnieuw proberen`, `Afgerond`, `Standaard verpleegkundige`) with zero blame wording.
- **Safe data & privacy:** Strictly read-only view; nurse question/answer progress details are stripped before rendering and never displayed.

## Acceptance Criteria

- [ ] Navigating to `/cms/users/:id` as a CMS user with `USERS` read access renders `AppHeader` (`title="Account - <display name>"`, truncated with ellipsis, `activeSection="accounts"`) and loads the account via `GET /api/cms/users/{id}`.
- [ ] Unauthenticated users redirect to `/login` (or `/login/2fa`), nurses redirect to `/menu`, and CMS users without `USERS` read access redirect to `/cms`.
- [ ] `404` renders `"Dit account kon niet worden gevonden."` and `403` renders `"Je hebt geen toegang tot dit account."` with `Terug naar accounts`; other errors show an alert with `"Opnieuw proberen"`.
- [ ] Open profile header displays full name (or email fallback), `Afdeling` (loaded from `GET /api/cms/user-departments?user_uuid={id}`, gracefully omitted on `403`), `Email` (with neutral unverified note when `email_verified_at` is `null`), `Status` (`Actief` / `Inwerken` / `Verlengd` / `Inactief`), and conditional clickable `Organisatie` link when permitted.
- [ ] When `hasUserCaseProgressReadAccess(user)` is `true`, renders the 4 color-coded filter buttons (`Alle Casussen`, `Nog niet gestart`, `Gestart`, `Afgerond`) synced with `?progress=` and full-width color-bordered case progress cards matching Figma (`#8d8c8c` grey, `#d97706` amber, `#326330` green) with status icons, optional category badge, and optional dates.
- [ ] Clicking `Gestart` includes `DOING`, `EXTENDED`, and `FAILED` progress records (each showing its exact Dutch status label); `current_question`, `current_question_uuid`, and nurse answers never appear in the DOM.
- [ ] When `hasRolesReadAccess(user)` is `true`, renders the optional `Rollen` section below progress using `GET /api/auth/companies/{companyId}/users/{userId}/roles` with Dutch type badges, descriptions, permission summaries, and calm empty state; hidden when user lacks `ROLES: READ`.
- [ ] Secondary section errors (`403` / network) remain isolated to their own section with a section retry button and never break the profile header.
- [ ] No unimplemented edit, delete, or assignment buttons are rendered on the view screen.
- [ ] All interactive targets are at least `40px` tall, and desktop/mobile layouts (`900px` breakpoint) render without horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover account detail services, privacy-safe progress mapping (verifying `current_question` is stripped), all 4 progress filters, color-coded status icons/borders, optional `Rollen` section gating, `404`/`403`/section error isolation, and RBAC route guard.

## Out of Scope

- Editing or deleting the account (`/cms/users/:id/bewerken`, `PUT/DELETE /api/cms/users/{id}`) — separate Account CRUD spec.
- Adding or removing department memberships (`POST/DELETE /api/cms/user-departments`).
- Assigning or removing roles (`POST/DELETE /api/auth/companies/{companyId}/users/{userId}/roles`).
- Editing, extending, or resetting case progress (`POST/PUT/DELETE /api/cms/user-case-progress`).
- Password reset, verification email resend, or 2FA management from the CMS.
- Displaying a nurse's individual answers or current question inside a case.
