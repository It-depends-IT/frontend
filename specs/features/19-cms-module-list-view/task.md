# CMS module list view — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Do not edit `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, or existing `data-testid` attributes.
- Do not add routes for `/cms/modules/:id`, `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, or `/leesinstellingen` in `src/App.tsx`.
- Do not re-sort modules client-side (keep `GET /api/cms/modules` order).
- Do not label delete as `"Archiveren"`, and do not nest `<button>` elements inside `<Link>` or clickable `<div>` elements.
- Do not add animations, sounds, filter pills, or auto-navigation.

## Permissions and module service

- [x] Add and export `hasModuleWriteAccess(user: AuthUser | null): boolean` in `src/services/authService.ts` (`general_admin`, `company_admin`, or `MODULES: WRITE`).
- [x] Create `src/services/moduleService.ts` with `CmsDepartmentDto` and `CmsModuleDto` matching `/api/docs/CMS/openapi.json`.
- [x] Implement `getModules(token?: string)` calling `GET /api/cms/modules` via `apiRequest` (normalizing `null` to `[]` and preserving API order).
- [x] Implement `deleteModule(moduleId: string, token?: string)` calling `DELETE /api/cms/modules/{id}` via `apiRequest`.
- [x] Implement pure helpers `getModuleDisplayTitle` (fallback `'Naamloze module'`), `getModuleDepartmentName`, `hasMultipleDepartments`, and `filterModules`.

## Styles (`src/styles/global.css`)

- [x] Add `.modules-shell`, `.modules-page`, `.modules-header-bar`, `.modules-controls`, `.modules-search-input` (`min-height: 44px`), and `.modules-add-button` (`min-height: 44px`).
- [x] Add Option B grouped container (`.modules-list-card`, `.modules-list`) and divider-separated row styles (`.modules-row`) with hover and `:focus-visible` states and no layout shift.
- [x] Style `.modules-row-main` (`min-width: 0; flex: 1;`), `.modules-row-link` (stretched `::after` overlay, `overflow-wrap: anywhere;`), `.modules-row-department`, `.modules-row-actions` (`position: relative; z-index: 1;`), `.modules-action-button` (`min-height: 44px`), and `.modules-row-chevron`.
- [x] Add `.modules-dialog-actions` with fixed `min-width` on the confirm button so `"Verwijderen"` → `"Verwijderen..."` does not shift layout.
- [x] Add responsive rules at `@media (max-width: 900px)` and `@media (max-width: 700px)` so top controls and rows wrap cleanly without horizontal overflow.
- [x] Add single-line ellipsis truncation safeguard on `.app-header-title` (`min-width: 0` on brand wrappers, `overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`) without altering short header titles.

## Delete confirmation dialog (`src/components/DeleteModuleDialog.tsx`)

- [x] Create `src/components/DeleteModuleDialog.tsx` using `.modal-backdrop` and `.modal-card` with `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.
- [x] Display `"Module verwijderen"`, `"Weet je zeker dat je de module '<naam>' wilt verwijderen?"`, neutral helper text, and optional inline `role="alert"` error message.
- [x] Render `"Annuleren"` and `"Verwijderen"` / `"Verwijderen..."` buttons (`>= 44px` tall), disabled while deletion is pending.
- [x] Move focus to `"Annuleren"` when opened and support cancelling via `Escape` or backdrop click only when not deleting.

## Modules screen and routing

- [x] Create `src/screens/ModulesScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`, logo → `/cms`, `Module` → `/cms/modules`, `Accounts` → `/cms/users`, `Instellingen` → `/leesinstellingen`) identically across loading, error, and ready states.
- [x] Implement initial `GET /api/cms/modules` fetch with a single loading state (`"Modules laden"`) and error state (`role="alert"`, `"De modules kunnen niet worden geladen."`, `"Opnieuw proberen"` retry button).
- [x] Implement the top toolbar (`"Modules"`, `Zoek module...` live search, and `+ Module toevoegen` → `/cms/modules/nieuw` gated by `hasModuleWriteAccess`).
- [x] Implement the Option B grouped list with `"Er zijn nog geen modules."` and `"Geen modules gevonden."` empty states, stretched-link rows opening `/cms/modules/:id`, conditional multi-department subtitle, and write-gated `Bewerk` (`/cms/modules/:id/bewerken`) + `Verwijderen` buttons plus decorative `›`.
- [x] Wire `DeleteModuleDialog` to `deleteModule`: on success remove the deleted module from state and focus the `Modules` heading; on cancel return focus to the row's `Verwijderen` button; on error keep the dialog open with an alert and leave the list untouched.
- [x] Update `/cms/modules` in `src/App.tsx` to render `<ModulesScreen />` while leaving `/cms/users` on `CmsScreen`.

## Tests

- [x] Create `__tests__/moduleService.test.ts` covering `getModules` (Bearer token, API order, `null` → `[]`), `deleteModule`, `getModuleDisplayTitle`, `hasMultipleDepartments`, `filterModules`, and `hasModuleWriteAccess`.
- [x] Create `__tests__/ModulesScreen.test.tsx` covering loading, error + `"Opnieuw proberen"` retry, Option B grouped list rendering in API order, `"Naamloze module"` fallback, single vs. multi-department subtitle, live search + both empty states, write vs. read-only permission gating, row / `+ Module toevoegen` / `Bewerk` / `Instellingen` navigation, and delete confirmation (cancel, pending state, success removal, error preservation).

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all new interactive targets (`Zoek module...`, `+ Module toevoegen`, module row link, `Bewerk`, `Verwijderen`, `Opnieuw proberen`, dialog buttons) are at least 40px (`44px`) tall.
- [ ] Verify loading, retry, search filtering, and `"Verwijderen"` → `"Verwijderen..."` do not shift or jump surrounding layout, and narrow screens (`< 900px`) have no horizontal overflow.
- [x] Verify no new animations, sounds, filter pills, or automatic navigation were added.
- [x] Verify all new user-facing labels and messages are short, literal, calm, and in Dutch (including honest `"Verwijderen"` rather than `"Archiveren"`).
- [x] Verify deleting a module always requires explicit confirmation naming the module and never loses list data on API failure.
