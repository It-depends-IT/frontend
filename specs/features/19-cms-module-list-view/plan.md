# CMS module list view — Plan

Source: [spec.md](./spec.md)

Replace the placeholder `/cms/modules` screen with a dedicated `ModulesScreen` backed by `GET /api/cms/modules` and `DELETE /api/cms/modules/{id}`, using the grouped-list layout (Option B), live search, write-permission gating, accessible full-row navigation, and a confirmation dialog for deletion.

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS with custom properties in `src/styles/global.css`, Vitest + Testing Library (`__tests__/`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Modules"`, `activeSection="module"`)
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`)
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`; handles Bearer auth and `204 No Content`)
  - `src/services/authService.ts` (`AuthUser`, `hasCmsAccess`)
  - `src/styles/global.css` (existing UMCG CSS variables, `.spinner`, `.alert-error`, `.modal-backdrop`, `.modal-card`, `.modal-title`, and `.dashboard-shell` / `.dashboard-recent` visual system)
  - `src/App.tsx` (currently mounts placeholder `<CmsScreen section="module" />` at `/cms/modules`; `CmsScreen.tsx` remains mounted on `/cms/users` and is left untouched)
- **API contract (`/api/docs/CMS/openapi.json`):**
  - `GET /api/cms/modules` returns `CmsModuleDto[] | null` (nullable array). Each module has `uuid`, `department_uuid`, optional `department` (`{ uuid, name, description, company_uuid }`), `title` (`string | null`, max 255 chars), `description` (`string | null`), `estimated_study_time` (`number | null`), and `certificate_enabled` (`boolean`). No `sort_index` or `status` field exists.
  - `DELETE /api/cms/modules/{id}` returns `204 No Content` (currently hard delete; planned to become soft delete in the backend later).
