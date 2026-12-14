# Admin dashboard

## Goal

An admin sees at a glance how many cases, theory pages, or final tests are published, in concept, or archived (overall or per module), and which items were changed last, so they can jump straight to their work.

## Context

- The CMS dashboard lives at `/cms` (with `/cms/dashboard` redirecting to `/cms`), guarded by `hasCmsAccess(user)`.
- The CMS API (`https://test.kube.homelabserver.dev/api/docs/CMS/openapi.json`) exposes:
  - `GET /api/cms/modules`
  - `GET /api/cms/cases` (`PUBLISHED` + `CONCEPT`) and `GET /api/cms/cases?status=ARCHIVED`
  - `GET /api/cms/theories` (`PUBLISHED` + `CONCEPT`) and `GET /api/cms/theories?status=ARCHIVED`
  - `Case` (`type: CASE | TEST`) and `Theory` both include `status` (`PUBLISHED | CONCEPT | ARCHIVED`), `created_at`, and `updated_at`.
  - Empty lists may be serialized as JSON `null` by the Go backend and must be normalized to `[]`.

## Constraints

- Use the shared CMS `AppHeader` (`title="Dashboard"`, links to `/cms`, `/cms/modules`, `/cms/users`, `/leesinstellingen`, and `Uitloggen`).
- The heading reads `"Welkom <name>"` using `name_first` and `name_last` (or `"Welkom"` if unavailable).
- Fetch modules, active/archived cases (and final tests), and active/archived theories in parallel once on load (and on Retry), normalizing `null` responses to `[]`.
- Provide two horizontal arrow selectors above the three status cards:
  1. **Module selector (default size):** cycles through `"Alle modules"` followed by each CMS module (`title`, fallback `"Naamloze module"`), filtering the three status counts to the selected module (or all modules).
  2. **Content-type selector (compact/smaller size):** cycles through `"Casussen"`, `"Theorie"`, and `"Eindtoetsen"`, updating the three status card headings and counts.
- Both arrow selectors keep fixed-width value slots so switching options never shifts the layout, and all buttons are at least 40px tall.
- "Recent Gewijzigd" lists at most five items (Casus, Theorie, or Eindtoets), sorted newest first by `updated_at` (with `created_at` fallback), so any newer change drops the oldest item off the list.
- Format dates as `"Vandaag"`, `"Gisteren"`, `dd-mm-yyyy`, or `"Datum onbekend"` when missing.
- Dutch texts only. No new dependencies.

## Requirements

- Show a single loading state for the dashboard content while the CMS API requests are loading.
- When a CMS API request fails, show an error state with a `Retry` button that repeats the same requests.
- Show three status cards in fixed order: **Gepubliceerd**, **Concept**, **Gearchiveerd**, with counts (including `0`) accurately reflecting `PUBLISHED`, `CONCEPT`, and `ARCHIVED` from the backend for the selected module and content type.
- Card action button navigates to `/cms/modules` when `"Alle modules"` is selected (`"Ga naar modules"`), or `/cms/modules/<moduleId>?tab=<casussen|theorie|eindtoets>&status=<gepubliceerd|concept|gearchiveerd>` when a specific module is selected (`"Ga naar module"`).
- "Recent Gewijzigd" row buttons navigate directly to the actual CMS destination:
  - Active Casus / Eindtoets → `/cms/modules/<moduleId>/cases/<id>/edit`
  - Archived Casus / Eindtoets → `/cms/modules/<moduleId>?tab=<casussen|eindtoets>&status=gearchiveerd`
  - Theorie → `/cms/modules/<moduleId>?tab=theorie&status=<gepubliceerd|concept|gearchiveerd>`
- Show `"Er zijn nog geen wijzigingen."` when no recent items exist.
- Keep the layout calm and still; no new popups, animations, or automatic navigation.

## Acceptance Criteria

- [x] Shared CMS `AppHeader` is shown with `Dashboard`, `Module`, `Accounts`, `Instellingen`, and `Uitloggen`.
- [x] Heading reads `"Welkom <name>"` (or `"Welkom"` if unavailable).
- [x] Module arrow selector switches between `"Alle modules"` and each CMS module, updating the status counts without refetching or shifting layout.
- [x] Smaller content-type arrow selector switches between `"Casussen"`, `"Theorie"`, and `"Eindtoetsen"`, updating status card titles and counts.
- [x] Three cards in order (**Gepubliceerd**, **Concept**, **Gearchiveerd**) show accurate counts (including `0`) fetched from active + `?status=ARCHIVED` CMS endpoints.
- [x] Card buttons navigate to `/cms/modules` (all modules) or `/cms/modules/<moduleId>?tab=<tab>&status=<status>` (selected module).
- [x] "Recent Gewijzigd" shows at most 5 items sorted newest first by `updated_at` / `created_at` with `"Bekijk Casus"`, `"Bekijk Theorie"`, or `"Bekijk Eindtoets"` leading directly to the item's CMS route.
- [x] Empty list shows `"Er zijn nog geen wijzigingen."`; loading and error/Retry states work cleanly including when the backend returns `null` for empty arrays.
