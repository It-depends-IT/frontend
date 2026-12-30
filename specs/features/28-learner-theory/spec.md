# Theorie bekijken (verpleegkundige)

## Goal

Let a logged-in nurse click "Theorie bekijken" on `/menu`, pick a module for their department, browse or search the published theory items in that module, and read each item with previous/next navigation. Direct links to `/modules/:moduleId/theories/:theoryId` (including previews from the CMS) should open the reading screen directly.

## Context

- In `src/screens/HomeScreen.tsx`, `data-testid="menu-theory-button"` currently shows a placeholder message instead of navigating.
- All learner routes require a logged-in user (`user !== null`). Unauthenticated users go to `/login`, and users with a pending 2FA challenge go to `/login/2fa`, matching `/modules` in `src/App.tsx`. Allowing logged-in CMS admins as well keeps the existing "Bekijk Inhoud" link in `src/components/CmsModuleItemRow.tsx` (`/modules/:moduleId/theories/:theoryId`) working.
- Auth uses the `__Host-session` HttpOnly cookie sent by `apiRequest` (`credentials: 'include'`) in `src/services/apiClient.ts`. Do not pass a Bearer token or read tokens from browser storage.
- Live endpoints verified against `/api/courses/openapi.json`:
  - `GET /api/courses/modules` returns published `CourseModule[]` for the user's department.
  - `GET /api/courses/modules/{moduleId}` returns one `CourseModule`.
  - `GET /api/courses/modules/{moduleId}/theory` returns `Theory[] | null` ordered by `sort_index` (only `PUBLISHED` items are returned to trainees).
  - `GET /api/courses/modules/{moduleId}/theory/{theoryId}` returns one `Theory` with fields: `uuid`, `module_uuid`, `name` (`string | null`), `description` (`string | null`, plain text or sanitized TipTap HTML), `estimated_study_time` (`number | null`), `sort_index` (`number`), `status` (`'PUBLISHED' | 'CONCEPT' | 'ARCHIVED'`), `created_at`, `updated_at`.
- The backend has no progress or read-tracking endpoint for theory. Theory is read-only reference material.
- Reuse existing UI pieces so the screens match the rest of the nurse flow: `AppHeader` (`variant="nurse"`), `RichTextContent`, `richTextToPlainText`, and the existing layout classes/tokens in `src/styles/global.css` and `src/theme/tokens.ts` (`menu-page`, `menu-card`, `overview-page`, `overview-grid`, `overview-card`, `case-main`, `case-surface-card`).

## Constraints

- Routes:
  - `/theorie` for module selection
  - `/modules/:moduleId/theories` for the module theory overview
  - `/modules/:moduleId/theories/:theoryId` for reading a theory item
- Never add static or dummy fallback data (no placeholder modules like `DRAFT_MODULES`, no fake theory items). Always use live API responses and show a normal empty or error state when needed.
- All user-facing text must be in Dutch, short, concrete, and literal.
- Reuse existing CSS custom properties in `src/styles/global.css` and tokens in `src/theme/tokens.ts`.
- Layouts must work on desktop (>= 900px), mobile (< 900px), and up to 200% (640px) and 400% (320px) zoom with no horizontal page overflow.
- All clickable controls (buttons, links, search input, pagination) must be at least 40px tall.
- No new packages.
- Keep API calls in `src/services/coursesService.ts`, pure logic in `src/utils/`, and UI in `src/screens/` and `src/components/`.

## Requirements

### Main menu (`/menu`)

- Clicking `data-testid="menu-theory-button"` in `src/screens/HomeScreen.tsx` navigates to `/theorie`.

### Module picker (`/theorie`)

- Build a reusable module picker component (so the upcoming Eindtoets spec can reuse it instead of copying `ModulesScreen`).
- Show `AppHeader` (`variant="nurse"`, `title="Theorie"`, `onSettingsClick` -> `/instellingen`, `onHelpClick` matching `HomeScreen` and `ModulesScreen`).
- Show a `← Terug naar menu` button pointing to `/menu` and an `<h1>` heading: `Kies een module voor theorie`.
- Load modules with `listModules()` (`GET /api/courses/modules`), treating `null` safely as `[]`.
- Handle loading (`role="status"`), error (`role="alert"` via `mapCoursesError` + `Opnieuw proberen` button), and empty (`Er zijn nog geen modules beschikbaar voor jouw afdeling.`) states.
- Render only the real modules returned by the API inside `menu-card`, plus the decorative illustrations (`mother-illustration.png` and `baby-illustration.png` with `aria-hidden="true"`). Clicking a module opens `/modules/:moduleId/theories`.

### Theory overview (`/modules/:moduleId/theories`)