- **Pinned decisions:**
  - Wire navigation only for `/cms/modules/:id`, `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, and `/leesinstellingen` (no new placeholder routes in `src/App.tsx`).
  - Keep `DashboardScreen.tsx` and its existing Spec 012 tests untouched.
  - Keep the exact module order returned by `GET /api/cms/modules` (no client-side re-sorting).
- **Constraints:**
  - No new npm dependencies.
  - Do not edit `src/screens/CmsScreen.tsx`, `src/screens/DashboardScreen.tsx`, or existing `data-testid` attributes.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** `/cms/modules` opens straight into the full list with one clear primary action (`+ Module toevoegen`) and single-click row open.
  - **No surprises:** No animations, sounds, or auto-navigation; deleting requires explicit confirmation; `Escape` and backdrop clicks cancel the dialog unless a delete request is in flight.
  - **Still layout:** Keep `AppHeader` mounted identically across loading, ready, and error states; reserve button width so `"Verwijderen"` → `"Verwijderen..."` does not shift neighbors; prevent horizontal overflow below `900px` and with `Grotere tekst`.
  - **Big targets:** Every interactive control (`Zoek module...`, `+ Module toevoegen`, module row link, `Bewerk`, `Verwijderen`, `Opnieuw proberen`, `Annuleren`, dialog `Verwijderen`) has `min-height: 44px` (`>= 40px`).
  - **Literal text:** Short, concrete Dutch copy everywhere; never call delete `"Archiveren"`.
  - **No guilt:** Calm, neutral empty and error states.
  - **Safe data:** Explicit confirmation naming the module before `DELETE`; failed deletes show an inline error and keep the list intact.

## Target structure

- **Change:** `src/services/authService.ts` — add and export `hasModuleWriteAccess(user: AuthUser | null): boolean`.
- **Add:** `src/services/moduleService.ts` — module DTO types, `getModules`, `deleteModule`, `getModuleDisplayTitle`, `hasMultipleDepartments`, and `filterModules`.
- **Add:** `src/components/DeleteModuleDialog.tsx` — accessible delete confirmation modal reusing `.modal-backdrop` / `.modal-card`.
- **Add:** `src/screens/ModulesScreen.tsx` — `/cms/modules` screen with `AppHeader`, loading/error/retry states, top toolbar, Option B grouped list, stretched-link rows, and delete dialog wiring.
- **Change:** `src/App.tsx` — replace `<CmsScreen ... section="module" />` at `/cms/modules` with `<ModulesScreen />`.
- **Change:** `src/styles/global.css` — add `.modules-*` layout, Option B list, stretched-link row, responsive `< 900px` / `< 700px` rules, delete dialog button styles, and single-line ellipsis truncation safeguard on `.app-header-title`.
- **Add:** `__tests__/moduleService.test.ts` — unit tests for module service functions and `hasModuleWriteAccess`.
- **Add:** `__tests__/ModulesScreen.test.tsx` — component tests for all `/cms/modules` states, interactions, permissions, navigation, and delete flows.

## Implementation details

### 1. Module write permission (`src/services/authService.ts`)

Add a pure helper next to `hasCmsAccess`:

```ts
export function hasModuleWriteAccess(user: AuthUser | null): boolean {
  if (!user) {
    return false;
  }
  if (user.general_admin || user.company_admin) {
    return true;
  }
  return Boolean(
    user.permissions?.some(
      (permission) => permission.resource === 'MODULES' && permission.access === 'WRITE',
    ),
  );
}
```

### 2. Module service & pure helpers (`src/services/moduleService.ts`)

- Export DTO types matching `/api/docs/CMS/openapi.json`:
  ```ts
  export type CmsDepartmentDto = {
    uuid: string;
    name: string | null;
    description: string | null;
    company_uuid: string;
  };

  export type CmsModuleDto = {
    uuid: string;
    department_uuid: string;
    department?: CmsDepartmentDto | null;
    title: string | null;
    description: string | null;
    estimated_study_time: number | null;
    certificate_enabled: boolean;
  };
  ```
- `getModules(token?: string): Promise<CmsModuleDto[]>`: calls `apiRequest<CmsModuleDto[] | null>('/api/cms/modules', { method: 'GET', token })` and returns `Array.isArray(response) ? response : []` (preserves exact API order).
- `deleteModule(moduleId: string, token?: string): Promise<void>`: calls `apiRequest<void>(`/api/cms/modules/${encodeURIComponent(moduleId)}`, { method: 'DELETE', token })`.
- `getModuleDisplayTitle(module: Pick<CmsModuleDto, 'title'>): string`: returns trimmed `title` if non-empty, otherwise `'Naamloze module'`.
- `getModuleDepartmentName(module: Pick<CmsModuleDto, 'department'>): string | null`: returns trimmed `department?.name` if non-empty, otherwise `null`.
- `hasMultipleDepartments(modules: Pick<CmsModuleDto, 'department_uuid'>[]): boolean`: counts unique non-empty `department_uuid` values and returns `size > 1`.
- `filterModules(modules: CmsModuleDto[], query: string, includeDepartment: boolean): CmsModuleDto[]`:
  - Trims and lowercases `query`; returns `modules` unchanged when empty.
  - Matches `getModuleDisplayTitle(module).toLowerCase().includes(normalizedQuery)`, or (when `includeDepartment` is `true`) `getModuleDepartmentName(module)?.toLowerCase().includes(normalizedQuery)`.

### 3. Delete confirmation dialog (`src/components/DeleteModuleDialog.tsx`)

- Props:
  ```ts
  type DeleteModuleDialogProps = {
    moduleTitle: string;
    isDeleting: boolean;
    errorMessage: string | null;
    onCancel: () => void;
    onConfirm: () => void;
  };
  ```
- Renders inside `.modal-backdrop` and `.modal-card` with `role="dialog"`, `aria-modal="true"`, `aria-labelledby="delete-module-dialog-title"`, `data-testid="delete-module-dialog"`.
- Copy (literal Dutch):
  - Title (`<h2>`): `"Module verwijderen"`
  - Body: `` `Weet je zeker dat je de module '${moduleTitle}' wilt verwijderen?` ``
  - Helper text: `"De module wordt verwijderd en is daarna niet meer zichtbaar in het overzicht."`
  - Error alert (when `errorMessage` is set): `<div role="alert" className="alert-error">{errorMessage}</div>`
- Actions (horizontal row, ≥44px tall, fixed `min-width` on confirm button so `"Verwijderen"` → `"Verwijderen..."` does not shift):
  - `"Annuleren"` (`data-testid="delete-module-cancel-button"`, outlined secondary style, disabled while `isDeleting`).
  - `"Verwijderen"` / `"Verwijderen..."` (`data-testid="delete-module-confirm-button"`, primary style, disabled while `isDeleting`).
- Focus & keyboard rules:
  - Focus `"Annuleren"` on mount via `useEffect` + ref (safe default, avoids accidental Enter-key deletion).
  - Pressing `Escape` or clicking `.modal-backdrop` calls `onCancel()` only when `!isDeleting`.

### 4. Modules screen (`src/screens/ModulesScreen.tsx`)

- Uses `useAuth()` (`user`, `token`), `useNavigate()`, and `hasModuleWriteAccess(user)`.
- Renders `<AppHeader>` identically across `loading`, `error`, and `ready` states:
  ```tsx
  <AppHeader
    variant="cms"
    title="Modules"
    activeSection="module"
    onLogoClick={() => navigate('/cms')}
    onModuleClick={() => navigate('/cms/modules')}
    onAccountsClick={() => navigate('/cms/users')}
    onSettingsClick={() => navigate('/leesinstellingen')}
  />
  ```
- States:
  - `loadState: 'loading' | 'ready' | 'error'`
  - `modules: CmsModuleDto[]`
  - `searchQuery: string`
  - `modulePendingDelete: CmsModuleDto | null`
  - `isDeleting: boolean`
  - `deleteError: string | null`
  - `headingRef` (`<h1 ref={headingRef} tabIndex={-1} data-testid="modules-heading">Modules</h1>`) and `deleteTriggerRef` (stores the clicked `"Verwijderen"` button element so focus returns to it on cancel).
- Loading state: centered spinner + `"Modules laden"` inside `role="status"`.
- Error state: `role="alert"` with `"De modules kunnen niet worden geladen."` and `"Opnieuw proberen"` button (`min-height: 44px`) that resets to `'loading'` and re-runs `getModules(token ?? undefined)`.
- Ready state:
  - Top toolbar:
    - `<h1 ref={headingRef} tabIndex={-1} data-testid="modules-heading" className="modules-title">Modules</h1>`
    - Controls group: `<input type="search" data-testid="modules-search-input" aria-label="Zoek module" placeholder="Zoek module..." ... />` and (when `canWriteModules`) `<button type="button" data-testid="add-module-button" onClick={() => navigate('/cms/modules/nieuw')}>+ Module toevoegen</button>`.
  - Option B grouped container (`<section className="modules-list-card" data-testid="modules-list" aria-label="Modules overzicht">`):
    - If `modules.length === 0`: `<p className="modules-empty">Er zijn nog geen modules.</p>`.
    - Else if `filteredModules.length === 0`: `<p className="modules-empty">Geen modules gevonden.</p>`.
    - Else `<ul className="modules-list">` with one `<li className="modules-row" data-testid={`module-row-${module.uuid}`}>` per module:
      - Left content block (`.modules-row-main`):
        - `<Link to={`/cms/modules/${module.uuid}`} data-testid={`module-link-${module.uuid}`} className="modules-row-link">{title}</Link>` (stretched over the `<li>` via `::after`).
        - When `showDepartments && departmentName`: `<span className="modules-row-department">{departmentName}</span>`.
      - Right action group (`.modules-row-actions`, `position: relative; z-index: 1`):
        - When `canWriteModules`:
          - `<button type="button" data-testid={`module-edit-${module.uuid}`} className="modules-action-button modules-action-button--primary" onClick={() => navigate(`/cms/modules/${module.uuid}/bewerken`)}>Bewerk</button>`
          - `<button type="button" data-testid={`module-delete-${module.uuid}`} className="modules-action-button modules-action-button--outline" onClick={(event) => handleOpenDelete(module, event.currentTarget)}>Verwijderen</button>`
        - Decorative `<span className="modules-row-chevron" aria-hidden="true">›</span>`.
- Delete confirmation handling:
  - On confirm: set `isDeleting = true`, `deleteError = null`, await `deleteModule(target.uuid, token ?? undefined)`.
  - On success: remove `target.uuid` from `modules`, close dialog (`modulePendingDelete = null`), and focus `headingRef.current` so focus does not drop to `<body>`.
  - On error: set `deleteError = 'De module kon niet worden verwijderd. Probeer het opnieuw.'`, keep dialog open and `modules` intact.
  - On cancel: close dialog and return focus to `deleteTriggerRef.current`.

### 5. Routing (`src/App.tsx`)

- Import `ModulesScreen` and replace `<CmsScreen user={user} displayName={displayName} section="module" />` on `/cms/modules` with `<ModulesScreen />`.
- Leave `/cms/users` rendering `<CmsScreen user={user} displayName={displayName} section="accounts" />`.
- Do not add routes for `/cms/modules/:id`, `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, or `/leesinstellingen`.

