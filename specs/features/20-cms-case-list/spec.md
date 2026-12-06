# CMS module case list

## Goal

An admin opens a module at `/cms/modules/:id` to view, filter, search, open, and archive (soft-delete) all cases, theory items, and final tests belonging to that module in one calm, structured overview.

## Context

- Protected CMS route at `/cms/modules/:id` (accessible only to authenticated users with CMS access via `hasCmsAccess(user)`; non-admin nurses redirect to `/menu`, unauthenticated users to `/login`).
- Write permissions follow `specs/features/19-cms-module-list-view/spec.md` using `AuthUser` (`src/services/authService.ts`):
  - For `Casussen` and `Eindtoets`: granted when `user.general_admin === true`, `user.company_admin === true`, or `user.permissions` includes `{ resource: 'CASES', access: 'WRITE' }`.
  - For `Theorie`: granted when `user.general_admin === true`, `user.company_admin === true`, or `user.permissions` includes `{ resource: 'THEORIES', access: 'WRITE' }`.
- Reuses the shared CMS `AppHeader` (`src/components/AppHeader.tsx`, `variant="cms"`, `activeSection="module"`).
- CMS API endpoints used:
  - `GET /api/cms/modules/{id}` for module metadata (title).
  - `GET /api/cms/cases` for cases (`type === 'CASE'`) and final tests (`type === 'TEST'`), filtered client-side by `module_uuid === id` (matching `src/services/dashboardService.ts`).
  - `GET /api/cms/theories` for theory items, filtered client-side by `module_uuid === id`.
  - `DELETE /api/cms/cases/{id}` and `DELETE /api/cms/theories/{id}` for archiving (soft delete).
- Current CMS API gaps (same as `specs/features/12-admin-dashboard/spec.md`):
  - `CaseDto` / `TheoryDto` may not yet return explicit publication status or category fields on every record.
  - Soft-deleted items are represented by soft-delete flags (`deleted_at`, `is_deleted`, `archived`) or status values (`ARCHIVED` / `GEARCHIVEERD` / `DELETED`) and map to `Gearchiveerd`.
  - Items with `DRAFT` / `CONCEPT` map to `Concept`; items without an explicit status default to `Gepubliceerd`.
  - Optional category values (`INWERKEN` / `VERDIEPING`) map to `Inwerken` / `Verdieping`; when the API omits a category, no category label is rendered.
- Follows the header convention defined in `specs/features/19-cms-module-list-view/spec.md`: `AppHeader` displays `Module - <module title>` with single-line ellipsis truncation so long module titles (up to 255 characters) do not break or wrap the header bar.
- The target screens for adding/editing cases and theories (`/cms/modules/:id/cases/new`, `.../edit`, `.../details`, and `/cms/modules/:id/theories/...`) are not implemented yet.

## Constraints

- Route URL is `/cms/modules/:id`.
- Dutch UI copy only; short, literal labels matching the design and `specs/product.md`.
- Reuse existing CSS custom properties and tokens from `src/styles/global.css` and `src/theme/tokens.ts`.
- Responsive layout across desktop and mobile browsers (900px desktop breakpoint) with no horizontal overflow.
- No new dependencies.

## Requirements

### Header & page layout

- Render the existing shared `AppHeader` as-is (`variant="cms"`, `activeSection="module"`, subtitle `Kraamafdeling Oefenen`, nav links `Module` and `Accounts`, actions `Instellingen` and `Uitloggen`) with title `Module - <module title>` (single-line ellipsis truncation for long titles; falls back to `Module` while loading or if title is empty).
- Header links navigate to `/cms` (logo), `/cms/modules` (`Module`), `/cms/users` (`Accounts`), `/leesinstellingen` (`Instellingen`), and sign out (`Uitloggen`).
- Top content row shows the `<h1>` heading matching the active tab (`Casussen`, `Theorie`, or `Eindtoets`) on the left and a search input on the right (`Zoek Casus...`, `Zoek Theorie...`, or `Zoek Eindtoets...`).
- Controls toolbar directly below shows three groups:
  1. Left tab group (`role="tablist"`): `Casussen`, `Theorie`, `Eindtoets`.
  2. Center status filter group (`role="group"`): `Gepubliceerd`, `Concept`, `Gearchiveerd`.
  3. Right primary CTA button: `+ Casus toevoegen` (adapts to `+ Theorie toevoegen` / `+ Eindtoets toevoegen` per active tab), rendered only when the user has write permission for the active tab.

### Data loading & states

