# CMS accounts list — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Do not edit or delete `src/screens/CmsScreen.tsx` or existing `data-testid` attributes.
- Do not add create, edit, or delete buttons on `/cms/users`, and do not add `/cms/users/:id` or CRUD routes in `src/App.tsx`.
- Keep `ONBOARDING` and `ONBOARDING_EXTENDED` accounts visible under the `Actief` pill (never hide onboarding nurses).
- Do not add animations, sounds, or automatic navigation.

## RBAC & services

- [x] Extend `PermissionResource` in `src/services/authService.ts` with `'ASSETS' | 'COMPANY_BRANDING' | 'COURSE_REMINDERS'` and add `hasResourceReadAccess` (`WRITE` includes `READ`) plus exported helpers (`isGeneralAdmin`, `hasUsersReadAccess`, `hasDepartmentsReadAccess`, `hasUserDepartmentsReadAccess`, `hasUserCaseProgressReadAccess`, `hasRolesReadAccess`, `hasCompanyBrandingReadAccess`, `hasCourseRemindersReadAccess`, `canAccessAnyCompanyView`, `canAccessCompany`).
- [x] Extend `getDepartments(token?, companyUuid?)` in `src/services/moduleService.ts` to pass `?company_uuid=` when provided.
- [x] Create `src/services/cmsCompaniesService.ts` exporting `CmsCompanyDto` and `getCmsCompanies(token?)` (normalizing `null` to `[]`).
- [x] Create `src/utils/cmsCompanies.ts` exporting `UNNAMED_COMPANY_LABEL` (`'Naamloze organisatie'`) and `getCompanyDisplayName`.
- [x] Create `src/services/cmsUsersService.ts` exporting `CmsUserDto`, `CmsUserDepartmentDto`, `CmsUserListFilters`, `getCmsUsers(filters, token?)` (normalizing `null` to `[]`), and `getCmsUserDepartments(userId?, token?)` (normalizing `null` to `[]`).
- [x] Create `src/utils/cmsUsers.ts` exporting `AccountStatusTab`, `parseAccountStatusTabParam`, `isAccountInActiveTab`, `getUserDisplayName`, `getUserStatusLabel`, `getUserStatusTone`, `groupDepartmentNamesByUser`, `hasMultipleCompanies`, and `filterCmsUsers`.

## Account card & styles

- [x] Create `src/components/CmsUserCard.tsx` matching Figma `489:4073` / `493:5035`: white bordered card (`#d9c8b9`, `8px` radius), left name (email fallback), email, department name(s), conditional company name, inline SVG status icon + Dutch status label (`Actief`, `Inwerken`, `Verlengd`, `Inactief`), neutral `"E-mail niet bevestigd"` label when unverified, vertical divider, and right `48px` orange `<Link>` button **`Ga Naar Profiel`** (`/cms/users/:uuid`).
- [x] Add `.cms-card-list`, `.cms-entity-card*`, `.cms-account-pill*`, `.cms-filter-select`, and `.cms-account-status*` styles in `src/styles/global.css` with `@media (max-width: 900px)` and `@media (max-width: 700px)` rules so vertical dividers collapse cleanly and all targets stay `>= 40px` (`44px`–`48px`) without horizontal overflow.

## Accounts list screen & routing

- [x] Create `src/screens/CmsUsersScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Accounts"`, `activeSection="accounts"`) identically across loading, error, and ready states.
- [x] Implement the Figma toolbar: `<h1>` `"Accounts"`, left `Actief` / `Inactief` pills + optional `Organisatie` (`general_admin` with > 1 company) and `Afdeling` (> 1 department) dropdowns synced with URL params (`?status=`, `?company=`, `?department=`), and right `Zoek Account...` search input.
- [x] Fetch accounts via `getCmsUsers` and optional metadata (`getCmsUserDepartments`, `getDepartments`, `getCmsCompanies` for `general_admin`, swallowing `403` gracefully) with race-safe `cancelled` guards in `useEffect`.
- [x] Implement `"Accounts laden"` loading state, `"De accounts kunnen niet worden geladen."` error alert with `"Opnieuw proberen"`, and calm empty states (`"Er zijn nog geen accounts."`, `"Geen accounts gevonden."` with `"Filters wissen"`).
- [x] Update `/cms/users` in `src/App.tsx` to require `hasUsersReadAccess(user)` (fallback `/cms`) and render `<CmsUsersScreen />`.

## Tests

- [x] Create `__tests__/cmsUsersService.test.ts` covering `getCmsUsers`, `getCmsUserDepartments`, `getCmsCompanies`, `getDepartments` with `companyUuid`, `groupDepartmentNamesByUser`, `isAccountInActiveTab`, `filterCmsUsers`, and new `authService` RBAC helpers (cleaning up mocks after each test).
- [x] Create `__tests__/CmsUsersScreen.test.tsx` covering RBAC route guard (unauthenticated, nurse, CMS without `USERS`, `USERS: READ`, `company_admin`, `general_admin`), loading/error retry, Figma card rendering, fallback name, department labels + `403` fallback, `Actief` (including `ONBOARDING` & `ONBOARDING_EXTENDED`) vs. `Inactief` pills, live search, dropdowns + URL sync, empty states + `"Filters wissen"`, and `Ga Naar Profiel` links.

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Confirm code follows React & TypeScript best practices and `AGENTS.md` conventions (layer separation, reuse without duplication, race-safe async `useEffect`, no unsafe `as` casts, concise English comments).
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify ADHD/autism rules: small first step (`Actief` default + 2 pills + search + `Ga Naar Profiel`), no animations/sounds/auto-navigation, still layout across states and breakpoints, all interactive targets `>= 40px` (`48px` CTA), literal calm Dutch labels, and read-only safety.
