# CMS module list view

## Goal

An admin can browse, search, open, and manage learning modules from `/cms/modules` in one calm, full-width overview without a sidebar, then click directly into a module's cases or trigger module create, edit, and delete actions.

## Context

- Replaces the placeholder module view currently rendered at `/cms/modules` in `src/App.tsx` and `src/screens/CmsScreen.tsx`.
- The CMS API (`/api/docs/CMS/openapi.json`) exposes:
  - `GET /api/cms/modules` returning `Module[] | null`, where each `Module` contains `uuid`, `department_uuid`, optional `department` (`{ uuid, name, description, company_uuid }`), `title` (`string | null`, max 255 chars), `description` (`string | null`), `estimated_study_time` (`number | null`), and `certificate_enabled` (`boolean`).
  - `DELETE /api/cms/modules/{id}` returning `204 No Content`. Currently this performs a hard delete in the backend (planned to become a soft delete later); there is no archive status field or archived list endpoint on `Module`.
- Users with CMS access are authenticated via `AuthContext` (`src/context/AuthContext.tsx`). Write permissions for modules are granted when `user.general_admin === true`, `user.company_admin === true`, or `user.permissions` includes `{ resource: 'MODULES', access: 'WRITE' }`.
- Reuses `AppHeader` (`src/components/AppHeader.tsx`), `apiRequest` (`src/services/apiClient.ts`), and existing UMCG design tokens and grouped-list styles in `src/theme/tokens.ts` and `src/styles/global.css`.
- Note for route alignment: `DashboardScreen.tsx` currently navigates to `/modules?status=...`; unifying dashboard links to `/cms/modules` can be coordinated alongside or after this feature.

## Constraints

- Full-width page layout under `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`), matching the calm, single-column visual system of `DashboardScreen.tsx` (no sidebar).
- Uses the grouped-list format (**Option B**): one white rounded container (`--color-surface-card`, `--color-border-default`, `16px` radius) with horizontal divider-separated rows, matching the `Recent Gewijzigd` container pattern in `src/styles/global.css`.
- No filter pills or archived tabs; only a `Zoek module...` search input.
- Clicking anywhere on a module row opens `/cms/modules/:id` (no separate `Openen` button). Uses an accessible stretched-link pattern (a real `<Link>` on the module title covering the row, with `Bewerk` and `Verwijderen` `<button>` elements positioned above it via `z-index` so interactive elements are never nested).
- All interactive targets (module row, `Zoek module...`, `+ Module toevoegen`, `Bewerk`, `Verwijderen`, confirmation dialog actions, and `Retry`) are at least 40px tall.
- Module rows handle long titles (up to 255 characters), the `Grotere tekst` reading setting, and mobile viewports (`< 900px` breakpoint) cleanly by wrapping without horizontal overflow or layout jumps.
- Still layout, literal Dutch copy only, calm neutral empty states, no unrequested animations, sounds, or auto-navigation.
- Safe data: `Verwijderen` is labeled honestly as `"Verwijderen"` (never `"Archiveren"`) and always requires an explicit confirmation naming the module before calling `DELETE /api/cms/modules/{id}`.
- No new dependencies.

## Requirements

- Render `AppHeader` with `variant="cms"`, `title="Modules"`, `activeSection="module"`, logo navigating to `/cms`, `Module` navigating to `/cms/modules`, and `Accounts` navigating to `/cms/users`.
- Keep all API calls in a dedicated module service (e.g. `src/services/moduleService.ts`) using `apiRequest` with the current Bearer token.
- Fetch modules from `GET /api/cms/modules` on mount (treating a `null` response body safely as an empty list).
- Show a single calm loading state while fetching, and an error state (`role="alert"`) with a `Opnieuw proberen` button that retries the request when loading fails.
- Render the page top bar with:
  - `<h1>` heading `"Modules"`.
  - Search input (`type="search"`, placeholder `"Zoek module..."`, accessible label `"Zoek module"`).
  - Primary button `"+ Module toevoegen"` navigating to `/cms/modules/nieuw` (rendered only when the user has module write permission).