- Fetch module metadata, cases, and theories in parallel using the current Bearer token and `apiRequest` (treating a `null` list response safely as `[]`).
- Filter fetched cases and theories to `module_uuid === id` and order items by `sort_index` ascending.
- Show one unified loading state (`role="status"`) while the initial requests are in flight.
- When `GET /api/cms/modules/{id}` returns `404`, show `"Deze module kon niet worden gevonden."` with a `Terug naar modules` button navigating to `/cms/modules`.
- When loading fails for any other reason (network/server error), show an error alert (`role="alert"`) in Dutch with an `Opnieuw proberen` button that retries the same requests.
- When no items match the active tab/status/search, show a calm, neutral empty state (and a `Zoekopdracht wissen` button when a search query is active).

### Tabs, status filtering & search

- Switching between `Casussen`, `Theorie`, and `Eindtoets` happens in-place on `/cms/modules/:id` without changing the page route, keeping the exact same toolbar (`Casussen` / `Theorie` / `Eindtoets` tabs, `Gepubliceerd` / `Concept` / `Gearchiveerd` status filter pills, and the `+ ... toevoegen` button) across all three tabs:
  - `Casussen` shows cases where `type === 'CASE'` (or `type` omitted).
  - `Theorie` shows module theories from `GET /api/cms/theories`.
  - `Eindtoets` shows cases where `type === 'TEST'`.
- Default active tab is `Casussen` (overridable via `?tab=casussen|theorie|eindtoets`).
- Default active status filter is `Gepubliceerd` (overridable via `?status=gepubliceerd|concept|gearchiveerd`).
- Switching tabs clears the search input while keeping the currently selected status filter active.
- Search filters the active tab and status client-side by title, description, or category (case-insensitive).

### Item rows & navigation actions

- Render matching items in one single white rounded container (`--color-surface-card`, `--color-border-default`, `16px` radius) with horizontal divider-separated compact rows across all three tabs (`Casussen`, `Theorie`, `Eindtoets`), matching the grouped-list visual style of `specs/features/19-cms-module-list-view/spec.md` instead of separate large cards.
- Clicking anywhere on a row (outside the action buttons) opens **Bekijk Inhoud** at `/modules/:id/cases/:caseId` (or `/modules/:id/theories/:theoryId`), using an accessible stretched-link `<Link>` on the item title (no nested interactive elements) with visible hover and `:focus-visible` states.
- Left side of each row displays:
  - Item title as a `<Link>` (`Naamloze casus` / `Naamloze theorie` / `Naamloze eindtoets` when blank/null).
  - Compact muted metadata line with optional category label (only when provided by the API, e.g. `Inwerken` or `Verdieping`), optional `Geschatte tijd: <N> min`, and publication status badge (`Gepubliceerd` green icon, `Concept` blue ring, `Gearchiveerd` grey icon).
- Right side of each row displays 3 compact buttons positioned above the stretched link via `z-index` (rendered only when the user has write permission for that tab), followed by a subtle decorative chevron (`›`, `aria-hidden="true"`):
  - `Bewerk Inhoud` (primary): navigates to `/cms/modules/:id/cases/:caseId/edit` (or `/cms/modules/:id/theories/:theoryId/edit`).
  - `Bewerk Gegevens` (primary): navigates to `/cms/modules/:id/cases/:caseId/details` (or `/cms/modules/:id/theories/:theoryId/details`).
  - `Archiveren` (outlined secondary): opens the archive confirmation modal (when item is already `Gearchiveerd`, button renders disabled with label `Gearchiveerd` so row layout stays still).
- Read-only CMS users (without write permission for the active tab) do not see `+ ... toevoegen`, `Bewerk Inhoud`, `Bewerk Gegevens`, or `Archiveren`; they can still browse, filter, search, and click a row (`›`) to view content (`Bekijk Inhoud`).
- Clicking `+ Casus toevoegen` navigates to `/cms/modules/:id/cases/new` (`+ Eindtoets toevoegen` to `/cms/modules/:id/cases/new?type=TEST`; `+ Theorie toevoegen` to `/cms/modules/:id/theories/new`).

### Archiving (soft delete)

