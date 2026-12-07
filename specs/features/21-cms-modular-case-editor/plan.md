# CMS modular case editor — Plan

Source: [spec.md](./spec.md)

Replace the `/cms/modules/:id/cases/:caseId/edit` route with the modular case editor (`CmsCaseEditorScreen`) combining an interactive `@xyflow/react` + `@dagrejs/dagre` desktop flowchart (`>= 900px`), a vertical mobile outline list (`< 900px`), a `Gegevens bewerken` modal with publish-readiness gating, and non-destructive `Concept` cloning for `Gepubliceerd` cases—backed by the live CMS OpenAPI endpoints (`/api/cms/cases`, `/api/cms/questions`, `/api/cms/options`).

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + Testing Library (`__tests__/`).
- **Approved new dependencies:** `@xyflow/react` and `@dagrejs/dagre` (plus `@types/dagre` if needed for TypeScript). No other new packages.
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Module - <title>"`, `activeSection="module"`).
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`).
  - `src/services/authService.ts` (`hasCmsAccess`, `hasCaseWriteAccess`).
  - `src/services/cmsCasesService.ts` (`CmsModuleCaseDto`, `CmsCaseInput`, `CmsItemStatus`, `getCmsModule`, `getCmsCaseById`, `listCmsCases`, `createCmsCase`, `updateCmsCase`, `computeNextCaseSortIndex`, `resolveCmsItemStatus`, `formatCaseCategory`, `isNotFoundError`, `mapCmsCasesError`).
  - `src/utils/validation.ts` (`parseOptionalStudyTime`).
  - `src/styles/global.css` (existing UMCG tokens, `.modules-shell`, `.modules-page`, `.modules-loading`, `.modules-error`, `.modal-backdrop`, `.modal-card`, `.modal-title`, `.modal-helper`, `.modules-dialog-body`, `.modules-dialog-actions`, `.modules-action-button`, `.alert-error`, `.alert-info`, `.spinner`).
- **Live API contract (`/api/docs/CMS/openapi.json`):**
  - `GET /api/cms/modules/{id}`, `GET /api/cms/cases/{id}`, `GET /api/cms/cases`, `POST /api/cms/cases`, `PUT /api/cms/cases/{id}` (`CaseInput`: `module_uuid`, `type`, `sort_index`, `name`, `description`, `background_text`, `estimated_study_time`, `start_question_uuid`; `additionalProperties: false`).
  - `GET /api/cms/questions`, `POST /api/cms/questions`, `PUT /api/cms/questions/{id}`, `DELETE /api/cms/questions/{id}` (`QuestionInput`: `case_uuid`, `description`, `type: 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE'`, `option_sort_type: 'INDEX' | 'RANDOM'`; `additionalProperties: false`).
  - `GET /api/cms/options`, `POST /api/cms/options`, `PUT /api/cms/options/{id}`, `DELETE /api/cms/options/{id}` (`OptionInput`: `question_uuid`, `text`, `image_uuid`, `is_correct`, `ends_case`, `next_question_uuid`, `explanation`, `sort_index`; `additionalProperties: false`).
  - Optional upcoming backend fields handled safely on read when present (and omitted from live `*Input` payloads until supported so `additionalProperties: false` never fails): `Question.title`, `Question.is_branching`, `Case.status`, `Case.category`, `Case.version`, `Case.parent_case_uuid`.
- **Pinned implementation decisions:**
  - Use the live CRUD endpoints directly via `cmsCaseEditorService.ts` (no dev mock mode in production services; mock API calls in Vitest tests).
  - Non-drag step swapping uses a `Wissel van plaats` button in the selected step's `<NodeToolbar>` (and selected mobile card) opening a dropdown dialog of the other non-start steps.
  - Step icons are stored in `src/assets/icons/` (downloaded from Figma Frame 70 or matching UMCG SVGs) and rendered via one shared `CaseStepIcon` component.
  - Switch between desktop flowchart and mobile outline via a `useMediaQuery('(min-width: 900px)')` hook so only the active layout mounts.
  - Keep `CmsCaseFormScreen.tsx` and `CmsCaseForm.tsx` untouched for `/cms/modules/:id/cases/new` (`mode="create"`).
