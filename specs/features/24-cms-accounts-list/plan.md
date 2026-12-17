# CMS accounts list — Plan

Source: [spec.md](./spec.md)

Replace the `/cms/users` placeholder with `CmsUsersScreen`, a calm card-based overview matching Figma `Versie 3` (`489:4073` & `493:5035`) with `Actief` / `Inactief` status pills (keeping onboarding nurses visible under `Actief`), `Zoek Account...`, optional multi-organization/department dropdowns, department labels on each card, and `Ga Naar Profiel` links to `/cms/users/:id`.

## Technical context

- **Stack:** React 19, TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + React Testing Library (`__tests__/`).
- **No new dependencies.**
- **Visual target:** Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 91` (`489:4073`) and `Frame 92` (`493:5035`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Accounts"`, `activeSection="accounts"`).
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`).
  - `src/services/authService.ts` (`AuthUser`, `UserStatus`, `PermissionResource`, `hasCmsAccess`, `hasResourceWriteAccess`).
  - `src/services/moduleService.ts` (`CmsDepartmentDto`, `getDepartments`, `getDepartmentDisplayName`, `isForbiddenError`).
  - `src/styles/global.css` (existing UMCG tokens, `.modules-shell`, `.modules-page`, `.modules-loading`, `.modules-error`, `.modules-search-input`, `.modules-action-button*`, `.spinner`).
- **Live API contract (`/api/docs/CMS/openapi.json` & `/api/docs/Auth/openapi.json`):**
  - `GET /api/cms/users` (optional query params `company_uuid`, `department_uuid`) → `User[] | null` (`uuid`, `name_first`, `name_last`, `email`, `status`, `company_uuid`, optional `company`, `created_at`, `updated_at`, `email_verified_at`, `totp_enabled`).
  - `GET /api/cms/user-departments` → `UserDepartment[] | null` (`user_uuid`, `department_uuid`, `created_at`, optional `department`), used to show each account's department name(s) on its card (swallow `403` gracefully).
  - `GET /api/cms/company-departments` (optional `company_uuid`) → `CompanyDepartment[] | null` (swallow `403` gracefully).
  - `GET /api/cms/companies` → `Company[] | null` (`general_admin` only; swallow `403` gracefully).
- **Constraints:**
  - Keep `src/screens/CmsScreen.tsx` untouched so existing `__tests__/CmsScreen.test.tsx` continues to pass.
  - Do not render create, edit, or delete buttons on the list screen, and do not add `/cms/users/:id` (Spec 25) or CRUD routes to `src/App.tsx`.
  - Keep `Actief` / `Inactief` filtering client-side over `GET /api/cms/users` so `Actief` includes `ACTIVE`, `ONBOARDING`, and `ONBOARDING_EXTENDED` while switching pills is instant.
  - Guard all `useEffect` async fetches with a `cancelled` flag so stale responses never overwrite newer state.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Opens directly on `Actief` accounts with a simple 2-pill toggle, one search input (`Zoek Account...`), and one `Ga Naar Profiel` button per card.
  - **No surprises:** Switching pills or searching updates only the card list in place; no animations, sounds, or automatic navigation; onboarding nurses stay visible under `Actief`.
  - **Still layout:** Same `AppHeader` across loading/error/ready states; toolbar and card geometry stay steady and collapse cleanly on `< 700px`.
  - **Big targets:** Pills (`>= 40px`), search input (`>= 44px`), dropdowns (`>= 44px`), and `Ga Naar Profiel` links (`48px`).
  - **Literal text & no guilt:** Short Dutch labels (`Actief`, `Inwerken`, `Verlengd`, `Inactief`, `E-mail niet bevestigd`, `Ga Naar Profiel`) and calm empty/error states.
  - **Safe data:** Read-only overview with zero destructive actions on the list screen.

## Target structure

- **Change:** `src/services/authService.ts` — extend `PermissionResource` with `'ASSETS' | 'COMPANY_BRANDING' | 'COURSE_REMINDERS'`, add shared `hasResourceReadAccess` (`WRITE` includes `READ`), and export RBAC helpers used across Specs 24–27 (`isGeneralAdmin`, `hasUsersReadAccess`, `hasDepartmentsReadAccess`, `hasUserDepartmentsReadAccess`, `hasUserCaseProgressReadAccess`, `hasRolesReadAccess`, `hasCompanyBrandingReadAccess`, `hasCourseRemindersReadAccess`, `canAccessAnyCompanyView`, `canAccessCompany`).
- **Change:** `src/services/moduleService.ts` — add optional `companyUuid?: string` query param to `getDepartments(token?: string, companyUuid?: string)` so department listing is reused without duplicating the endpoint.
- **Add:** `src/services/cmsCompaniesService.ts` — export `CmsCompanyDto` and `getCmsCompanies(token?: string)` (reused and extended by Specs 26 & 27).
- **Add:** `src/utils/cmsCompanies.ts` — export `UNNAMED_COMPANY_LABEL` (`'Naamloze organisatie'`) and `getCompanyDisplayName` (reused and extended by Specs 26 & 27).
- **Add:** `src/services/cmsUsersService.ts` — export `CmsUserDto`, `CmsUserDepartmentDto`, `CmsUserListFilters`, `getCmsUsers(filters, token?)`, and `getCmsUserDepartments(userId?, token?)`.
- **Add:** `src/utils/cmsUsers.ts` — export `AccountStatusTab` (`'active' | 'inactive'`), `parseAccountStatusTabParam`, `isAccountInActiveTab`, `getUserDisplayName`, `getUserStatusLabel`, `getUserStatusTone`, `groupDepartmentNamesByUser`, `hasMultipleCompanies`, and `filterCmsUsers`.
- **Add:** `src/components/CmsUserCard.tsx` — reusable Figma-style account card (`#d9c8b9` border, `8px` radius, left name/email/department + status icon, vertical divider, right `48px` `#b54708` `Ga Naar Profiel` `<Link>`), reused in Spec 24 and Spec 27.
- **Add:** `src/screens/CmsUsersScreen.tsx` — `/cms/users` screen with `AppHeader`, `Accounts` heading, `Actief` / `Inactief` pills, optional `Organisatie` / `Afdeling` dropdowns, `Zoek Account...` input, URL param sync, loading/error/empty states, and `CmsUserCard` list.
- **Change:** `src/App.tsx` — guard `/cms/users` with `hasUsersReadAccess(user)` (fallback `/cms`) and mount `<CmsUsersScreen />`.
- **Change:** `src/styles/global.css` — add `.cms-card-list`, `.cms-entity-card*` (Figma `489:4073` card, vertical divider, `48px` orange CTA button, responsive stacking at `<= 700px`), `.cms-account-pill*`, `.cms-filter-select`, and `.cms-account-status*` styles aligned to UMCG tokens.
- **Add:** `__tests__/cmsUsersService.test.ts` — unit tests for `cmsUsersService`, `cmsUsers` utils, `getCmsCompanies`, `getDepartments(token, companyUuid)`, and new `authService` RBAC helpers.
- **Add:** `__tests__/CmsUsersScreen.test.tsx` — component tests for route guard, loading/error retry, card rendering, fallback name, department mapping + `403` fallback, `Actief` (including `ONBOARDING` / `ONBOARDING_EXTENDED`) vs. `Inactief` pills, search, dropdowns, URL param sync, empty states + `"Filters wissen"`, and `Ga Naar Profiel` links.