- Clicking `Archiveren` does not archive immediately; it opens an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`) naming the item and stating that it will be moved to `Gearchiveerd`.
- Pressing `Annuleren` or `Escape` (when not submitting) closes the dialog with no API call.
- Pressing `Archiveren` in the dialog locks buttons (`Archiveren...`), calls `DELETE /api/cms/cases/{uuid}` (or `DELETE /api/cms/theories/{uuid}` for theories), and on success updates the item's status to `Gearchiveerd` and shows a neutral confirmation banner (`"<title>" is verplaatst naar Gearchiveerd.`).
- If the archive request fails, keep the dialog open, display a Dutch error alert inside the dialog, and keep the item in its original status.

### ADHD/autism check

- **Small first step:** Defaults to `Casussen` + `Gepubliceerd` with one primary `+ Casus toevoegen` CTA visible immediately.
- **No surprises:** No auto-navigation, no new animations or sounds; switching tabs or filters updates only the list in-place.
- **Still layout:** Grouped-list rows keep a stable action layout (including disabled `Gearchiveerd` state) and header/toolbar controls do not jump on interaction.
- **Big targets:** All interactive buttons, tabs, status pills, search input, and modal actions are at least 40px tall.
- **Literal text & no guilt:** Short, concrete Dutch labels and neutral empty/error messages without blame wording.
- **Safe data:** Archiving (soft delete) always requires explicit confirmation before calling the API, and errors never drop or hide items silently.

## Acceptance Criteria

- [ ] Authenticated CMS users can access `/cms/modules/:id`; non-admin nurses are redirected to `/menu` and unauthenticated users to `/login`.
- [ ] Header reuses the existing `AppHeader` as-is (`variant="cms"`, `activeSection="module"`, `Kraamafdeling Oefenen`, `Module`, `Accounts`, `Instellingen`, `Uitloggen`) with title `Module - <module title>` truncated with a single-line ellipsis when long.
- [ ] Page loads module metadata from `GET /api/cms/modules/{id}`, cases/tests from `GET /api/cms/cases`, and theories from `GET /api/cms/theories` with the Bearer token, filtering by `module_uuid`.
- [ ] A single loading state is shown while loading; a `404` shows `"Deze module kon niet worden gevonden."` with a `Terug naar modules` button (`/cms/modules`), and other failures show an error alert with `Opnieuw proberen`.
- [ ] Tabs `Casussen`, `Theorie`, and `Eindtoets` switch content in-place, updating the heading, search placeholder, add CTA, and displayed items; switching tabs clears the search input while keeping the active status filter.
- [ ] Status filter pills `Gepubliceerd`, `Concept`, and `Gearchiveerd` filter items accurately (including soft-deleted items under `Gearchiveerd`), and honor optional `?status=` / `?tab=` query params.
- [ ] Search filters the current tab/status list and shows a neutral empty state with `Zoekopdracht wissen` when nothing matches.
- [ ] Matching items render inside one single white rounded container with horizontal divider-separated compact rows (matching `19-cms-module-list-view`), showing title, optional category/estimated time, status icon + label, 3 buttons (`Bewerk Inhoud`, `Bewerk Gegevens`, and `Archiveren` — or disabled `Gearchiveerd` on already-archived items), and a decorative `›` chevron.
- [ ] Clicking anywhere on a row (outside the action buttons) navigates to **Bekijk Inhoud** (`/modules/:id/cases/:caseId` or `/modules/:id/theories/:theoryId`) without nesting interactive HTML elements; `+ ... toevoegen`, `Bewerk Inhoud`, and `Bewerk Gegevens` navigate to their defined routes.
- [ ] Users with write permission for the active tab (`general_admin`, `company_admin`, or `CASES: WRITE` / `THEORIES: WRITE`) see `+ ... toevoegen`, `Bewerk Inhoud`, `Bewerk Gegevens`, and `Archiveren`; read-only CMS users do not see write buttons and can still click rows to view content.
- [ ] Clicking `Archiveren` requires confirmation in a modal before calling the `DELETE` soft-delete endpoint, then moves the item to `Gearchiveerd` and shows a neutral status message.
- [ ] All interactive targets are at least 40px tall, and mobile/desktop layouts have no horizontal overflow.
- [ ] Unit and component tests cover the service, screen rendering, tab/status/search filtering, write-permission gating, row/button navigation, archive confirmation flow, `404`/error retry states, and RBAC route guard.

## Out of Scope

- Building the target screens behind `+ Casus toevoegen`, `Bewerk Inhoud`, `Bewerk Gegevens`, or theory creation/editing.
- Restoring/unarchiving or permanently hard-deleting archived items.
- Reordering (`sort_index` drag-and-drop) or bulk-editing cases.
- Pagination (unless added in a future spec).
- Backend API changes for missing `CaseDto` / `TheoryDto` fields.