- **Constraints:**
  - Do not persist free-form `x, y` node coordinates; compute layout deterministically via `@dagrejs/dagre`.
  - Do not add `Situatie` to the `Stappen` add-modal (it is fixed to `Case.background_text`).
  - Do not render `Begrippenlijst` or extra helper text next to `Introductie` or in view mode.
  - Preserve existing `data-testid` attributes and existing tests across the repo.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Opens in view mode with clean title metadata and two clear buttons (`Structuur bewerken`, `Gegevens bewerken`); fixed `Introductie` and `Situatie` (`Startstap`) are always present.
  - **No surprises:** Clicking a card in view mode stays on the flowchart and shows `"De inhoudseditor voor '<naam>' wordt in een volgende stap toegevoegd."`; `Gegevens bewerken` hides during structure editing; published structural edits always confirm before creating a `Concept` copy; no animations, sounds, or automatic navigation.
  - **Still layout:** Same toolbar height across view and structure edit modes; floating `<NodeToolbar>` and edge toolbar overlay without shifting cards; `AppHeader` stays identical across loading, `404`, error, and ready states.
  - **Big targets:** Every button, toolbar control, modal radio row, form input, edge `+` target, zoom/align button, and mobile card action is at least `40px` (`44px` preferred).
  - **Literal text & no guilt:** Uses `"Stappen"` (never `"Modules"`), `"Wijzigingen opslaan"`, and calm neutral phrasing for `Losgekoppeld`, unlinked answers, and incomplete drafts.
  - **Safe data:** `sessionStorage` draft backup keyed by `caseId`, `Ongedaan maken` (`Ctrl+Z`/`Cmd+Z`), non-destructive arrow unlinking (preserves written `Beslismoment` answers), explicit confirmations for delete/unlink/unsaved-leave/published-clone, and focus restored to safe `Annuleren` / `Blijf bewerken` buttons on dialog open.

## Target structure

