# CMS modular case editor — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Only add `@xyflow/react` and `@dagrejs/dagre` as new npm dependencies (install with `pnpm add` outside sandbox on Windows).
- Do not persist free-form `x, y` coordinates; compute all desktop node positions deterministically via `@dagrejs/dagre`.
- Do not list `Situatie` in the `Stappen` add-modal, do not render `Begrippenlijst`, and do not add extra helper copy beside `Introductie` or in view mode.
- Do not call steps `"Modules"` anywhere in the UI (use `"Stappen"` / `"Stap"`).
- Do not send unsupported extra fields on live `*Input` payloads (`additionalProperties: false` in `/api/docs/CMS/openapi.json`).
- Do not modify `CmsCaseFormScreen.tsx`, `CmsCaseForm.tsx`, `CmsModuleFormScreen.tsx`, `CmsModulesScreen.tsx`, `CmsModuleCasesScreen.tsx`, nurse screens, or existing `data-testid` attributes.
- Do not add animations, sounds, or automatic navigation.

## Dependencies and icon assets

- [x] Install `@xyflow/react` and `@dagrejs/dagre` (and TypeScript types if required) in `package.json`.
- [x] Download Figma Frame 70 icon assets (or matching UMCG SVGs) into `src/assets/icons/`.
- [x] Create `src/components/CaseStepIcon.tsx` rendering consistent `aria-hidden="true"` icons for `Introductie`, `Situatie`, `Vraag`, `Meerkeuzevraag`, `Beslismoment`, `Casus Afgerond`, and `Casus Beëindigd`.

## Pure graph utilities, draft storage, and viewport hook

- [x] Create `src/utils/useMediaQuery.ts` exporting `useIsDesktop()` matching `(min-width: 900px)` with safe jsdom fallback.
- [x] Create `src/utils/caseEditorDraftStorage.ts` implementing `saveCaseEditorDraft`, `loadCaseEditorDraft`, and `clearCaseEditorDraft` in `sessionStorage` keyed by `caseId`.
- [x] Create `src/utils/caseGraph.ts` with `CaseEditorGraph` types and `buildCaseGraph` mapping `Case.background_text` → fixed `Situatie` (`Startstap`), `Question` (`TRUE_FALSE`/`IMAGE` → `Vraag`, `MULTIPLE_CHOICE` → `Meerkeuzevraag`, `is_branching` → `Beslismoment`), and `Option` (`next_question_uuid` + `ends_case` + `is_correct`) → edges and virtual `Casus Afgerond` / `Casus Beëindigd` end cards.
- [x] Implement `deriveGroupedEdges` (collapsing multiple `Beslismoment` answers pointing to the same target into `"N antwoorden"`), `truncateOptionLabel` (~18–20 chars + `…`), `getReachableNodeIds`, `wouldCreateCycle` (strict DAG), and `evaluatePublishReadiness` (reachable steps, no unlinked answers, reachable `Casus Afgerond`).
- [x] Implement immutable graph mutations: `insertStepOnEdge`, `addBranchOrNextStep` (reusing unlinked `Beslismoment` answers or creating placeholders; allowing multi-answer same target; blocking cycles), `unlinkEdge` (preserving written answer text), `reattachOrphanStep`, `renameStep` (ignoring fixed cards), `swapNonStartSteps` (preserving written `Beslismoment` answers while unlinking incompatible outgoing arrows), `deleteStep` (linear auto-bridge, branching disconnect into `Losgekoppeld`, terminal clear `ends_case = false`), and `computeDagreLayout`.

## CMS case editor API service

- [x] Create `src/services/cmsCaseEditorService.ts` reusing `cmsCasesService.ts` helpers and `apiRequest`.
- [x] Implement `loadCmsCaseEditorData(token, moduleId, caseId)` fetching module, case (returning `404` on `module_uuid !== moduleId`), questions, and options in parallel and building `CaseEditorGraph`.
- [x] Implement `saveCmsCaseStructure` diffing added/updated/deleted questions and options against `/api/cms/questions`, `/api/cms/options`, and `PUT /api/cms/cases/{id}` (respecting `additionalProperties: false`, preserving untouched question `description` content, and creating new questions before wiring `next_question_uuid` / `start_question_uuid` before deleting removed records).
- [x] Implement `clonePublishedCaseToDraft` creating a new `Concept` copy with the exact clean case `name` (never appending `(v2)`), deep-copying questions and options with remapped UUIDs, and setting `start_question_uuid` on the new copy without touching the published case.
- [x] Implement `saveCmsCaseDetails` updating metadata (`name`, `estimated_study_time`, and optional `category`/`status` when supported) via `PUT /api/cms/cases/{id}`, plus `mapCaseEditorError`.

## Styles (`src/styles/global.css`)

- [x] Add `.cms-editor-*` styles using existing UMCG tokens for the page header, metadata line, CMS version pill, still-layout toolbar, fixed `Introductie` card, React Flow dot-grid canvas, UMCG step cards (`default`, `selected`, dashed `Losgekoppeld`), floating `<NodeToolbar>`, edge answer pills, floating edge toolbar, zoom/`Uitlijnen` controls, `Stappen` modal (blue selected highlight), `Gegevens bewerken` modal, and mobile vertical list (`< 900px`).
- [x] Ensure every interactive target is at least `40px` (`44px` preferred) and mobile/desktop layouts have zero horizontal overflow.

## Modals, dialogs, desktop canvas, and mobile outline