## Implementation details

### 1. RBAC helpers (`src/services/authService.ts`)

- Extend `PermissionResource` with `'ASSETS' | 'COMPANY_BRANDING' | 'COURSE_REMINDERS'`.
- Add private `hasResourceReadAccess(user, resource)` returning `true` when `user.general_admin || user.company_admin`, or `user.permissions?.some((p) => p.resource === resource && (p.access === 'READ' || p.access === 'WRITE'))`.
- Export `isGeneralAdmin`, `hasUsersReadAccess`, `hasDepartmentsReadAccess`, `hasUserDepartmentsReadAccess`, `hasUserCaseProgressReadAccess`, `hasRolesReadAccess`, `hasCompanyBrandingReadAccess`, `hasCourseRemindersReadAccess`, `canAccessAnyCompanyView`, and `canAccessCompany`.

### 2. Services (`src/services/cmsUsersService.ts`, `src/services/cmsCompaniesService.ts`, `src/services/moduleService.ts`)

- `getDepartments(token?, companyUuid?)`: appends `?company_uuid=${encodeURIComponent(companyUuid)}` when provided.
- `getCmsCompanies(token?)`: `GET /api/cms/companies`, normalizes `null` to `[]`.
- `getCmsUsers(filters: { companyUuid?: string; departmentUuid?: string }, token?)`: `GET /api/cms/users` with optional `company_uuid` and `department_uuid` params, normalizes `null` to `[]`.
- `getCmsUserDepartments(userId?: string, token?)`: `GET /api/cms/user-departments` (with `?user_uuid=` when `userId` is passed), normalizes `null` to `[]`.