- **Change:** `package.json` — add `@xyflow/react` and `@dagrejs/dagre` (install with `pnpm add` outside sandbox on Windows).
- **Add:** `src/assets/icons/` — Figma Frame 70 SVG/icon assets (`introductie.svg`, `situatie.svg`, `meerkeuzevraag.svg`, `beslismoment.svg`, `casus-afgerond.svg`, `casus-beeindigd.svg`, `structuur-bewerken.svg`).
- **Add:** `src/utils/useMediaQuery.ts` — responsive media-query hook (`useIsDesktop`).
- **Add:** `src/utils/caseGraph.ts` — pure case graph types, OpenAPI-to-graph builder, grouped edge derivation, reachability & cycle detection, publish-readiness evaluation, immutable graph mutations (insert, branch/next, unlink, reattach, rename, swap, delete), label truncation, and Dagre auto-layout helper.
- **Add:** `src/utils/caseEditorDraftStorage.ts` — `sessionStorage` read/write/clear helpers for unsaved local drafts keyed by `caseId`.
- **Add:** `src/services/cmsCaseEditorService.ts` — live OpenAPI service functions (`loadCmsCaseEditorData`, `saveCmsCaseStructure`, `clonePublishedCaseToDraft`, `saveCmsCaseDetails`, `mapCaseEditorError`).
- **Add:** `src/components/CaseStepIcon.tsx` — shared icon renderer for `Introductie`, `Situatie`, `Vraag`, `Meerkeuzevraag`, `Beslismoment`, `Casus Afgerond`, and `Casus Beëindigd`.
- **Add:** `src/components/CaseEditorStepModal.tsx` — `Stappen` modal for mid-edge insertion (3 non-terminal types) and `+ Tak`/`+ Stap` (`Nieuwe stap` with 5 addable types + `Bestaande stap koppelen` with cycle-free targets; no answer picker or answer text input).
- **Add:** `src/components/CaseEditorDetailsModal.tsx` — `Gegevens bewerken` modal (`Naam`, `Categorie`, `Geschatte tijd`, `Publicatiestatus` with readiness gating on `Concept` and locked status on `Gepubliceerd`).
- **Add:** `src/components/CaseEditorActionDialogs.tsx` — accessible dialogs for `Hernoemen`, `Wissel van plaats`, `Koppel opnieuw`, `Verbinding verwijderen`, `Stap verwijderen`, `Nieuwe conceptversie aanmaken`, and `Niet-opgeslagen wijzigingen` (`Blijf bewerken` / `Verwerpen` / `Opslaan`).
- **Add:** `src/components/CaseEditorFlowCanvas.tsx` — desktop (`>= 900px`) `@xyflow/react` flowchart canvas with custom node (`<NodeToolbar>`), custom directed edge (arrowheads, truncated/grouped pills, edge toolbar), zoom/`Uitlijnen` controls, drag-to-connect, and drag-to-swap.
- **Add:** `src/components/CaseEditorMobileList.tsx` — mobile (`< 900px`) vertical card outline list with outgoing connection rows (`+ Tussenvoegen` / `Verbinding verwijderen`) and expanded in-card action buttons.
- **Add:** `src/screens/CmsCaseEditorScreen.tsx` — `/cms/modules/:id/cases/:caseId/edit` screen orchestrating data load, view vs. structure edit mode, undo stack (`Ctrl+Z`/`Cmd+Z`), draft recovery banner, fixed `Introductie` card, responsive desktop/mobile views, and modals.
- **Change:** `src/App.tsx` — route `/cms/modules/:id/cases/:caseId/edit` to `<CmsCaseEditorScreen />` for all authenticated CMS users (`hasCmsAccess(user)`), keeping `/cms/modules/:id/cases/new` on `GuardedCmsCaseFormRoute`.
- **Change:** `src/styles/global.css` — add `.cms-editor-*` styles using existing UMCG design tokens and mobile breakpoint rules.
- **Add:** `__tests__/caseGraph.test.ts` — unit tests for `caseGraph.ts` and `caseEditorDraftStorage.ts`.
- **Add:** `__tests__/cmsCaseEditorService.test.ts` — unit tests for `cmsCaseEditorService.ts`.
- **Add:** `__tests__/CmsCaseEditorScreen.test.tsx` — component and route-guard tests for `CmsCaseEditorScreen` and its modals/dialogs.

## Implementation details

### 1. Graph domain types & pure utilities (`src/utils/caseGraph.ts`)

```ts
export type EditorStepKind =
  | 'SITUATION'       // Fixed Startstap backed by Case.background_text
  | 'QUESTION'        // TRUE_FALSE or IMAGE (is_branching: false)
  | 'MULTIPLE_CHOICE' // MULTIPLE_CHOICE (is_branching: false)
  | 'DECISION'        // MULTIPLE_CHOICE | TRUE_FALSE | IMAGE (is_branching: true)
  | 'FINISH'          // Virtual end card from Option { next_question_uuid: null, ends_case: true, is_correct: true }
  | 'RETRY';          // Virtual end card from Option { next_question_uuid: null, ends_case: true, is_correct: false }

export type EditorOption = {
  id: string;
  text: string;
  isCorrect: boolean;
  endsCase: boolean;
  nextNodeId: string | null; // Target question node ID or virtual FINISH/RETRY node ID
  explanation: string | null;
  imageUuid: string | null;
  sortIndex: number;
};

export type EditorNode = {
  id: string;
  kind: EditorStepKind;
  apiQuestionType?: 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE';
  optionSortType?: 'INDEX' | 'RANDOM';
  title: string;
  description: string | null;
  isStart: boolean;
  isBranching: boolean;
  options: EditorOption[];
};

export type CaseEditorGraph = {
  startNodeId: string; // Fixed 'situation-start' node
  startQuestionId: string | null;
  nodes: EditorNode[];
};

export type GroupedEdge = {
  key: string; // `${fromId}__${toId}`
  fromId: string;
  toId: string;
  optionIds: string[]; // Empty for Situatie -> startQuestionId or linear single-edge
  labels: string[];
};

export type PublishReadiness = {
  ready: boolean;
  orphanNodeIds: string[];
  unlinkedOptionCount: number;
  hasReachableFinish: boolean;
  reasons: string[];
};
```