- Show `AppHeader` (`variant="nurse"`, `title={moduleTitle || 'Theorie'}`).
- Show `← Terug naar modules` navigating to `/theorie`.
- Show `<h1>` `Theorie bekijken` and subtitle `Lees de theorie in je eigen tempo. De tijden zijn een schatting.`
- Load `getModule(moduleId)` and `listModuleTheories(moduleId)` (`GET /api/courses/modules/{moduleId}/theory`) in parallel, treating `null` as `[]` and keeping the `sort_index` order.
- Show one loading state (`role="status"`) while fetching, and an error alert (`role="alert"`) with `Opnieuw proberen` and `Terug naar modules` on failure.
- Show a toolbar with the item count (`X van Y onderwerpen` or `1 van 1 onderwerp`) and a search input (`type="search"`, `aria-label="Zoek op onderwerp"`, placeholder `Zoek op onderwerp…`) that filters client-side by title and plain-text description.
- Render matching items in `overview-grid` with 6 items per page and pagination when more than 6 match. Each card displays a `Theorie` badge, title (fallback `Naamloze theorie`), short plain-text description preview (clamped to 2-3 lines if present), optional `Geschatte tijd: <N> min`, and a `Lees theorie` button pointing to `/modules/:moduleId/theories/:theoryId`.
- When a module has no published theory items, show `Er is nog geen theorie beschikbaar voor deze module.`
- When a search has no matches, show `Geen theorie gevonden voor deze zoekopdracht.` with a `Zoekopdracht wissen` button.

### Theory reader (`/modules/:moduleId/theories/:theoryId`)

- Show `AppHeader` (`variant="nurse"`, `title={theoryName || 'Theorie'}`).
- Load `getModule(moduleId)`, `getModuleTheory(moduleId, theoryId)`, and `listModuleTheories(moduleId)` (used for previous/next links; if the list call fails while the detail succeeds, still show the theory content).
- Show one loading state (`role="status"`) while fetching, and an error alert (`role="alert"`) with `Opnieuw proberen` and `Naar overzicht` (`/modules/:moduleId/theories`) on failure.
- Render a single reading column matching `CasePracticeScreen`:
  - Back button `← Terug naar overzicht` pointing to `/modules/:moduleId/theories`.
  - Eyebrow `THEORIE` (with the module title if available), `<h1>` theory title, and optional `Geschatte tijd: <N> min`.
  - Main card (`case-surface-card`) rendering `theory.description` via `RichTextContent`, or `Er is nog geen tekst toegevoegd aan dit onderdeel.` if empty/null.
  - Bottom bar (`case-footer`) with `Vorige theorie` on the left (disabled on the first item so the layout stays still), `Onderdeel X van Y` in the middle when the list is loaded, and `Volgende theorie` on the right (or `Naar overzicht` on the last item).

### ADHD/autism check

- One clear first step on each screen: pick a module, pick a topic, read.
- No auto-navigation, popups, animations, or sounds.
- Searching, paginating, and moving between items do not shift the header or jump the layout.
- All buttons, links, inputs, and pagination controls are at least 40px tall.
- Short, literal Dutch labels and neutral empty/error messages without blame wording.
- Pure read-only flow with no risk of losing data.

## Acceptance Criteria

- [ ] Clicking "Theorie bekijken" on `/menu` navigates to `/theorie`.
- [ ] Unauthenticated users hitting `/theorie`, `/modules/:moduleId/theories`, or `/modules/:moduleId/theories/:theoryId` redirect to `/login` (or `/login/2fa` with a pending 2FA challenge).
- [ ] `/theorie` loads live modules from `GET /api/courses/modules` with no dummy modules, handles loading/error/empty states, and opens `/modules/:moduleId/theories`.
- [ ] `/modules/:moduleId/theories` loads the module and its theories, supports search and pagination (6 per page), shows neutral empty states, and opens `/modules/:moduleId/theories/:theoryId`.
- [ ] `/modules/:moduleId/theories/:theoryId` renders sanitized rich text through `RichTextContent`, shows optional study time, supports `Vorige theorie` / `Volgende theorie` / `Naar overzicht`, and works when opened directly from a CMS link.
- [ ] Desktop, mobile, and 200%/400% zoom views have no horizontal overflow and all click targets are at least 40px.
- [ ] Unit and component tests in `__tests__/` cover `coursesService` theory calls, `HomeScreen` navigation, module picker, theory overview, and theory reader.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- CMS theory create/edit screens (`/cms/modules/:id/theories/...`).
- Read-progress or completion tracking for theory items (not supported by the backend).
- Changes to `/modules` (`ModulesScreen`) or case practice flows.
- PDF export or print stylesheets.