### 6. Styling (`src/styles/global.css`)

- Add `.modules-shell`, `.modules-page` (matching `.dashboard-shell` / `.dashboard-page`: `#fff9f5`, centered `max-width: 1120px`, `padding: 40px 32px 64px`), `.modules-header-bar`, `.modules-controls`, `.modules-search-input` (`min-height: 44px`), `.modules-add-button` (`min-height: 44px`, `--color-brand-primary`).
- Option B container & rows:
  - `.modules-list-card`: `background-color: var(--color-surface-card); border: 1px solid var(--color-border-default); border-radius: 16px; overflow: hidden;`.
  - `.modules-list`: `list-style: none; margin: 0; padding: 0;`.
  - `.modules-row`: `position: relative; min-height: 68px; padding: 14px 20px; border-bottom: 1px solid var(--color-border-default); display: flex; align-items: center; justify-content: space-between; gap: 16px;` (`:last-child { border-bottom: none; }`).
  - Hover / focus-within cue (still layout, no transform/animation): `.modules-row:hover { background-color: #fff5ec; }`, `.modules-row:has(.modules-row-link:focus-visible) { outline: 2px solid var(--color-focus-ring); outline-offset: -2px; }`.
  - `.modules-row-main`: `min-width: 0; flex: 1;` so long titles up to 255 characters wrap cleanly (`overflow-wrap: anywhere;`) without horizontal overflow.
  - `.modules-row-link`: `display: block; text-decoration: none; font-size: 16px; line-height: 24px; font-weight: 600; color: var(--color-text-primary);` with `.modules-row-link::after { content: ''; position: absolute; inset: 0; }`.
  - `.modules-row-department`: `display: block; margin-top: 2px; font-size: 14px; line-height: 20px; color: var(--color-text-secondary);`.
  - `.modules-row-actions`: `position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; flex-shrink: 0;`.
  - `.modules-action-button`: `min-height: 44px; padding: 8px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer;` (`--primary` filled burnt orange; `--outline` white surface with `--color-border-strong` border and `--color-brand-primary` text).
  - `.modules-dialog-actions`: `display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 12px;` with fixed `min-width: 132px` on the confirm button for `"Verwijderen"` → `"Verwijderen..."` stability.