- **OpenAPI ↔ graph mapping (`buildCaseGraph`):**
  - Always creates the fixed root node `{ id: 'situation-start', kind: 'SITUATION', title: 'Situatie', isStart: true, isBranching: false }`.
  - Maps each `CmsQuestionDto` to an `EditorNode`:
    - `isBranching`: `Boolean(question.is_branching)` or derived fallback when distinct outgoing option targets `>= 2`.
    - `kind`: `'DECISION'` if `isBranching`, `'MULTIPLE_CHOICE'` if `type === 'MULTIPLE_CHOICE'`, else `'QUESTION'` (both `TRUE_FALSE` and `IMAGE`).
    - `title`: `question.title?.trim()` or fallback (`Vraag N` / `Meerkeuzevraag N` / `Beslismoment N`).
  - Maps each `CmsOptionDto` attached to that question:
    - If `option.next_question_uuid`: links to that question node.
    - Else if `option.ends_case`: creates/links to a virtual `'FINISH'` (`is_correct: true`, title `'Casus Afgerond'`) or `'RETRY'` (`is_correct: false`, title `'Casus Beëindigd'`) terminal node (`id: end-finish-${questionId}` / `end-retry-${questionId}`) so every ending renders cleanly on the canvas.
    - Else (`next_question_uuid === null && ends_case === false`): kept as an unlinked option (`nextNodeId: null`).
- **Pure graph functions:**
  - `deriveGroupedEdges(graph)`: builds `GroupedEdge[]` from `startQuestionId` and `node.options`, collapsing multiple options from the same `Beslismoment` to the same target into one grouped edge (`labels.length > 1` → `"N antwoorden"`).
  - `getReachableNodeIds(graph)`: BFS from `startNodeId`.
  - `wouldCreateCycle(graph, fromId, toId)`: BFS from `toId` checking whether `fromId` is reachable (blocks self-loops and any ancestor link).
  - `evaluatePublishReadiness(graph)`: checks `orphanNodeIds.length === 0`, `unlinkedOptionCount === 0`, and at least one `'FINISH'` node in `reachable`.
  - `truncateOptionLabel(text, maxChars = 19)`: single-line truncation with `…`.
  - `insertStepOnEdge(graph, fromId, toId, newStepSpec)`: inserts a non-terminal question (`Vraag` / `Meerkeuzevraag` / `Beslismoment`), preserving incoming option(s) on `fromId` pointing to the new node and wiring the new node to `toId`.
  - `addBranchOrNextStep(graph, fromId, payload)`: supports attaching an existing unlinked `Beslismoment` option or creating a new placeholder option (`Optie A`, `Optie B`, …), targeting either a new step (any of the 5 addable types) or an existing cycle-free non-start step. For `'FINISH'`/`'RETRY'`, sets `endsCase: true`, `isCorrect: true | false`, `nextNodeId: virtualEndId`.
  - `unlinkEdge(graph, fromId, toId, optionIdOrAll)`: clears `startQuestionId = null` (if from `Situatie`), or clears `nextNodeId = null` and `endsCase = false` on the chosen option(s) while preserving `option.text` and `option.explanation`. Prunes any unreferenced virtual `'FINISH'`/`'RETRY'` end card.
  - `reattachOrphanStep(graph, orphanId, parentId)`: wires an eligible reachable parent (checking `!wouldCreateCycle`) to `orphanId`, reusing an unlinked option on a `Beslismoment` when available.
  - `renameStep(graph, nodeId, nextTitle)`: updates `title` on non-fixed question nodes (ignores `SITUATION`, `FINISH`, `RETRY`).
  - `swapNonStartSteps(graph, idA, idB)`: trades incoming pointers; for same-kind nodes trades outgoing slots cleanly; for incompatible kinds (e.g. `Beslismoment` ↔ linear/terminal) preserves every written `Beslismoment` answer text while unlinking incompatible outgoing pointers (`nextNodeId = null`, `endsCase = false`) and removes self-loops.
  - `deleteStep(graph, nodeId)`: rejects `SITUATION`; linear step with 1 outgoing target auto-bridges incoming options to that target; `DECISION` removes the node and disconnects downstream targets (`Losgekoppeld`); virtual `'FINISH'`/`'RETRY'` clears `endsCase = false` on incoming option(s) while keeping written answer text intact.
  - `computeDagreLayout(graph)`: runs `@dagrejs/dagre` (`rankdir: 'LR'`, `nodesep: 56`, `ranksep: 96`) across reachable nodes and places disconnected subgraphs neatly to the right so nothing overlaps, returning `{ positions: Record<string, { x: number; y: number }>, orderedIds: string[] }`.