- [x] Create `src/components/CaseEditorStepModal.tsx` (`Stappen` modal) with 5 addable types (`Vraag`, `Meerkeuzevraag`, `Beslismoment`, `Casus Afgerond`, `Casus Beëindigd` — never `Situatie`; 3 non-terminal types when inserting mid-edge), `Nieuwe stap` tab, and cycle-free `Bestaande stap koppelen` tab (no answer picker or answer text input).
- [x] Create `src/components/CaseEditorDetailsModal.tsx` (`Gegevens bewerken` modal) with `Naam`, `Categorie`, `Geschatte tijd`, and one-way `Publicatiestatus` (`Concept` → `Gepubliceerd` disabled with literal Dutch reason when `!readiness.ready`; `Gepubliceerd` metadata editable in-place with status locked).
- [x] Create `src/components/CaseEditorActionDialogs.tsx` containing accessible dialogs for `Hernoemen`, `Wissel van plaats`, `Koppel opnieuw`, `Verbinding verwijderen` (single or grouped multi-answer unlinking), `Stap verwijderen` (linear/branch/terminal copy), `Nieuwe conceptversie aanmaken`, and `Niet-opgeslagen wijzigingen` (`Blijf bewerken` / `Verwerpen` / `Opslaan`).
- [x] Create `src/components/CaseEditorFlowCanvas.tsx` mounting `@xyflow/react` with custom `CaseFlowNode` (`<NodeToolbar>` overlay), custom `CaseFlowEdge` (arrowheads, truncated/grouped answer pills with full text tooltip/ARIA, clickable midpoint `+` opening edge toolbar), bottom-left zoom + `Uitlijnen` controls, strict-DAG drag-to-connect, and drag-to-swap on non-start nodes.
- [x] Create `src/components/CaseEditorMobileList.tsx` rendering the vertical outline list (`< 900px`) with outgoing connection rows (`+ Tussenvoegen` / `Verbinding verwijderen`) and expanded in-card `>= 40px` actions (`Koppel opnieuw`, `Hernoemen`, `Wissel van plaats`, `+ Tak toevoegen` / `+ Vervolgstap`, `Verwijderen`).

## Screen and routing

- [x] Create `src/screens/CmsCaseEditorScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Module - <title>"` or `"Module"`, `activeSection="module"`) identically across loading, `404`, error, and ready states.
- [x] Wire view mode (`Structuur bewerken` + `Gegevens bewerken` for write users, hidden on `Gearchiveerd` with archived banner, view-mode card clicks showing `"De inhoudseditor voor '<naam>' wordt in een volgende stap toegevoegd."`), structure edit mode (`Wijzigingen opslaan`, `Annuleren`, `Ongedaan maken`, `Ctrl+Z`/`Cmd+Z`, publish-readiness pill), `sessionStorage` draft recovery banner, fixed `Introductie` card, `useIsDesktop()` switch, and all modals/dialogs.
- [x] Update `/cms/modules/:id/cases/:caseId/edit` in `src/App.tsx` to render `<CmsCaseEditorScreen />` for all authenticated CMS users (`hasCmsAccess(user)`), keeping `/cms/modules/:id/cases/new` on `GuardedCmsCaseFormRoute`.

## Tests

- [x] Create `__tests__/caseGraph.test.ts` covering graph construction, grouped edges, cycle blocking, publish-readiness checks, all graph mutations (insert, branch/unlinked answer reuse, unlink preserving answer text, reattach, rename, cross-kind swap preserving answers, linear/branch/terminal delete), label truncation, Dagre layout, and `sessionStorage` draft storage.
- [x] Create `__tests__/cmsCaseEditorService.test.ts` covering `loadCmsCaseEditorData` (parallel fetches, `404` module mismatch), `saveCmsCaseStructure` (diffed create/update/delete order, UUID remapping), `clonePublishedCaseToDraft`, `saveCmsCaseDetails`, and error mapping.
- [x] Create `__tests__/CmsCaseEditorScreen.test.tsx` covering RBAC route guard (nurse redirect, read-only CMS inspection without write controls), loading/`404`/error retry, `Concept`/`Gepubliceerd`/`Gearchiveerd` states, view-mode click banner, `Gegevens bewerken` modal + publish gating + in-place published metadata edit, `Structuur bewerken` + `v2` clone confirmation, `Stappen` modal, edge toolbar, node toolbar (`Hernoemen`, `Wissel van plaats`, `Koppel`, `Verwijderen`), undo + draft recovery + unsaved-changes dialog, and desktop vs. mobile rendering.

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all interactive targets (toolbar buttons, `<NodeToolbar>` buttons, edge toolbar buttons, modal radio rows, form inputs, zoom/`Uitlijnen` buttons, mobile card actions) are at least 40px.
- [ ] Verify switching between view mode and structure edit mode, selecting nodes/edges, and opening `<NodeToolbar>` do not shift or jump the page layout, and `< 900px` mobile view has zero horizontal overflow.
- [x] Verify no new animations, sounds, or automatic navigation were added.
- [x] Verify all new labels, tooltips, validation errors, and banners are short, literal, calm, and in Dutch (using `"Stappen"` instead of `"Modules"`, with no helper copy beside `Introductie` or in view mode).
- [x] Verify destructive/risky actions (`Verwijderen`, `Verbinding verwijderen`, leaving with unsaved changes, cloning a published case) always require explicit confirmation, written `Beslismoment` answers are never lost on unlink/swap, and failed saves keep all local edits intact.
