# CMS module case list — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Do not edit `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, `src/screens/CmsModulesScreen.tsx`, `src/components/DeleteModuleDialog.tsx`, or existing `data-testid` attributes.
- Do not add placeholder routes for create/edit/details or `/leesinstellingen` in `src/App.tsx` (only add `/cms/modules/:id`).
- Do not render separate large cards; reuse the Spec 19 grouped-list container (`.modules-list-card`, `.modules-list`, `.modules-row`) with stretched-link rows and no nested interactive elements.
- Do not invent or default a category label when the API omits `category`.
- Do not add animations, sounds, or automatic navigation.

## Permissions and CMS cases service

- [x] Add `hasCaseWriteAccess(user: AuthUser | null): boolean` and `hasTheoryWriteAccess(user: AuthUser | null): boolean` in `src/services/authService.ts` via a shared internal write-permission helper (`general_admin`, `company_admin`, or matching `CASES`/`THEORIES` `WRITE` permission).
- [x] Create `src/services/cmsCasesService.ts` reusing `CmsModuleDto` (`moduleService.ts`) and `CmsCaseDto` / `CmsTheoryDto` (`dashboardService.ts`).
- [x] Implement `getCmsModule`, `listCmsCases`, `listCmsTheories`, and `getCmsModuleContent` using `apiRequest` with Bearer token, normalizing `null` list bodies to `[]`, filtering by `module_uuid === id`, splitting `CASE` / `TEST` / theory, and sorting by `sort_index` ascending.
- [x] Implement `archiveCmsItem` calling `DELETE /api/cms/cases/{uuid}` for cases/final tests and `DELETE /api/cms/theories/{uuid}` for theories.
- [x] Implement pure helpers `resolveCmsItemStatus` (soft-delete flags + status values, defaulting to `'published'`), `formatCaseCategory` (returning `null` when omitted), `parseTabQueryParam`, `parseStatusQueryParam`, `filterCmsModuleItems`, `isNotFoundError`, and `mapCmsCasesError`.

## Styles (`src/styles/global.css`)

- [x] Add `.cms-cases-toolbar`, `.cms-cases-pill-group`, `.cms-cases-pill` (`min-height: 44px`), and `.cms-cases-pill--active` styles aligned with existing UMCG tokens.
- [x] Add `.cms-cases-row-meta`, `.cms-cases-status-badge`, `.cms-cases-status-icon` (`--published`, `--draft`, `--archived`), and `.cms-cases-empty-wrap` styles on top of the reused `.modules-*` grouped-list classes.
- [x] Add responsive rules at `@media (max-width: 900px)` and `@media (max-width: 700px)` so the toolbar, search input, pills, and compact rows wrap cleanly with `>= 44px` targets and zero horizontal overflow.

## Archive dialog and row components

- [x] Create `src/components/CmsArchiveDialog.tsx` using `.modal-backdrop`, `.modal-card`, `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.
- [x] Display literal Dutch heading (`Casus archiveren` / `Theorie archiveren` / `Eindtoets archiveren`), item name confirmation body, neutral helper text, optional inline `role="alert"` error, and `>= 44px` `"Annuleren"` / `"Archiveren"` (`"Archiveren..."` with fixed `min-width`) buttons.
- [x] Focus `"Annuleren"` on open and allow `Escape` or backdrop cancellation only when `!isArchiving`.
- [x] Create `src/components/CmsModuleItemRow.tsx` inside `.modules-row` with stretched `<Link>` to **Bekijk Inhoud** (`/modules/:id/cases/:caseId` or `/modules/:id/theories/:theoryId`), compact metadata + status icon/label, write-gated `Bewerk Inhoud`, `Bewerk Gegevens`, and `Archiveren` (disabled `Gearchiveerd` when archived) buttons above the link (`z-index: 1`), and decorative `›`.

## Screen and routing

- [x] Create `src/screens/CmsModuleCasesScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Module - <title>"` or `"Module"`, `activeSection="module"`) identically across loading, `404`, error, and ready states.
- [x] Implement initial parallel fetch with unified loading state (`role="status"`), `404` state (`"Deze module kon niet worden gevonden."` + `"Terug naar modules"` → `/cms/modules`), and general error state (`role="alert"` + `"Opnieuw proberen"` retry).
- [x] Implement top heading + search input (`Zoek Casus...` / `Zoek Theorie...` / `Zoek Eindtoets...`) and the 3-group toolbar (`Casussen`/`Theorie`/`Eindtoets` tabs, `Gepubliceerd`/`Concept`/`Gearchiveerd` status pills, and write-gated `+ ... toevoegen` CTA) shared identically across all 3 tabs.
- [x] Initialize active tab and status from `?tab=` / `?status=` query params, clear search while preserving status when switching tabs, and show neutral empty states (with `"Zoekopdracht wissen"` when searching).
- [x] Wire `CmsArchiveDialog` to `archiveCmsItem`: on success update item status to `'archived'`, show `"<title>" is verplaatst naar Gearchiveerd.`, and focus the `<h1>` heading; on cancel return focus to the row's `Archiveren` button; on error keep the dialog open with an alert and preserve the item's status.
- [x] Add CMS-guarded `/cms/modules/:id` route rendering `<CmsModuleCasesScreen />` in `src/App.tsx`.

## Tests

- [x] Create `__tests__/cmsCasesService.test.ts` covering `hasCaseWriteAccess`, `hasTheoryWriteAccess`, `getCmsModuleContent` (Bearer token, `null` handling, `module_uuid` filtering, `CASE`/`TEST`/theory split, `sort_index` ordering, omitted category), `resolveCmsItemStatus` (soft-delete flags + statuses), `archiveCmsItem` (`DELETE` endpoints), `filterCmsModuleItems`, query param parsers, and error mapping.
- [x] Create `__tests__/CmsModuleCasesScreen.test.tsx` covering loading, `404` + `"Terug naar modules"`, error + `"Opnieuw proberen"` retry, `AppHeader` title, grouped-list rendering, tab switching (clearing search, keeping status), status filtering, `?tab=`/`?status=` query params, live search + clear search, write vs. read-only permission gating, stretched-link row navigation (`Bekijk Inhoud`) + CTA/edit navigation, archive dialog (cancel + focus, pending state, success + move to `Gearchiveerd` + disabled state, error preservation), and `/cms/modules/:id` RBAC route guard.

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all interactive targets (tabs, status pills, search input, `+ ... toevoegen`, row link, `Bewerk Inhoud`, `Bewerk Gegevens`, `Archiveren`, `Opnieuw proberen`, `Terug naar modules`, `Zoekopdracht wissen`, modal buttons) are at least 40px (`44px`) tall.
- [ ] Verify switching tabs, filtering, loading/retry, and `"Archiveren"` → `"Archiveren..."` do not shift or jump surrounding layout, and narrow screens (`< 900px`) have no horizontal overflow.
- [x] Verify no new animations, sounds, or automatic navigation were added.
- [x] Verify all new user-facing labels and messages are short, literal, calm, and in Dutch, with no guessed category labels when omitted by the API.
- [x] Verify archiving always requires explicit confirmation naming the item and never loses or alters item status on API failure.