### 2. Local draft recovery & media query (`src/utils/caseEditorDraftStorage.ts`, `src/utils/useMediaQuery.ts`)

- `caseEditorDraftStorage.ts`: stores `{ savedAt: string; graph: CaseEditorGraph }` under key `umcg_cms_case_editor_draft_${caseId}` in `window.sessionStorage` (wrapping reads/writes in `try/catch` for restricted browsers).
- `useMediaQuery.ts`: exports `useIsDesktop()` matching `'(min-width: 900px)'` with SSR/jsdom fallback (`true` when `window.matchMedia` is unavailable) and `change` event listener cleanup.

### 3. CMS case editor API service (`src/services/cmsCaseEditorService.ts`)

- Export live OpenAPI DTOs:
  - `CmsQuestionDto`, `CmsQuestionInput` (`case_uuid`, `description`, `type`, `option_sort_type`, plus optional `title`, `is_branching` on read).
  - `CmsOptionDto`, `CmsOptionInput` (`question_uuid`, `text`, `image_uuid`, `is_correct`, `ends_case`, `next_question_uuid`, `explanation`, `sort_index`).
  - `CmsCaseEditorData`: `{ moduleId, moduleTitle, caseData, caseStatus, caseVersion, nextSortIndex, graph, originalQuestions, originalOptions }`.
- `loadCmsCaseEditorData(token, moduleId, caseId)`:
  - Calls `Promise.all([getCmsModule(token, moduleId), getCmsCaseById(token, caseId), listCmsCases(token), listCmsQuestions(token), listCmsOptions(token)])`.
  - Throws `new ApiError(404, 'Not Found')` if `caseData.module_uuid !== moduleId`.
  - Filters questions to `case_uuid === caseId` and options to those question UUIDs, then calls `buildCaseGraph`.
- `saveCmsCaseStructure(token, params)`:
  - Refuses client-side if `caseStatus !== 'draft'`.
  - Diffs `nextGraph` against `originalQuestions` / `originalOptions`:
    1. Creates newly added non-virtual questions via `POST /api/cms/questions`, building `tempId -> serverUuid` map.
    2. Updates kept/renamed questions via `PUT /api/cms/questions/{id}` (preserving existing `description` and `option_sort_type`).
    3. Creates/updates options via `POST /api/cms/options` and `PUT /api/cms/options/{id}` using resolved `next_question_uuid` (`null` when `ends_case: true` or unlinked) and `ends_case` / `is_correct`.
    4. Updates `Case.start_question_uuid` via `updateCmsCase` (`PUT /api/cms/cases/{id}`) if changed.
    5. Deletes removed options (`DELETE /api/cms/options/{id}`) and removed questions (`DELETE /api/cms/questions/{id}`) last so foreign keys remain valid.
  - Sends only OpenAPI-accepted fields on `*Input` bodies (so `additionalProperties: false` never fails).
- `clonePublishedCaseToDraft(token, params)`:
  - Creates new draft case via `createCmsCase` (`POST /api/cms/cases`) with clean `name` (never appending `(v2)`), `nextSortIndex`, and `start_question_uuid: null`.
  - Clones every question via `POST /api/cms/questions` (`oldUuid -> newUuid` map).
  - Clones every option via `POST /api/cms/options` with remapped `question_uuid` and `next_question_uuid`.
  - Updates the new case's `start_question_uuid` via `updateCmsCase` if the source case had a start question.
  - Returns `{ newCase, nextVersion }`.
