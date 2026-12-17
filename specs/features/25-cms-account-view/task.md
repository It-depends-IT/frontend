# CMS account view — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Never display `current_question`, `current_question_uuid`, question text, or individual nurse answers anywhere in the UI.
- Do not render edit, delete, or role/department assignment buttons on `/cms/users/:id`.
- Keep `Alle Casussen` active button text readable (`#2b2118` on `#d9c8b9` for WCAG AA contrast).
- Do not add animations, sounds, or automatic navigation.

## Shared formatting, roles & user detail services

- [x] Create `src/utils/cmsFormatting.ts` exporting `formatDutchDate` (`dd-mm-yyyy` or `'Datum onbekend'`), `formatRoleTypeLabel`, and `formatRolePermissionsSummary`.
- [x] Create `src/services/cmsRolesService.ts` exporting `CmsRoleType`, `CmsRolePermissionItem`, `CmsRoleDto`, and `getCmsUserRoles(companyId, userId, token?)` (normalizing `null` to `[]`).
- [x] Extend `src/services/cmsUsersService.ts` with `CmsUserCaseProgressDto`, `getCmsUserById(userId, token?)`, and `getCmsUserCaseProgress(userId, token?)` (normalizing `null` to `[]`).
- [x] Extend `src/utils/cmsUsers.ts` with `UserProgressFilter`, `USER_PROGRESS_FILTER_OPTIONS`, `UserCaseProgressSummaryItem` (omitting `current_question` and `current_question_uuid`), `mapUserCaseProgressToSummary`, `getCaseProgressLabel`, `getCaseProgressTone`, `isInProgressCaseStatus`, `filterCaseProgress`, and `parseProgressFilterParam`.

## Progress, roles components & styles

- [x] Create `src/components/CmsRolesList.tsx` rendering white bordered role cards (`#d9c8b9` border, `8px` radius) with role name, Dutch type badge, optional `"Standaardrol bij registratie"` badge, description, readable Dutch permission chips, and calm empty/error retry states.
- [x] Create `src/components/CmsUserProgressSection.tsx` matching Figma `219:2606`: 4 large color-bordered filter buttons (`Alle Casussen`, `Nog niet gestart`, `Gestart`, `Afgerond`, `>= 52px` tall) with inline SVG icons, full-width color-bordered white case cards (`#8d8c8c` / `#d97706` / `#326330`), optional `Inwerken`/`Verdieping` pill badge, optional muted dates, calm empty states (`"Toon alle casussen"`), and per-section error retry.
- [x] Add `.cms-detail-back-link`, `.cms-profile-header*`, `.cms-progress-filters`, `.cms-progress-filter-btn*`, `.cms-progress-card*`, `.cms-category-pill`, and `.cms-roles-*` CSS rules in `src/styles/global.css` with `@media (max-width: 900px)` responsiveness.

## Account detail screen & routing

- [x] Create `src/screens/CmsUserDetailScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Account - <display name>"` with ellipsis truncation, `activeSection="accounts"`) and `← Terug naar accounts` (`/cms/users`).
- [x] Load `getCmsUserById` with race-safe cancellation; render `"Account laden"`, `404` (`"Dit account kon niet worden gevonden."`), `403` (`"Je hebt geen toegang tot dit account."`), and generic error with `"Opnieuw proberen"`.
- [x] Render the clean open profile header block (`<h1>` full name or email fallback, `Afdeling:` from `getCmsUserDepartments` omitted on `403`, `Email:` with neutral unverified note when `email_verified_at === null`, `Status:`, and conditional clickable `Organisatie:` link when `canAccessCompany`).
- [x] Mount `CmsUserProgressSection` when `hasUserCaseProgressReadAccess(user)` (synced with `?progress=`) and optional `Rollen` section (`CmsRolesList`) below when `hasRolesReadAccess(user)`, each with isolated `403`/error retry handling.
- [x] Register `/cms/users/:id` in `src/App.tsx` guarded by `hasUsersReadAccess(user)` (fallback `/cms`).

## Tests

- [x] Create `__tests__/cmsFormatting.test.ts` covering `formatDutchDate`, `formatRoleTypeLabel`, `formatRolePermissionsSummary`, and `mapUserCaseProgressToSummary` / `filterCaseProgress` (asserting `current_question` fields are never carried over).
- [x] Create `__tests__/CmsUserDetailScreen.test.tsx` covering RBAC route guard, `404`/`403`/error retry states, open profile header + department list + `403` fallback + conditional organization link, all 4 progress filter buttons + `?progress=` sync, privacy guarantee (asserting `current_question` text/UUID never appears in DOM), optional `Rollen` section gating, and isolated per-section error retry (cleaning up mocks after each test).

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Confirm code follows React & TypeScript best practices and `AGENTS.md` conventions (layer separation, reuse without duplication, race-safe async `useEffect`, no unsafe `as` casts, concise English comments).
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify ADHD/autism & privacy rules: open profile header + 4 clear color-coded filter buttons (`Alle Casussen` default), WCAG AA contrast on active buttons, no animations/sounds/auto-navigation, still layout across filter changes, all interactive targets `>= 40px` (`52px` filter buttons), literal calm Dutch labels, and zero nurse question/answer details rendered.
