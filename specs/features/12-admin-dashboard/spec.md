# Admin dashboard

## Goal

An admin sees at a glance how many cases are published, in draft or archived, and which cases or theory pages were changed last, so they can pick up their work quickly.

## Context

- Account roles, login routing and account creation are outside this spec.
- The CMS API (`http://localhost:5030/swagger/index.html?urls.primaryName=CMS+API`) exposes `GET /api/cms/cases` and `GET /api/cms/theories`, not a dedicated `/api/admin/dashboard` endpoint.
- The case module, case editor, theory screen, accounts screen and reading settings screen are not implemented yet.

## Constraints

- Assume the user is already logged in as an admin. Who gets here and how is handled by the login feature.
- The top bar shows the UMCG logo with "Dashboard" / "Administratie", navigation links "Modules" and "Accounts", and actions "Leesinstellingen" and "Uitloggen".
- The name in the heading comes from the current user (`name_first` and `name_last`). If name data is missing, show only "Welkom".
- Data comes from the CMS API via `GET /api/cms/cases` and `GET /api/cms/theories` with the current Bearer token, combined into one dashboard response containing the three case counts and the recent items:
  - `counts.published` for Gepubliceerd
  - `counts.draft` for Concept
  - `counts.archived` for Gearchiveerd
  - `recentItems` with `id`, `title`, `type` (`casus` or `theorie`) and `changedAt` (`string | null`)
- Counts are for Casussen only (`type === 'CASE'`, excluding `TEST` / Eindtoets).
- Current CMS API gap — case publication status: `CaseDto` does not yet include a publication status field (`PUBLISHED` / `DRAFT` / `ARCHIVED`). When a publication status field is present on a case, map it to `published`, `draft`, or `archived`; when absent, count the case under `published` (`Gepubliceerd`) so existing CMS cases are shown accurately while `draft` and `archived` default to `0`.
- Current CMS API gap — modification timestamps: `CaseDto` and `TheoryDto` do not yet include an `updated_at` / `changed_at` field. When a timestamp is present, sort newest first and format as "Vandaag", "Gisteren" or `dd-mm-yyyy`; when absent (`null`), place undated items after dated items and show "Datum onbekend".
- "Recent Gewijzigd" lists at most five cases or theory pages, sorted newest first.
- Dates other than Today or Yesterday use `dd-mm-yyyy`, for example `21-11-2026`.
- Dutch texts only. Colours, fonts and spacing as in the design.
- No new dependencies.

## Requirements

- Render the admin header bar with the UMCG logo, "Dashboard" / "Administratie", "Modules" (`/modules`), "Accounts" (`/accounts`), "Leesinstellingen" (`/leesinstellingen`), and "Uitloggen" (logs out the current session).
- Show a single loading state for the dashboard content while the CMS API requests are loading.
- When either CMS API request fails, show an error state with a Retry button that retries the same requests.
- Show a count of 0 for a status that has no matching cases.
- Show each status card with its status icon (green check circle for Gepubliceerd, blue outline circle for Concept, grey circle for Gearchiveerd), stacked title ("Casussen" + status), underlined count, and full-width primary "Ga naar modules" button.
- Show "Er zijn nog geen wijzigingen." when the recent-items list is empty.
- Sort recent items by `changedAt` newest first (undated items last) and show at most five items.
- Format `changedAt` as "Vandaag" on the change date, "Gisteren" on the previous date, `dd-mm-yyyy` for older dates, or "Datum onbekend" when the API does not provide a timestamp.
- Show each recent row with the title and inline type label ("Casus" or "Theorie"), the date below it, a bottom divider line, and a solid primary "Bekijk Casus" or "Bekijk Theorie" button.
- Make "Bekijk Casus" navigate to `/modules/casus/<id>`.
- Make "Bekijk Theorie" navigate to `/modules/theorie/<id>`.
- Keep the layout calm and stable while loading or retrying; do not add popups or automatic navigation.

## Acceptance Criteria

- [x] The top bar displays the UMCG logo, "Dashboard" / "Administratie", "Modules", "Accounts", "Leesinstellingen", and "Uitloggen".
- [x] The heading reads "Welkom <name>" with the name of the current user (or "Welkom" if unavailable).
- [x] Three cards, in this order: Casussen Gepubliceerd, Casussen Concept, Casussen Gearchiveerd. Each shows its status icon, its current count (a count of 0 is still shown) with an underline divider, and a "Ga naar modules" button.
- [x] Pressing "Ga naar modules" navigates to `/modules?status=<gepubliceerd|concept|gearchiveerd>`, matching the card.
- [x] Dashboard data is loaded from `GET /api/cms/cases` and `GET /api/cms/theories` using the Bearer token.
- [x] "Recent Gewijzigd" shows at most five most recently changed items, newest first. Each row has the title, the inline type ("Casus" or "Theorie"), when it changed ("Vandaag", "Gisteren", `dd-mm-yyyy`, or "Datum onbekend") and a solid button "Bekijk Casus" or "Bekijk Theorie".
- [x] "Bekijk Casus" navigates to `/modules/casus/<id>` and "Bekijk Theorie" navigates to `/modules/theorie/<id>`.
- [x] If there are no recent items, show "Er zijn nog geen wijzigingen.".
- [x] While the dashboard loads, show a loading state instead of cards and recent items. If loading fails, show an error with a Retry button.

## Out of Scope

- Login, redirects after login and checking that the user is an admin.
- Account roles, login routing and account creation are outside this spec.
- Backend API changes (adding case publication status and modification timestamps to `CaseDto`/`TheoryDto`).
- The screens behind the buttons and header links (module case list, case editor, theory, accounts, reading settings). This screen only navigates to their routes, even if they do not exist yet.
- Creating, editing or archiving cases from the dashboard.
- Counts for Theorie, Eindtoets or Accounts.
- Charts, date ranges or filters.
- Notifications, certificate settings and multiple hospitals.