- `saveCmsCaseDetails(token, caseData, details)`:
  - Calls `updateCmsCase` (`PUT /api/cms/cases/{id}`) with updated `name` and `estimated_study_time` (and preserves `module_uuid`, `type`, `sort_index`, `description`, `background_text`, `start_question_uuid`), keeping the payload aligned to `CaseInput` and mapping optional `category` / `status` updates cleanly once exposed by the backend.
- `mapCaseEditorError(err)`: reuses `mapCmsCasesError` with `'Deze casus kon niet worden gevonden.'` for `404`.

### 4. Icons & modals (`CaseStepIcon`, `CaseEditorStepModal`, `CaseEditorDetailsModal`, `CaseEditorActionDialogs`)

- `CaseStepIcon.tsx`: renders `src/assets/icons/*.svg` (and styled `?` glyph for `Vraag`) with `aria-hidden="true"` and fixed `20×20` / `24×24` dimensions.
- `CaseEditorStepModal.tsx`:
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby="cms-step-modal-title"`, `data-testid="cms-step-modal"`.
  - Title `"Stappen"`; lists only the 5 addable types (`Vraag`, `Meerkeuzevraag`, `Beslismoment`, `Casus Afgerond`, `Casus Beëindigd` — never `Situatie`), filtered to the 3 non-terminal question types when inserting mid-edge.
  - Tab `"Nieuwe stap"` and tab `"Bestaande stap koppelen"` (listing non-start, cycle-free steps, allowing already-linked targets for `Beslismoment`). Answer/option text authoring and picking are omitted (handled in the upcoming WYSIWYG editor; `addBranchOrNextStep` silently reuses an unlinked option or creates a placeholder).
  - All radio rows `min-height: 44px`; primary CTA `"Voeg stap toe"` / `"Koppeling toevoegen"` `min-height: 48px`; `Escape` cancels cleanly.
- `CaseEditorDetailsModal.tsx`:
  - `role="dialog"`, `aria-modal="true"`, `data-testid="cms-details-modal"`.
  - Fields (`>= 44px`): `Naam van de casus` (required, max 255 chars), `Categorie` (`Inwerken` / `Verdieping`), `Geschatte tijd (minuten)` (`>= 0` integer, optional), `Publicatiestatus` (`Concept` / `Gepubliceerd`).
  - On `Concept`: `Gepubliceerd` disabled when `!readiness.ready` with literal Dutch reason (`Publiceren nog niet mogelijk: ...`); submit label adapts between `"Opslaan"` and `"Opslaan en publiceren"`.
  - On `Gepubliceerd`: metadata fields stay editable in-place without cloning; `Concept` radio is disabled with literal explanation.
  - Focuses `"Naam van de casus"` on open; `Escape` / backdrop cancel when `!isSaving`.
- `CaseEditorActionDialogs.tsx`:
  - Exports small focused dialog components (`RenameStepDialog`, `SwapStepDialog`, `ReattachStepDialog`, `UnlinkEdgeDialog`, `DeleteStepDialog`, `ClonePublishedCaseDialog`, `UnsavedGraphDialog`) all using `.modal-backdrop`, `.modal-card`, `role="dialog"`, `aria-modal="true"`, `Escape` handling, ≥44px buttons, and safe default focus (`Annuleren` / `Blijf bewerken` on destructive dialogs; input on `Hernoemen`).

### 5. Desktop flowchart & mobile outline (`CaseEditorFlowCanvas.tsx`, `CaseEditorMobileList.tsx`)

- `CaseEditorFlowCanvas.tsx`:
  - Imports `@xyflow/react/dist/style.css` and wraps `<ReactFlow>` inside `<ReactFlowProvider>` with `nodesDraggable={isEditMode}` (custom drop-on-node swap detection for non-start nodes), `nodesConnectable={isEditMode}`, `elementsSelectable={isEditMode}`, `isValidConnection` enforcing strict DAG + outgoing limits, `<Background variant={BackgroundVariant.Dots} />`, and custom bottom-left ≥40px controls (`−`, zoom `%`, `+`, `Uitlijnen` calling `fitView` + Dagre re-layout).
  - Custom `CaseFlowNode`: renders UMCG white rounded card (`1px solid #92745f`, `8px` radius), `CaseStepIcon`, truncated title, `Startstap` / `Losgekoppeld` / `N los antwoord` badge, left/right `<Handle>` in edit mode, and `<NodeToolbar isVisible={isEditMode && selected} position={Position.Top}>` with ≥40px buttons (`Koppel`, `Hernoemen`, `Wissel van plaats`, `+ Tak` / `+ Stap`, divider, `Verwijderen`).
  - Custom `CaseFlowEdge`: renders `<BaseEdge markerEnd={MarkerType.ArrowClosed} />` and `<EdgeLabelRenderer>` with truncated/grouped answer pill (`title` + `aria-label` carrying full answer text) and, in edit mode, a keyboard-focusable `+` midpoint button that opens the floating ≥40px edge toolbar (`+ Tussenvoegen`, `Verbinding verwijderen`).