- Responsive breakpoints (`@media (max-width: 900px)` and `@media (max-width: 700px)`):
  - Stack `.modules-header-bar` and wrap `.modules-controls` cleanly so search and `+ Module toevoegen` fit without overflow.
  - Below `700px`, stack `.modules-row` vertically (`flex-direction: column; align-items: stretch;`) with full-width or comfortably wrapped ≥44px buttons so long names and `Grotere tekst` never squeeze off-screen.
- `AppHeader` truncation safeguard:
  - Add `min-width: 0` on `.app-header-brand` and `.app-header-brand-names`, and `max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;` on `.app-header-title` so downstream `Module - <long name>` titles never break the header layout while keeping short titles (`Menu`, `Dashboard`, `Modules`) unchanged.

### 7. Tests (`__tests__/moduleService.test.ts` & `__tests__/ModulesScreen.test.tsx`)

- `__tests__/moduleService.test.ts`:
  - `getModules` sends `GET /api/cms/modules` with Bearer token, returns items in API order, and normalizes `null` to `[]`.
  - `deleteModule` sends `DELETE /api/cms/modules/<encodedId>` with Bearer token.
  - `getModuleDisplayTitle` trims non-empty titles and falls back to `'Naamloze module'` for `null` / whitespace.
  - `hasMultipleDepartments` returns `false` for 0 or 1 unique `department_uuid` and `true` for 2+.
  - `filterModules` matches title case-insensitively and only matches department names when `includeDepartment` is `true`.
  - `hasModuleWriteAccess` returns `true` for `general_admin`, `company_admin`, and `MODULES: WRITE`, and `false` for `MODULES: READ`, unrelated permissions, or `null`.
