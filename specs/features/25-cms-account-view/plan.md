# CMS account view — Plan

Source: [spec.md](./spec.md)

Add the `/cms/users/:id` detail screen (`CmsUserDetailScreen`) matching Figma `Versie 3` (`219:2606`, `219:2620`, `219:2632`, `464:3474`): open profile header (`Afdeling`, `Email`, `Status`), 4 large color-coded progress filter buttons (`Alle Casussen`, `Nog niet gestart`, `Gestart`, `Afgerond`), full-width color-bordered privacy-safe case progress cards, and an optional read-only `Rollen` section for admins with `ROLES: READ`.

## Technical context

- **Stack:** React 19, TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + React Testing Library (`__tests__/`).
- **No new dependencies.**
- **Visual target:** Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 80` (`219:2606`), `Frame 81` (`219:2620`), `Frame 82` (`219:2632`), `Frame 89` (`464:3474`).
- **Depends on Spec 24 (`24-cms-accounts-list`) artifacts:**
  - `src/services/authService.ts` (`hasUsersReadAccess`, `hasUserDepartmentsReadAccess`, `hasUserCaseProgressReadAccess`, `hasRolesReadAccess`, `canAccessCompany`).
  - `src/services/cmsUsersService.ts` (`CmsUserDto`, `CmsUserDepartmentDto`, `getCmsUserDepartments`).
  - `src/utils/cmsUsers.ts` (`getUserDisplayName`, `getUserStatusLabel`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Account - <name>"` with ellipsis truncation, `activeSection="accounts"`).
  - `src/context/AuthContext.tsx` (`useAuth()`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`).
  - `src/services/coursesService.ts` (`CaseProgressStatus`).
  - `src/services/moduleService.ts` (`getDepartmentDisplayName`, `isForbiddenError`).
  - `src/services/cmsCasesService.ts` (`isNotFoundError`).
  - `src/utils/cmsCases.ts` (`formatCaseCategory`).
- **Live API contract (`/api/docs/CMS/openapi.json` & `/api/docs/Auth/openapi.json`):**
  - `GET /api/cms/users/{id}` → `User` (`403` / `404` handled with dedicated Dutch notices).
  - `GET /api/cms/user-departments?user_uuid={id}` → `UserDepartment[] | null`.
  - `GET /api/cms/user-case-progress?user_uuid={id}` → `UserCaseProgress[] | null` (`user_uuid`, `case_uuid`, `status`, `started_at`, `completed_at`, `deadline`, optional `case`, `current_question_uuid`, optional `current_question` — strip/ignore the latter two so they can never leak into UI).
  - `GET /api/auth/companies/{companyId}/users/{userId}/roles` → `Role[] | null`.
- **Constraints:**
  - Strict privacy rule (`specs/product.md`): strip `current_question` and `current_question_uuid` at the pure mapping boundary (`mapUserCaseProgressToSummary`) so JSX never receives them.
  - WCAG AA contrast refinement on Figma's `Alle Casussen` active button: dark primary text (`#2b2118`) on `#d9c8b9` fill.
  - Read-focused screen: no create/edit/delete or role/department assignment controls.
  - Guard all `useEffect` fetches with `cancelled` flags; isolate secondary section errors (`403`/network) so the profile header always renders cleanly.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Clean open header (`Afdeling`, `Email`, `Status`) + 4 large color-coded progress buttons (`Alle Casussen` default).
  - **No surprises:** Clicking a progress filter updates only the cards below in place; zero animations, sounds, or auto-navigation.
  - **Still layout:** Header, back link, profile metadata, and 4 filter buttons keep fixed positions across filter switches.
  - **Big targets:** Back link (`>= 44px`), 4 progress filter buttons (`>= 52px`), retry buttons (`>= 44px`).
  - **Literal text & no guilt:** Calm Dutch status labels and neutral empty states (`Standaard verpleegkundige`, `Nog niet bevestigd`).
  - **Safe data & privacy:** Strictly read-only view; zero nurse question/answer details rendered.

## Target structure

- **Add:** `src/utils/cmsFormatting.ts` — shared `formatDutchDate(iso)` (`dd-mm-yyyy` or `'Datum onbekend'`), `formatRoleTypeLabel`, and `formatRolePermissionsSummary` (reused by Specs 25 & 27).
- **Add:** `src/services/cmsRolesService.ts` — export `CmsRoleType`, `CmsRolePermissionItem`, `CmsRoleDto`, and `getCmsUserRoles(companyId, userId, token?)` (extended in Spec 27 with `getCmsCompanyRoles`).
- **Change:** `src/services/cmsUsersService.ts` — add `CmsUserCaseProgressDto`, `getCmsUserById(userId, token?)`, and `getCmsUserCaseProgress(userId, token?)`.
- **Change:** `src/utils/cmsUsers.ts` — add `UserProgressFilter` (`'all' | 'not_started' | 'in_progress' | 'completed'`), `USER_PROGRESS_FILTER_OPTIONS`, `UserCaseProgressSummaryItem` (omitting `current_question` & `current_question_uuid`), `mapUserCaseProgressToSummary`, `getCaseProgressLabel`, `getCaseProgressTone`, `isInProgressCaseStatus`, `filterCaseProgress`, and `parseProgressFilterParam`.
- **Add:** `src/components/CmsRolesList.tsx` — reusable white-card roles list (`#d9c8b9` border, `8px` radius, role name, Dutch type badge, optional `"Standaardrol bij registratie"` badge, description, Dutch permission chips, calm empty/error retry states), reused by Specs 25 & 27.
- **Add:** `src/components/CmsUserProgressSection.tsx` — Figma `219:2606` case progress section: 4 large color-bordered filter buttons with inline SVG icons (`Alle Casussen`, `Nog niet gestart`, `Gestart`, `Afgerond`), full-width color-bordered white case progress cards (`#8d8c8c` / `#d97706` / `#326330`), optional `Inwerken`/`Verdieping` pill badge, optional muted dates, empty states (`"Toon alle casussen"`), and per-section error retry.
- **Add:** `src/screens/CmsUserDetailScreen.tsx` — `/cms/users/:id` screen with `AppHeader`, `← Terug naar accounts` back link, open profile header block (`<h1>` name, `Afdeling`, `Email`, `Status`, conditional `Organisatie` link), `CmsUserProgressSection` (when `hasUserCaseProgressReadAccess`), and optional `Rollen` section using `CmsRolesList` (when `hasRolesReadAccess`).
- **Change:** `src/App.tsx` — register `/cms/users/:id` guarded by `hasUsersReadAccess(user)` (fallback `/cms`).
- **Change:** `src/styles/global.css` — add `.cms-detail-back-link`, `.cms-profile-header*`, `.cms-progress-filters`, `.cms-progress-filter-btn*` (`3px` colored borders matching `#d9c8b9` / `#8d8c8c` / `#d97706` / `#31862f`), `.cms-progress-card*` (`1px` colored borders matching `#8d8c8c` / `#d97706` / `#326330`, `min-height: 101px`), `.cms-category-pill`, and `.cms-roles-section*` / `.cms-permission-chip` styles with `@media (max-width: 900px)` responsiveness.
- **Add:** `__tests__/cmsFormatting.test.ts` — unit tests for `formatDutchDate`, `formatRoleTypeLabel`, `formatRolePermissionsSummary`, and `mapUserCaseProgressToSummary` / `filterCaseProgress` (verifying `current_question` is stripped).
- **Add:** `__tests__/CmsUserDetailScreen.test.tsx` — component tests for route guard, `404`/`403`/error retry, open profile header + department list + `403` department fallback + conditional organization link, 4 color-coded progress filter buttons + `?progress=` sync, privacy guarantee (asserting `current_question` text/UUID never renders), optional `Rollen` section visibility/content, and isolated section error retries.

## Implementation details

### 1. Shared formatting (`src/utils/cmsFormatting.ts`)

- `formatDutchDate(value?: string | null): string`: `dd-mm-yyyy` or `'Datum onbekend'`.
- `formatRoleTypeLabel(type)`: `GENERAL_ADMIN` → `'Algemeen beheerder'`, `COMPANY_ADMIN` → `'Organisatiebeheerder'`, `CUSTOM` → `'Aangepaste rol'`.
- `formatRolePermissionsSummary(role)`: maps built-in roles to full-access labels and `CUSTOM` permissions to literal Dutch strings (`Modules (Bewerken)`, `Accounts (Alleen lezen)`, etc.).

### 2. Privacy-safe progress mapping (`src/utils/cmsUsers.ts`)

- `UserCaseProgressSummaryItem`: `{ caseUuid, caseTitle, categoryLabel, status, startedAt, completedAt, deadline }` — intentionally excludes `current_question` and `current_question_uuid`.
- Filter buckets matching Figma + `ModuleOverviewScreen`: `'all'` (all), `'not_started'` (`NOT_STARTED`), `'in_progress'` (`DOING | EXTENDED | FAILED`), `'completed'` (`COMPLETED`).
- Tone mapping for card borders & icons: `'not_started'` (`#8d8c8c` grey dot), `'in_progress'` (`#d97706` amber clock), `'completed'` (`#326330` green check-circle).

### 3. Secondary data loading (`src/screens/CmsUserDetailScreen.tsx`)

- Fetch `getCmsUserById(id, token)` first (with `cancelled` guard).
- Once `account` resolves, launch independent `useEffect` / loaders only for permitted endpoints:
  - `hasUserDepartmentsReadAccess(user)` → `getCmsUserDepartments(account.uuid, token)` (gracefully omitted on `403`).
  - `hasUserCaseProgressReadAccess(user)` → `getCmsUserCaseProgress(account.uuid, token)` (own loading/error retry state).
  - `hasRolesReadAccess(user)` → `getCmsUserRoles(account.company_uuid, account.uuid, token)` (own loading/error retry state).
- Sync progress filter with `?progress=alle|niet-gestart|gestart|afgerond` via `useSearchParams()`.

## Implementation order

1. Create `src/utils/cmsFormatting.ts` and `src/services/cmsRolesService.ts`.
2. Extend `src/services/cmsUsersService.ts` and `src/utils/cmsUsers.ts`.
3. Create `src/components/CmsRolesList.tsx` and `src/components/CmsUserProgressSection.tsx`.
4. Add Figma-aligned `.cms-profile-header*`, `.cms-progress-*`, and `.cms-roles-*` CSS rules in `src/styles/global.css`.
5. Create `src/screens/CmsUserDetailScreen.tsx` and register `/cms/users/:id` in `src/App.tsx`.
6. Add unit and component tests in `__tests__/` and run verification commands.

## Out of scope

- Editing or deleting the account (`PUT/DELETE /api/cms/users/{id}`).
- Assigning/removing departments (`POST/DELETE /api/cms/user-departments`) or roles (`POST/DELETE /api/auth/companies/{companyId}/users/{userId}/roles`).
- Editing or resetting case progress (`POST/PUT/DELETE /api/cms/user-case-progress`).
- Password reset, verification email resend, or 2FA management.
- Displaying a nurse's individual answers or `current_question`.