- `CaseEditorMobileList.tsx`:
  - Renders nodes sorted by `orderedIds` from `computeDagreLayout` inside `.cms-editor-mobile-list`.
  - Each card shows `CaseStepIcon`, title, metadata (`Startstap` / `Losgekoppeld` / type label), outgoing connection rows (with ≥40px `+ Tussenvoegen` and `Verbinding verwijderen` buttons in edit mode), and when selected in edit mode expands ≥40px action buttons (`Koppel opnieuw`, `Hernoemen`, `Wissel van plaats`, `+ Tak toevoegen` / `+ Vervolgstap`, `Verwijderen`).

### 6. Screen orchestration & routing (`CmsCaseEditorScreen.tsx`, `src/App.tsx`, `src/styles/global.css`)

- `CmsCaseEditorScreen.tsx`:
  - Uses `useParams<{ id: string; caseId: string }>()`, `useAuth()`, `useNavigate()`, `useIsDesktop()`.
  - Renders `AppHeader` (`variant="cms"`, `title={moduleTitle ? \`Module - \${moduleTitle}\` : 'Module'}`, `activeSection="module"`) identically across `loading`, `not_found`, `error`, and `ready`.
  - Top row: clean `<h1>` case title, status badge (`Concept` / `Gepubliceerd` / `Gearchiveerd`), optional CMS-only `v<N>` badge (`version > 1`), read-only metadata line (`Inwerken · Geschatte tijd: 15 min`, omitting null fields), and `Ga terug` button.
  - Toolbar (hidden when `archived`):
    - View mode (write users only): `Structuur bewerken` + `Gegevens bewerken` (no helper copy).
    - Structure edit mode: `Wijzigingen opslaan`, `Annuleren`, `Ongedaan maken`, and publish-readiness pill.
  - Banners: archived read-only notice, local `sessionStorage` draft recovery notice (`Herstellen` / `Verwerpen`), disconnected/unlinked summary banner, and calm status toast (including view-mode click banner `"De inhoudseditor voor '<naam>' wordt in een volgende stap toegevoegd."`).
  - Fixed `Introductie` button card above the canvas/list (no helper copy beside it; `Begrippenlijst` omitted).
  - Keyboard shortcut: `Ctrl+Z` / `Cmd+Z` triggers undo while in structure edit mode with no modal open.
- `src/App.tsx`:
  - Route `/cms/modules/:id/cases/:caseId/edit` renders `<CmsCaseEditorScreen />` for all authenticated CMS users (`canAccessCms`), redirecting nurses to `/menu` and unauthenticated users to `/login`.
  - Leave `/cms/modules/:id/cases/new` rendering `<GuardedCmsCaseFormRoute mode="create" canWriteCases={canWriteCases} />`.
- `src/styles/global.css`:
  - Add `.cms-editor-*` styles aligned to existing CSS custom properties (`--color-surface-page`, `--color-surface-card`, `--color-brand-primary`, `--color-border-default`, `--color-border-strong`, `--color-text-primary`, `--color-text-secondary`, `--color-error`, `--color-focus-ring`), ensuring all interactive controls are `>= 40px` and mobile (`< 900px`) has zero horizontal overflow.