- Filter modules client-side by `Zoek module...` (case-insensitive match on module title, and on department name when multiple departments are shown).
- Render each module as a row inside one white rounded container with dividers between rows:
  - Left side: module title as a `<Link to="/cms/modules/:uuid">` (fallback `"Naamloze module"` when `title` is `null` or whitespace-only).
  - Optional muted subtitle directly beneath the title showing `department.name` **only** when the loaded modules span more than one distinct `department_uuid` (and `department.name` is non-empty).
  - Right side: `"Bewerk"` button (primary style, navigating to `/cms/modules/:uuid/bewerken`) and `"Verwijderen"` button (outlined style, opening the delete confirmation) — both shown only when the user has module write permission — followed by a subtle decorative chevron (`›`, `aria-hidden="true"`) indicating the row opens the module.
  - Visible hover and `:focus-visible` states on the row so it unmistakably reads as clickable.
- Show calm, literal empty states inside the list container:
  - When no modules exist at all: `"Er zijn nog geen modules."`
  - When a search query matches zero modules: `"Geen modules gevonden."`
- Delete confirmation flow:
  - Clicking `"Verwijderen"` opens an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`) stating the exact module name (e.g. `"Weet je zeker dat je de module '<naam>' wilt verwijderen?"`) and warning that the module will be removed.
  - Provide two ≥40px buttons: `"Annuleren"` (closes dialog without changes) and `"Verwijderen"` (calls `DELETE /api/cms/modules/{id}`, disables buttons while pending with `"Verwijderen..."`, removes the module from the list on success, or displays an inline error alert without losing the list on failure).
- On narrow screens (`< 900px` / `< 700px`), wrap the top bar controls and row actions cleanly so all buttons stay visible, ≥40px tall, and never overflow horizontally.
- Header convention for `/cms/modules/:id` (downstream screen): display `Module - <name>` in `AppHeader` with single-line ellipsis truncation so long module names do not break or wrap the header bar, while showing the full module title inside the page when needed.

## Acceptance Criteria

- [ ] Navigating to `/cms/modules` as a CMS user renders `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`) and fetches modules from `GET /api/cms/modules` with the Bearer token.
- [ ] While loading, a single loading state is shown; if loading fails, an error alert with a retry button re-fetches `GET /api/cms/modules`.
- [ ] Loaded modules render inside a single white rounded container with horizontal divider rows (no sidebar, no filter pills).
- [ ] Each row shows only the module name (or `"Naamloze module"` if blank/null), plus a muted department name underneath only when modules belong to more than one department.
- [ ] Clicking anywhere on a module row (outside `Bewerk` and `Verwijderen`) navigates to `/cms/modules/:id` without nesting interactive HTML elements.
- [ ] Typing in `Zoek module...` filters the displayed rows immediately; empty lists show `"Er zijn nog geen modules."` and unmatched searches show `"Geen modules gevonden."`.
- [ ] Users with module write permission (`general_admin`, `company_admin`, or `MODULES: WRITE`) see `+ Module toevoegen` (navigates to `/cms/modules/nieuw`), `Bewerk` (navigates to `/cms/modules/:id/bewerken`), and `Verwijderen`; read-only CMS users do not see write buttons.
- [ ] Clicking `Verwijderen` opens a confirmation dialog naming the module; confirming calls `DELETE /api/cms/modules/{id}` and removes the module on success, while cancelling leaves data untouched and API errors display an alert without clearing the list.
- [ ] Long module names (up to 255 characters), `Grotere tekst`, and narrow viewports (`< 900px`) wrap cleanly with all interactive targets ≥40px tall and no horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover `moduleService`, list rendering, fallback title, multi-department subtitle visibility, search filtering, write-permission gating, row navigation, delete confirmation/error handling, and loading/error retry states.

## Out of Scope

- Building the module create and edit form screens (`/cms/modules/nieuw` and `/cms/modules/:id/bewerken`) — this feature only wires up navigation to those routes.
- Building the module detail / cases list screen (`/cms/modules/:id`) — this feature only wires up navigation to it.
- Changing the backend `DELETE /api/cms/modules/{id}` endpoint from hard delete to soft delete, or adding an archived modules view.
- Adding a horizontal module selector to `DashboardScreen.tsx` (separate future feature).
- Nurse-side module selection or changes to `/menu`.
- Filter pills, sorting controls, or pagination.
