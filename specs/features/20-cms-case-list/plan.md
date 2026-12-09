# CMS module case list — Plan

Source: [spec.md](./spec.md)

Add the `/cms/modules/:id` screen (`CmsModuleCasesScreen`) backed by `GET /api/cms/modules/{id}`, `GET /api/cms/cases`, `GET /api/cms/theories`, and `DELETE` soft-delete endpoints, reusing the grouped-list layout from Spec 19 (`CmsModulesScreen`), in-place `Casussen` / `Theorie` / `Eindtoets` tabs, status filters, live search, write-permission gating, stretched-link row navigation, and an archive confirmation dialog.

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS with custom properties in `src/styles/global.css`, Vitest + Testing Library (`__tests__/`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Module - <title>"`, `activeSection="module"`; `.app-header-title` already has single-line ellipsis truncation from Spec 19).
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`; handles Bearer auth, `404` status detection, and `204 No Content`).
  - `src/services/authService.ts` (`AuthUser`, `hasCmsAccess`, `hasModuleWriteAccess`).
  - `src/services/moduleService.ts` (`CmsModuleDto` type reused without duplicating module DTO fields).
  - `src/services/dashboardService.ts` (`CmsCaseDto`, `CmsTheoryDto` types reused without duplicating CMS case/theory DTOs).
  - `src/styles/global.css` (existing UMCG tokens, `.modules-shell`, `.modules-page`, `.modules-header-bar`, `.modules-title`, `.modules-search-input`, `.modules-add-button`, `.modules-loading`, `.modules-error`, `.modules-list-card`, `.modules-list`, `.modules-row`, `.modules-row-main`, `.modules-row-link`, `.modules-row-actions`, `.modules-action-button`, `.modules-row-chevron`, `.modules-empty`, `.modal-backdrop`, `.modal-card`, `.modal-title`, `.modal-helper`, `.modules-dialog-body`, `.modules-dialog-actions`, `.alert-error`, `.alert-info`, `.spinner`).
  - `src/components/DeleteModuleDialog.tsx` (reference pattern for safe `Annuleren` focus on open, `Escape` / backdrop cancellation, and fixed confirm button width).
- **API contract:**
  - `GET /api/cms/modules/{id}` returns `CmsModuleDto` (may return `404` when module does not exist).
  - `GET /api/cms/cases` returns `CmsCaseDto[] | null` (cases where `type === 'CASE'` or omitted, and final tests where `type === 'TEST'`), filtered client-side to `module_uuid === id` and sorted by `sort_index` ascending.
  - `GET /api/cms/theories` returns `CmsTheoryDto[] | null`, filtered client-side to `module_uuid === id` and sorted by `sort_index` ascending.
  - `DELETE /api/cms/cases/{uuid}` and `DELETE /api/cms/theories/{uuid}` perform soft delete (`Gearchiveerd`).
  - Optional backend fields supported safely: soft-delete flags (`deleted_at`, `is_deleted`, `archived`), publication status (`publish_status` / `status`), `category` (`INWERKEN` / `VERDIEPING`), and `estimated_study_time`.
- **Pinned decisions:**
  - Wire navigation only for `/cms/modules/:id/cases/new`, `/cms/modules/:id/cases/new?type=TEST`, `/cms/modules/:id/theories/new`, `/cms/modules/:id/cases/:caseId/edit`, `/cms/modules/:id/cases/:caseId/details`, `/cms/modules/:id/theories/:theoryId/edit`, `/cms/modules/:id/theories/:theoryId/details`, `/modules/:id/cases/:caseId`, `/modules/:id/theories/:theoryId`, and `/leesinstellingen` (do not add placeholder routes in `src/App.tsx`).
  - Keep `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, `src/screens/CmsModulesScreen.tsx`, and `src/components/DeleteModuleDialog.tsx` untouched.
- **Constraints:**
  - No new npm dependencies.
  - Do not modify existing `data-testid` attributes or existing tests.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Opens directly on `Casussen` + `Gepubliceerd` with one clear primary CTA (`+ Casus toevoegen` when write-enabled) and single-click row preview.
  - **No surprises:** Switching tabs/status filters updates only the list in-place (clearing search on tab switch while keeping status filter); no animations, sounds, or auto-navigation; archiving requires explicit confirmation.
  - **Still layout:** Keep `AppHeader` mounted identically across loading, `404`, error, and ready states; keep identical toolbar controls across all 3 tabs; keep archived row's `Archiveren` button slot as disabled `"Gearchiveerd"`; reserve fixed width on dialog confirm button (`"Archiveren"` → `"Archiveren..."`).
  - **Big targets:** Every interactive control (tabs, status pills, search input, `+ ... toevoegen`, row link, `Bewerk Inhoud`, `Bewerk Gegevens`, `Archiveren`, `Opnieuw proberen`, `Terug naar modules`, `Zoekopdracht wissen`, modal buttons) is at least `44px` tall (`>= 40px`).
  - **Literal text & no guilt:** Short, concrete Dutch labels and neutral empty/error messages without blame wording.
  - **Safe data:** Explicit confirmation naming the item before calling `DELETE`; failed archive keeps the dialog open with an alert and leaves the item's status unchanged; focus returns to trigger button on cancel and to `<h1>` on successful archive.

## Target structure

- **Change:** `src/services/authService.ts` — add and export `hasCaseWriteAccess(user: AuthUser | null): boolean` and `hasTheoryWriteAccess(user: AuthUser | null): boolean`.
- **Add:** `src/services/cmsCasesService.ts` — CMS module content types, API calls (`getCmsModule`, `listCmsCases`, `listCmsTheories`, `getCmsModuleContent`, `archiveCmsItem`), status/category/query parsers, `filterCmsModuleItems`, and `mapCmsCasesError`.
- **Add:** `src/components/CmsArchiveDialog.tsx` — accessible confirmation modal for soft-deleting (archiving) a case, final test, or theory item.
- **Add:** `src/components/CmsModuleItemRow.tsx` — single compact row inside the Spec 19 grouped-list container with stretched-link row open (`Bekijk Inhoud`), compact metadata/status line, write-gated buttons, and decorative `›`.
- **Add:** `src/screens/CmsModuleCasesScreen.tsx` — `/cms/modules/:id` screen combining `AppHeader`, top search row, 3-group toolbar, loading/`404`/error/empty/list states, and `CmsArchiveDialog`.
- **Change:** `src/App.tsx` — add CMS-guarded `/cms/modules/:id` route rendering `<CmsModuleCasesScreen />`.
- **Change:** `src/styles/global.css` — add `.cms-cases-*` styles for the 3-group toolbar, tab/status pills, compact row metadata + status icons, and mobile wrapping while reusing `.modules-*` container, row, stretched-link, button, and dialog styles.
- **Add:** `__tests__/cmsCasesService.test.ts` — unit tests for service API calls, soft-delete/status/category mapping, query param parsing, filtering, error mapping, and `hasCaseWriteAccess` / `hasTheoryWriteAccess`.
- **Add:** `__tests__/CmsModuleCasesScreen.test.tsx` — component tests for all `/cms/modules/:id` states, tabs, status filters, search, write vs. read-only permissions, row/button navigation, archive modal flow, `404`/error retry, and RBAC route guard.

## Implementation details

### 1. Case & theory write permissions (`src/services/authService.ts`)

Add a shared internal helper `hasResourceWriteAccess(user, resource)` used by `hasModuleWriteAccess`, `hasCaseWriteAccess`, and `hasTheoryWriteAccess`:

```ts
function hasResourceWriteAccess(user: AuthUser | null, resource: PermissionResource): boolean {
  if (!user) {
    return false;
  }
  if (user.general_admin || user.company_admin) {
    return true;
  }
  return Boolean(
    user.permissions?.some(
      (permission) => permission.resource === resource && permission.access === 'WRITE',
    ),
  );
}

export function hasModuleWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'MODULES');
}

export function hasCaseWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'CASES');
}

export function hasTheoryWriteAccess(user: AuthUser | null): boolean {
  return hasResourceWriteAccess(user, 'THEORIES');
}
```

### 2. CMS module cases service (`src/services/cmsCasesService.ts`)

- Reuse `CmsModuleDto` from `./moduleService` and `CmsCaseDto` / `CmsTheoryDto` from `./dashboardService`.
- Export types:
  ```ts
  export type CmsModuleTab = 'casussen' | 'theorie' | 'eindtoets';
  export type CmsItemStatus = 'published' | 'draft' | 'archived';

  export type CmsModuleItem = {
    uuid: string;
    moduleUuid: string;
    title: string;
    description: string | null;
    tab: CmsModuleTab;
    categoryLabel: string | null;
    estimatedStudyTime: number | null;
    status: CmsItemStatus;
    sortIndex: number;
  };

  export type CmsModuleContent = {
    moduleId: string;
    moduleTitle: string;
    items: CmsModuleItem[];
  };
  ```
- Pure helpers:
  - `resolveCmsItemStatus(item)`: returns `'archived'` when `is_deleted === true`, `archived === true`, non-empty `deleted_at`, or `publish_status`/`status` is `ARCHIVED` / `GEARCHIVEERD` / `DELETED`; `'draft'` for `DRAFT` / `CONCEPT`; otherwise `'published'`.
  - `formatCaseCategory(category)`: returns `'Inwerken'` for `INWERKEN`, `'Verdieping'` for `VERDIEPING`, trimmed string if non-empty, or `null` when omitted/blank (never guesses a category).
  - `parseTabQueryParam(value)` (`'casussen' | 'theorie' | 'eindtoets'`, default `'casussen'`).
  - `parseStatusQueryParam(value)` (`'published' | 'draft' | 'archived'`, supporting Dutch/English query strings, default `'published'`).
  - `filterCmsModuleItems(items, tab, status, searchQuery)`: filters by `item.tab === tab && item.status === status` and case-insensitive match across `title`, `description`, and `categoryLabel`.
  - `isNotFoundError(err)`: returns `err instanceof ApiError && err.status === 404`.
  - `mapCmsCasesError(err)`: concise literal Dutch messages for status `0`, `401`, `403`, `404` (`'Deze module kon niet worden gevonden.'`), `409`, and fallback.
- API functions:
  - `getCmsModule(token, moduleId)`: `GET /api/cms/modules/${encodeURIComponent(moduleId)}`.
  - `listCmsCases(token)`: `GET /api/cms/cases` (normalizing `null` to `[]`).
  - `listCmsTheories(token)`: `GET /api/cms/theories` (normalizing `null` to `[]`).
  - `getCmsModuleContent(token, moduleId)`: calls all three in parallel via `Promise.all`, filters cases & theories to `module_uuid === moduleId`, maps `CASE` (or omitted `type`) → `'casussen'`, `TEST` → `'eindtoets'`, theories → `'theorie'`, uses fallback titles (`'Naamloze casus'`, `'Naamloze theorie'`, `'Naamloze eindtoets'`), and sorts by `sortIndex` ascending.
  - `archiveCmsItem(token, item)`: calls `DELETE /api/cms/theories/${encodeURIComponent(item.uuid)}` when `item.tab === 'theorie'`, otherwise `DELETE /api/cms/cases/${encodeURIComponent(item.uuid)}`.

### 3. Archive confirmation modal (`src/components/CmsArchiveDialog.tsx`)

- Mirrors `DeleteModuleDialog.tsx` accessibility & focus behavior:
  - Props: `item: CmsModuleItem`, `isArchiving: boolean`, `errorMessage: string | null`, `onCancel: () => void`, `onConfirm: () => void`.
  - Renders inside `.modal-backdrop` and `.modal-card` with `role="dialog"`, `aria-modal="true"`, `aria-labelledby="cms-archive-dialog-title"`, `data-testid="cms-archive-dialog"`.
  - Focuses `"Annuleren"` on mount via ref; `Escape` and backdrop click cancel only when `!isArchiving`.
  - Literal Dutch copy:
    - Heading (`<h2>`): `"Casus archiveren"` / `"Theorie archiveren"` / `"Eindtoets archiveren"`.
    - Body (`.modules-dialog-body`): `` `Weet je zeker dat je '${item.title}' wilt archiveren?` ``
    - Helper (`.modal-helper`): `"Dit onderdeel wordt verplaatst naar Gearchiveerd en is niet meer zichtbaar voor verpleegkundigen."`
    - Optional error alert (`role="alert"`, `data-testid="cms-archive-error"`).
    - Buttons (`.modules-dialog-actions`, ≥44px tall): `"Annuleren"` (`data-testid="cms-archive-cancel-button"`) and `"Archiveren"` / `"Archiveren..."` (`data-testid="cms-archive-confirm-button"`, `.modules-dialog-confirm-button` fixed `min-width: 132px`).

### 4. Grouped-list row component (`src/components/CmsModuleItemRow.tsx`)

- Reuses `.modules-row`, `.modules-row-main`, `.modules-row-link` (stretched-link `::after`), `.modules-row-actions` (`z-index: 1`), `.modules-action-button`, and `.modules-row-chevron` from `src/styles/global.css`.
- Props: `item`, `moduleId`, `canWrite`, `onEditContent`, `onEditDetails`, `onRequestArchive`.
- Structure inside `<li className="modules-row cms-cases-row" data-testid={`cms-item-row-${item.uuid}`}>`:
  - Left (`.modules-row-main`):
    - `<Link to={`/modules/${moduleId}/${resource}/${item.uuid}`} data-testid={`cms-item-link-${item.uuid}`} className="modules-row-link">{item.title}</Link>` (where `resource` is `'theories'` for `theorie` and `'cases'` for `casussen`/`eindtoets`).
    - Compact muted metadata line (`.cms-cases-row-meta`): optional category span (only when `item.categoryLabel !== null`), optional `Geschatte tijd: ${item.estimatedStudyTime} min` (only when `item.estimatedStudyTime !== null`), and status indicator (`.cms-cases-status-badge`: green circle icon + `Gepubliceerd`, blue ring + `Concept`, grey circle + `Gearchiveerd`).
  - Right (`.modules-row-actions`):
    - When `canWrite`:
      - `Bewerk Inhoud` (`.modules-action-button.modules-action-button--primary`, `data-testid={`cms-item-edit-content-${item.uuid}`}`)
      - `Bewerk Gegevens` (`.modules-action-button.modules-action-button--primary`, `data-testid={`cms-item-edit-details-${item.uuid}`}`)
      - `Archiveren` (`.modules-action-button.modules-action-button--outline`, `data-testid={`cms-item-archive-${item.uuid}`}`; disabled with label `Gearchiveerd` when `item.status === 'archived'`).
    - Decorative `<span className="modules-row-chevron" aria-hidden="true">›</span>`.

### 5. Module cases screen (`src/screens/CmsModuleCasesScreen.tsx`)

- Uses `useParams<{ id: string }>()`, `useSearchParams()`, `useAuth()`, `useNavigate()`.
- Write permissions: `canWriteForActiveTab = activeTab === 'theorie' ? hasTheoryWriteAccess(user) : hasCaseWriteAccess(user)`.
- Renders `<AppHeader>` identically across `loading`, `not_found`, `error`, and `ready`:
  - `variant="cms"`, `title={moduleTitle ? \`Module - \${moduleTitle}\` : 'Module'}`, `activeSection="module"`, logo → `/cms`, `Module` → `/cms/modules`, `Accounts` → `/cms/users`, `Instellingen` → `/leesinstellingen`.
- States:
  - `loadState: 'loading' | 'ready' | 'not_found' | 'error'`
  - `moduleTitle: string`, `items: CmsModuleItem[]`, `errorMessage: string | null`, `statusMessage: string | null`
  - `activeTab` (initialized from `?tab=`), `activeStatus` (initialized from `?status=`), `searchQuery` (`''`)
  - `itemPendingArchive: CmsModuleItem | null`, `isArchiving: boolean`, `archiveError: string | null`
  - `headingRef` (`<h1 ref={headingRef} tabIndex={-1} data-testid="cms-cases-heading">`) and `archiveTriggerRef` (returns focus to clicked `Archiveren` button on cancel).
- Interactions & focus:
  - Switching tabs (`Casussen` / `Theorie` / `Eindtoets`): sets `activeTab`, clears `searchQuery` to `''`, keeps `activeStatus`, clears `statusMessage`.
  - Switching status filter (`Gepubliceerd` / `Concept` / `Gearchiveerd`): sets `activeStatus`, clears `statusMessage`.
  - `+ ... toevoegen` button (rendered only when `canWriteForActiveTab`): navigates to `/cms/modules/${id}/cases/new`, `/cms/modules/${id}/theories/new`, or `/cms/modules/${id}/cases/new?type=TEST`.
  - `404` state: `role="alert"` with `"Deze module kon niet worden gevonden."` and `"Terug naar modules"` button (`data-testid="cms-cases-back-button"`, navigates to `/cms/modules`).
  - Other error state: `role="alert"` with Dutch error message and `"Opnieuw proberen"` button (`data-testid="cms-cases-retry-button"`).
  - Empty state inside `.modules-list-card`:
    - When `searchQuery.trim()` is non-empty: `"Geen <onderdelen> gevonden voor \"<query>\"."` + `"Zoekopdracht wissen"` button (`data-testid="cms-cases-clear-search-button"`).
    - Otherwise: `"Er zijn geen <onderdelen> met status <status> in deze module."`
  - Archive confirmation:
    - Confirm calls `archiveCmsItem(token, item)`; on success updates item's `status` to `'archived'` in state, closes dialog, sets `statusMessage = '"<title>" is verplaatst naar Gearchiveerd.'`, and focuses `headingRef.current`.
    - On error sets `archiveError` via `mapCmsCasesError(err)` and leaves dialog open and `items` intact.
    - On cancel closes dialog and restores focus to `archiveTriggerRef.current`.

### 6. Routing (`src/App.tsx`)

- Import `CmsModuleCasesScreen` and add route `/cms/modules/:id` immediately after `/cms/modules` using the same CMS auth guard (`user ? (canAccessCms ? <CmsModuleCasesScreen /> : <Navigate to="/menu" replace />) : pendingChallengeToken ? <Navigate to="/login/2fa" replace /> : <Navigate to="/login" replace />`).
- Do not add placeholder routes for create/edit/details or `/leesinstellingen`.

### 7. Styling (`src/styles/global.css`)

- Reuse `.modules-shell`, `.modules-page`, `.modules-header-bar`, `.modules-title`, `.modules-search-input`, `.modules-add-button`, `.modules-loading`, `.modules-error`, `.modules-list-card`, `.modules-list`, `.modules-row`, `.modules-row-main`, `.modules-row-link`, `.modules-row-actions`, `.modules-action-button`, `.modules-row-chevron`, `.modules-empty`, and `.modules-dialog-*`.
- Add concise `.cms-cases-*` styles:
  - `.cms-cases-toolbar`: 3-part flex bar (`justify-content: space-between; flex-wrap: wrap; gap: 12px; align-items: center;`).
  - `.cms-cases-pill-group`: flex row (`gap: 8px; flex-wrap: wrap;`).
  - `.cms-cases-pill` (`min-height: 44px; padding: 8px 16px; border-radius: 10px; border: 1px solid var(--color-border-strong); background: var(--color-surface-card); color: var(--color-text-secondary); font-size: 14px; font-weight: 600;`) and `.cms-cases-pill--active` (`background: var(--color-brand-primary); border-color: var(--color-brand-primary); color: var(--color-text-inverse);`).
  - `.cms-cases-row-meta`: compact horizontal flex row (`gap: 12px; flex-wrap: wrap; margin-top: -4px; padding-bottom: 6px; font-size: 14px; color: var(--color-text-secondary);`).
  - `.cms-cases-status-badge` + `.cms-cases-status-icon` (`18px` circular badge: green `#2f7d32` for published, blue ring `#2446d6` for draft, grey `#7a7a7a` for archived).
  - `.cms-cases-empty-wrap`: padding + flex column/row for neutral empty text + optional `"Zoekopdracht wissen"` button (`min-height: 44px`).
  - Responsive `@media (max-width: 900px)` and `@media (max-width: 700px)` rules ensuring toolbar groups and row actions wrap cleanly with ≥44px targets and zero horizontal overflow (including with `Grotere tekst`).

### 8. Tests (`__tests__/cmsCasesService.test.ts` & `__tests__/CmsModuleCasesScreen.test.tsx`)

- `__tests__/cmsCasesService.test.ts`:
  - `hasCaseWriteAccess` and `hasTheoryWriteAccess` (`general_admin`, `company_admin`, `CASES: WRITE`, `THEORIES: WRITE`, `READ` only, `null`).
  - `getCmsModuleContent` sends `GET /api/cms/modules/{id}`, `GET /api/cms/cases`, and `GET /api/cms/theories` with Bearer token, handles `null` arrays, filters by `module_uuid`, separates `CASE` / `TEST` / theory, sorts by `sort_index`, omits missing categories.
  - `resolveCmsItemStatus` (soft-delete flags `deleted_at`, `is_deleted`, `archived`, status strings, default `published`).
  - `archiveCmsItem` (`DELETE /api/cms/cases/{id}` for cases/tests, `DELETE /api/cms/theories/{id}` for theories).
  - `filterCmsModuleItems`, `parseTabQueryParam`, `parseStatusQueryParam`, `isNotFoundError`, `mapCmsCasesError`.
- `__tests__/CmsModuleCasesScreen.test.tsx`:
  - Loading state, `404` state with `"Terug naar modules"` navigating to `/cms/modules`, and general error state with `"Opnieuw proberen"` retry.
  - Renders `AppHeader` (`Module - Kraamzorg`, `activeSection="module"`), grouped-list rows with optional category/time/status, and no guessed category when API omits it.
  - Switches `Casussen` / `Theorie` / `Eindtoets` in-place while clearing search and preserving active status filter; honors `?tab=` and `?status=` query params.
  - Live search filtering and neutral empty state with `"Zoekopdracht wissen"`.
  - Write vs. read-only permission gating (`CASES: WRITE` / `THEORIES: WRITE` vs. `READ`-only hides add/edit/archive buttons while keeping row-click view link).
  - Stretched-link row click opens `/modules/:id/cases/:caseId` (or `/theories/:theoryId`) with no nested interactive elements; `+ ... toevoegen`, `Bewerk Inhoud`, and `Bewerk Gegevens` navigate to their routes.
  - Archive dialog: requires confirmation, cancels via button/`Escape` restoring focus without calling API, shows disabled `"Archiveren..."` while pending, moves item to `Gearchiveerd` (disabled `Gearchiveerd` button on archived row) and shows status banner on success, preserves item and shows alert on failure.
  - App route guard: `/cms/modules/:id` allows CMS users and redirects non-admin nurses to `/menu`.

## Implementation order

1. Add `hasCaseWriteAccess` and `hasTheoryWriteAccess` in `src/services/authService.ts`.
2. Create `src/services/cmsCasesService.ts` reusing `CmsModuleDto`, `CmsCaseDto`, and `CmsTheoryDto`.
3. Add `.cms-cases-*` styles in `src/styles/global.css`.
4. Create `src/components/CmsArchiveDialog.tsx`.
5. Create `src/components/CmsModuleItemRow.tsx`.
6. Create `src/screens/CmsModuleCasesScreen.tsx`.
7. Add the CMS-guarded `/cms/modules/:id` route in `src/App.tsx`.
8. Add `__tests__/cmsCasesService.test.ts` and `__tests__/CmsModuleCasesScreen.test.tsx`.
9. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build`.

## Out of scope

- Building the target create/edit/details screens (`/cms/modules/:id/cases/new`, `.../edit`, `.../details`, `/cms/modules/:id/theories/...`) or adding placeholder routes for them in `src/App.tsx`.
- Restoring/unarchiving or permanently hard-deleting archived items.
- Modifying `DashboardScreen.tsx`, `CmsScreen.tsx`, `CmsModulesScreen.tsx`, `DeleteModuleDialog.tsx`, or existing tests.
- Drag-and-drop `sort_index` reordering, bulk actions, or pagination.
- Backend API changes for missing `CaseDto` / `TheoryDto` fields.