### 7. Tests (`__tests__/`)

- `__tests__/caseGraph.test.ts`: tests `buildCaseGraph` (linear, branching, `ends_case` `COMPLETED`/`FAILED`, unlinked answers), `deriveGroupedEdges` (grouped `"N antwoorden"`), `wouldCreateCycle`, `evaluatePublishReadiness`, `insertStepOnEdge`, `addBranchOrNextStep` (reusing unlinked answers + blocking cycles + allowing multi-answer same target), `unlinkEdge` (preserving answer text), `reattachOrphanStep`, `renameStep` (ignoring fixed nodes), `swapNonStartSteps` (same-kind vs. cross-kind preserving `Beslismoment` answers), `deleteStep` (linear bridge, branching disconnect, terminal clear), `truncateOptionLabel`, `computeDagreLayout`, and `caseEditorDraftStorage`.
- `__tests__/cmsCaseEditorService.test.ts`: tests `loadCmsCaseEditorData` (parallel fetches, `404` on module mismatch), `saveCmsCaseStructure` (create/update/delete order, UUID remapping, `additionalProperties`-safe payloads), `clonePublishedCaseToDraft` (remapped UUIDs, clean title, `start_question_uuid` update), `saveCmsCaseDetails`, and `mapCaseEditorError`.
- `__tests__/CmsCaseEditorScreen.test.tsx`: tests route guard (nurse → `/menu`, read-only CMS views without edit buttons), loading/`404`/error retry, `Concept`/`Gepubliceerd`/`Gearchiveerd` states, view-mode click banner, `Gegevens bewerken` modal validation + publish gating + in-place published metadata save, `Structuur bewerken` + `v2` clone dialog, `Stappen` modal (5 types, no `Situatie`, cycle-free existing links), edge toolbar (`+ Tussenvoegen` & `Verbinding verwijderen`), node toolbar (`Hernoemen`, `Wissel van plaats`, `Koppel`, `Verwijderen`), undo + `sessionStorage` draft recovery + unsaved-changes dialog, and desktop vs. mobile layout switching.

## Implementation order

1. Install `@xyflow/react` and `@dagrejs/dagre` via `pnpm add` (outside sandbox on Windows per `AGENTS.md`).
2. Add Figma Frame 70 step icons in `src/assets/icons/` and create `src/components/CaseStepIcon.tsx`.
3. Create `src/utils/useMediaQuery.ts`, `src/utils/caseEditorDraftStorage.ts`, and `src/utils/caseGraph.ts`.
4. Create `src/services/cmsCaseEditorService.ts` reusing `cmsCasesService.ts` helpers.
5. Add `.cms-editor-*` styles in `src/styles/global.css`.
6. Create modal and dialog components (`CaseEditorStepModal.tsx`, `CaseEditorDetailsModal.tsx`, `CaseEditorActionDialogs.tsx`).
7. Create `src/components/CaseEditorFlowCanvas.tsx` and `src/components/CaseEditorMobileList.tsx`.
8. Create `src/screens/CmsCaseEditorScreen.tsx` and wire `/cms/modules/:id/cases/:caseId/edit` in `src/App.tsx`.
9. Add `__tests__/caseGraph.test.ts`, `__tests__/cmsCaseEditorService.test.ts`, and `__tests__/CmsCaseEditorScreen.test.tsx`.
10. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build`.

## Out of scope

- Implementing per-step WYSIWYG content editors (clicking a step in view mode only shows the calm upcoming-editor banner).
- Managing `Begrippenlijst` (glossary terms) on this screen.
- Changing `/cms/modules/:id/cases/new`, `CmsCaseFormScreen.tsx`, `CmsModuleFormScreen.tsx`, `CmsModulesScreen.tsx`, or `CmsModuleCasesScreen.tsx`.
- Automatically archiving a previous published version when a newer concept version is published.
- Persisting manual `x, y` node coordinates in the backend.
- Changes to nurse-facing screens (`ModuleOverviewScreen`, `CasePracticeScreen`) or backend code.