### 3. Pure helpers (`src/utils/cmsUsers.ts`)

- `isAccountInActiveTab(status: UserStatus): boolean` → `status !== 'INACTIVE'` (`ACTIVE`, `ONBOARDING`, `ONBOARDING_EXTENDED` all appear under `Actief`).
- `parseAccountStatusTabParam(value: string | null): AccountStatusTab` → `'inactive'` for `'inactief' | 'inactive'`, otherwise `'active'`.
- `getUserDisplayName(user)`: trimmed `[name_first, name_last].filter(Boolean).join(' ')` or `user.email`.
- `getUserStatusLabel(status)`: `ACTIVE` → `'Actief'`, `ONBOARDING` → `'Inwerken'`, `ONBOARDING_EXTENDED` → `'Verlengd'`, `INACTIVE` → `'Inactief'`.
- `groupDepartmentNamesByUser(memberships: CmsUserDepartmentDto[]): Map<string, string[]>`: maps each `user_uuid` to deduplicated trimmed department names so card rendering does `O(1)` lookups without nested loops.
- `filterCmsUsers(users, tab, query, departmentNamesByUser, includeCompanyName)`: filters by `Actief` vs `Inactief` and case-insensitive match on display name, `email`, department names, and (when `includeCompanyName`) `company?.name`.

### 4. Card & Screen (`src/components/CmsUserCard.tsx`, `src/screens/CmsUsersScreen.tsx`)

- `CmsUserCard` props: `user`, `departmentNames`, `showCompany`. Renders `<article className="cms-entity-card">` with left column (name, optional email, bottom row with department names, optional company name, inline SVG status icon + Dutch status label, optional `"E-mail niet bevestigd"`), vertical divider, and right `<Link to={`/cms/users/${user.uuid}`} className="cms-entity-card-cta">Ga Naar Profiel</Link>`.
- `CmsUsersScreen` derives `statusTab`, `companyUuid` (ignored for non-`general_admin`), and `departmentUuid` directly from `useSearchParams()` (no duplicate `useState`), fetches metadata + users with `cancelled` flags, and resets incompatible `department` when `company` changes.

## Implementation order

1. Extend `src/services/authService.ts` and `src/services/moduleService.ts`.
2. Add `src/services/cmsCompaniesService.ts` and `src/utils/cmsCompanies.ts`.
3. Add `src/services/cmsUsersService.ts` and `src/utils/cmsUsers.ts`.
4. Add `src/components/CmsUserCard.tsx` and `.cms-entity-card*` / `.cms-account-pill*` CSS rules in `src/styles/global.css`.
5. Build `src/screens/CmsUsersScreen.tsx` and wire `/cms/users` in `src/App.tsx`.
6. Add unit and component tests in `__tests__/` and run verification commands.

## Out of scope

- Account create, edit, or delete flows (`/cms/users/nieuw`, `/cms/users/:id/bewerken`, `POST/PUT/DELETE /api/cms/users`).
- Account detail view (`/cms/users/:id` — Spec 25).
- Extending `AppHeader` with `Organisaties` (Spec 26).
- Inline role/department assignment, bulk actions, CSV export, or server-side pagination.
- Showing a nurse's case answers anywhere in the CMS.