- `__tests__/ModulesScreen.test.tsx` (wrapped in `<MemoryRouter>` with mocked `useAuth` and spied `moduleService`):
  - Renders `AppHeader` with `"Modules"` and `activeSection="module"`, shows loading state first, and shows error alert + working `"Opnieuw proberen"` retry.
  - Renders Option B list in exact API order, displays `"Naamloze module"` for null/blank titles, hides department labels for a single department, and shows them when multiple departments exist.
  - Filters rows live via `Zoek module...`, shows `"Er zijn nog geen modules."` for an empty API response and `"Geen modules gevonden."` for an unmatched search.
  - Shows `+ Module toevoegen`, `Bewerk`, and `Verwijderen` for write-enabled users, and hides all three for `MODULES: READ` users.
  - Navigates to `/cms/modules/:id` on row link click, `/cms/modules/nieuw` on `+ Module toevoegen`, `/cms/modules/:id/bewerken` on `Bewerk`, and `/leesinstellingen` on `Instellingen` (and confirms no nested interactive elements inside rows).
  - Delete dialog: opens naming the module, cancels via button / `Escape` without deleting, shows disabled `"Verwijderen..."` while pending, removes the module on `DELETE` success, and shows an error alert while preserving the list on `DELETE` failure.

## Implementation order

1. Add `hasModuleWriteAccess` in `src/services/authService.ts`.
2. Create `src/services/moduleService.ts` with DTO types, API calls, and pure helpers.
3. Add `.modules-*` styles and the `.app-header-title` truncation safeguard in `src/styles/global.css`.
4. Create `src/components/DeleteModuleDialog.tsx`.
5. Create `src/screens/ModulesScreen.tsx`.
6. Update `/cms/modules` in `src/App.tsx` to render `<ModulesScreen />`.
7. Add `__tests__/moduleService.test.ts` and `__tests__/ModulesScreen.test.tsx`.
8. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build`.

## Out of scope

- Creating the module create/edit form screens (`/cms/modules/nieuw` and `/cms/modules/:id/bewerken`) or adding placeholder routes for them in `src/App.tsx`.
- Creating the module detail / cases screen (`/cms/modules/:id`) or adding a placeholder route for it in `src/App.tsx`.
- Creating the `/leesinstellingen` screen.
- Modifying `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, or Spec 012 dashboard tests.
- Backend migration of `DELETE /api/cms/modules/{id}` from hard delete to soft delete, or adding an archived modules view.
- Filter pills, client-side sorting, pagination, or nurse-side module selection.
