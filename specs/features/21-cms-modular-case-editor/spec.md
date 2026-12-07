# CMS modular case editor

## Goal

An admin opens a case at `/cms/modules/:moduleId/cases/:caseId/edit` to view the case's step flow, edit case metadata and publish status (`Gegevens bewerken`), and switch into structure edit mode (`Structuur bewerken`) to add, insert, branch, connect, rename, reorder, and delete steps in a calm, accessible flowchart editor without disrupting nurses who are practicing a published version.

## Context

- Protected CMS route at `/cms/modules/:moduleId/cases/:caseId/edit`, opened from the single `Bewerk` button in `src/components/CmsModuleItemRow.tsx` (merged from `Bewerk Inhoud` and `Bewerk Gegevens` in `specs/features/22-module-and-case-crud/spec.md`).
- Access control follows `src/services/authService.ts`:
  - Viewing the editor requires CMS access (`hasCmsAccess(user)`); non-admin nurses redirect to `/menu` and unauthenticated users redirect to `/login`.
  - Editing case metadata (`Gegevens bewerken`), publishing, entering structure edit mode (`Structuur bewerken`), and cloning a published case require case write permission (`hasCaseWriteAccess(user)`: `general_admin === true`, `company_admin === true`, or `{ resource: 'CASES', access: 'WRITE' }`). Read-only CMS users can inspect the flow and metadata but cannot edit or publish.
- Reuses the shared CMS `AppHeader` (`src/components/AppHeader.tsx`, `variant="cms"`, `activeSection="module"`, title `Module - <module title>` with single-line ellipsis truncation).
- Backend / CMS OpenAPI (`/api/docs/CMS/openapi.json`) alignment:
  - **Existing CMS endpoints:** `/api/cms/cases` & `/api/cms/cases/{id}`, `/api/cms/questions` & `/api/cms/questions/{id}`, `/api/cms/options` & `/api/cms/options/{id}` (`GET`, `POST`, `PUT`, `DELETE`).
  - **Fixed case-level cards (not `Question` rows):**
    - `Introductie`: case introduction screen above the flowchart (non-deletable, non-renamable).
    - `Situatie`: backed directly by `Case.background_text` (+ future S3 image link). Always rendered as the single fixed `Startstap` at the start of the flowchart pointing to `case.start_question_uuid` — it is **not** a `QuestionType` and **not** listed in the `Stappen` add-modal.
  - **Question / step nodes:**
    - Existing linear question types kept as-is (`is_branching: false`):
      - `TRUE_FALSE` and `IMAGE`: both render as the blue `?` **`Vraag`** linear step card; creating a new `Vraag` from the `Stappen` modal defaults to `TRUE_FALSE` (switchable to `IMAGE` later in the WYSIWYG editor).
      - `MULTIPLE_CHOICE`: renders as **`Meerkeuzevraag`** (linear step card).
    - Branching questions (**`Beslismoment`**):
      - Uses existing `MULTIPLE_CHOICE` (default when created from the `Stappen` modal) or `TRUE_FALSE` / `IMAGE` with `is_branching: true` on `Question` (no separate `DECISION` `QuestionType` needed), owning `options[]` where each answer option has `{ uuid, text, is_correct, ends_case, next_question_uuid, explanation }`. Each outgoing arrow from a `Beslismoment` represents an answer option inside that question.
    - Terminal end-screen cards (0 options, 0 outgoing edges, fixed labels — backed directly by `Option` fields on the preceding question rather than separate `Question` rows):
      - **`Casus Afgerond`**: represented by `Option { next_question_uuid: null, ends_case: true, is_correct: true }`, which ends the case and sets `UserCaseProgress.status = COMPLETED`.
      - **`Casus Beëindigd`**: represented by `Option { next_question_uuid: null, ends_case: true, is_correct: false }`, which ends the case immediately and sets `UserCaseProgress.status = FAILED` (showing `option.explanation` and restarting on retry, matching `CasePracticeScreen.tsx`).
  - **Edges (Single Source of Truth):**
    - `Situatie` (`Case.background_text`) links to `case.start_question_uuid` (0 or 1 outgoing edge).
    - In the live CMS API, `Question` has no `next_question_uuid`; all question transitions live on `Option` (`options[]` are the answers/choices of a question):
      - `next_question_uuid !== null` & `ends_case: false` → arrow to the next `Question`.
      - `next_question_uuid === null` & `ends_case: true` → arrow to **`Casus Afgerond`** (`is_correct: true`) or **`Casus Beëindigd`** (`is_correct: false`).
      - `next_question_uuid === null` & `ends_case: false` → unlinked answer option in a `Concept` draft (must be linked to a next question or an end card before publishing).
    - For linear questions (`is_branching: false`), correct option(s) share one outgoing target (0 or 1 outgoing edge); for branching questions (`is_branching: true`), each answer option can have its own target.
    - Terminal cards (`Casus Afgerond`, `Casus Beëindigd`) have zero outgoing edges.
  - **Versioning & status (pending backend additions alongside `Question.title`, `Question.is_branching`, and atomic clone/structure endpoints):**
    - `Case` uses `status` (`DRAFT` | `PUBLISHED` | `ARCHIVED`), `category` (`INWERKEN` | `VERDIEPING`), and a CMS-only `version` metadata field (e.g., `version: 2`, optional `parent_case_uuid`) rather than appending `(v2)` to `Case.name`. Nurses never see version numbers on learner screens.
    - Publication status is one-way: `Concept` (`DRAFT`) → `Gepubliceerd` (`PUBLISHED`). A `Gepubliceerd` case is never reverted to `Concept` (archived manually from `/cms/modules/:id`).
  - All API requests go through `apiRequest` in `src/services/apiClient.ts` via dedicated service modules.
- Target per-step WYSIWYG content editors (opened when clicking a step in view mode) are out of scope for this feature.

## Constraints

- Route URL is `/cms/modules/:moduleId/cases/:caseId/edit`.
- Approved new dependencies for this feature: `@xyflow/react` and `@dagrejs/dagre` (automatic DAG layout and interactive desktop flowchart). No other new packages.
- Do **not** persist free-form `x, y` node coordinates; always derive positions deterministically via automatic Dagre layout from the graph structure.
- Dutch UI copy only; short, concrete, literal labels matching `specs/product.md` and `AGENTS.md`. Never label case steps as `"Modules"` (use `"Stappen"` / `"Stap"` to avoid colliding with the top-level `Modules` navigation).
- Reuse UMCG design tokens and CSS custom properties from `src/theme/tokens.ts` and `src/styles/global.css`.
- Responsive across desktop (`>= 900px` interactive `@xyflow/react` flowchart) and mobile (`< 900px` vertical structured outline list) with zero horizontal page overflow.
- Full keyboard and touch accessibility: every structural action (insert, add branch, connect existing step, reattach disconnected step, unlink arrow, rename, swap/reorder, delete) and metadata edit must be operable without mouse-only drag-and-drop.
- All interactive targets (buttons, toolbar actions, modal rows, form inputs, zoom/align controls, step cards) must be at least 40px tall/wide.

## Requirements

### Header, page layout & fixed elements

- Render the shared `AppHeader` (`variant="cms"`, `activeSection="module"`, title `Module - <module title>` falling back to `Module` while loading).
- Page header displays:
  - Case title (`<h1>`) — always the clean title without version suffixes.
  - Status badge (`Concept`, `Gepubliceerd`, or `Gearchiveerd`).
  - Optional CMS-only version badge (e.g. `v2`) when `version > 1`, shown only in CMS screens and never exposed on nurse-facing screens.
  - Compact read-only metadata line directly beneath the title showing available metadata (e.g., `Inwerken · Geschatte tijd: 15 min`), omitting any field that is `null` or blank without guessing.
  - Primary `Ga terug` button on the right, navigating back to `/cms/modules/:moduleId` (guarded by the unsaved-changes confirmation when in structure edit mode with unsaved edits).
- Still-layout mode toolbar directly below the page header (maintains the same vertical height across view and edit modes so the canvas never jumps):
  - **View mode:** shows **`Structuur bewerken`** and **`Gegevens bewerken`** side by side (only when `hasCaseWriteAccess(user)` is true and case status is not `Gearchiveerd`), with no extra helper text.
  - **Structure edit mode:** hides `Gegevens bewerken` (preventing overlapping unsaved states) and shows **`Wijzigingen opslaan`** (primary), **`Annuleren`** (outlined), **`Ongedaan maken`** (outlined, disabled when undo stack is empty), and a calm publish-readiness pill on the right (`"Structuur compleet"` or a neutral note listing what is still needed before publishing, such as disconnected steps, unlinked `Beslismoment` answers, or a missing reachable `Casus Afgerond`).
- Fixed non-graph section above the flowchart:
  - Renders `Introductie` as a clickable card on its own (no extra helper text beside it). In view mode, clicking triggers the same calm upcoming-editor banner as other steps until the WYSIWYG editors are built; in edit mode, it has no rename or delete controls and cannot be removed.
  - `Begrippenlijst` is omitted from this screen.
- Fixed Start card inside the flowchart:
  - `Situatie` (backed by `Case.background_text`) is always present as the root `Startstap` pointing to `case.start_question_uuid`. It cannot be deleted, renamed, or swapped; when `start_question_uuid === null` (brand-new case with no questions yet), selecting `Situatie` in structure edit mode exposes `+ Stap` so the admin can add the first step.

### View mode vs. edit mode & status rules

- **View mode (default on load):**
  - Displays the complete directed flowchart with arrowheads and branch answer pills and no edit handles, edge toolbars, or node action toolbars.
  - Clicking any step card (including `Introductie` and `Situatie`) keeps the user on the flowchart and displays a calm Dutch status banner (`role="status"`, e.g. `"De inhoudseditor voor '<stapnaam>' wordt in een volgende stap toegevoegd."`) so admins are never kicked to an unimplemented route.
- **Entering structure edit mode on a `Concept` case:**
  - Clicking `Structuur bewerken` switches directly into structure edit mode in-place without layout shift.
- **Entering structure edit mode on a `Gepubliceerd` case:**
  - Clicking `Structuur bewerken` does **not** mutate the live published case.
  - Opens an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`) explaining that a new `Concept` copy (next CMS version, e.g., `v2`, keeping the exact same clean case title) will be created so nurses currently practicing the published case are not interrupted, and noting that the older published version stays online until manually archived by an admin.
  - Confirming calls the clone/draft endpoint, navigates to the new concept case's editor route in structure edit mode, and displays the CMS-only version badge (`v2`).
  - Cancelling closes the dialog with no API call.
- **Viewing a `Gearchiveerd` case:**
  - Strictly read-only: hide both `Structuur bewerken` and `Gegevens bewerken` and show a calm neutral banner (`"Deze casus is gearchiveerd en kan niet worden bewerkt."`).

### Case metadata & publishing (`Gegevens bewerken` modal)

- Clicking `Gegevens bewerken` in view mode opens an accessible modal (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`) with ≥44px controls for:
  - **Naam van de casus** (required text input, max 255 chars; validation error `"Vul een naam in."` / `"Een naam mag maximaal 255 tekens bevatten."`).
  - **Categorie** (radio options `Inwerken` and `Verdieping`).
  - **Geschatte tijd (minuten)** (optional numeric input `min="0"`, `step="1"`, `inputMode="numeric"`; validation error `"Vul een geheel getal van 0 of hoger in."`).
  - **Publicatiestatus** (`Concept` / `Gepubliceerd`):
    - **When case is `Concept`:**
      - Admin can keep `Concept` (`Opslaan`) or select `Gepubliceerd` (`Opslaan en publiceren`).
      - `Gepubliceerd` is **disabled** with a literal Dutch reason whenever structure readiness fails (any `Losgekoppeld` step, any unlinked `Beslismoment` answer, or no reachable `Casus Afgerond`).
      - When `Gepubliceerd` is selected, display a calm note stating the case will go online for nurses with its clean title (no version number).
    - **When case is `Gepubliceerd`:**
      - `Naam`, `Categorie`, and `Geschatte tijd` remain editable directly in-place without cloning a `v2` copy.
      - `Publicatiestatus` stays locked to `Gepubliceerd` (`Concept` is disabled) with a literal note explaining that a published case stays online until manually archived via the overview.
- Pressing `Annuleren` or `Escape` (when not submitting) closes the modal without saving.
- Pressing `Opslaan` / `Opslaan en publiceren` validates inputs, calls the CMS case metadata/publish endpoint, updates the header title, metadata line, and status badge in-place on success, and shows a calm status banner (`"Gegevens opgeslagen."` or `"<naam>" is opgeslagen en gepubliceerd.`). On API failure, keep the modal open with entered values intact and show an inline Dutch `role="alert"`.

### Graph visualization & desktop canvas (`>= 900px`)

- Render the case flow using `@xyflow/react` with `@dagrejs/dagre` left-to-right automatic layout and a subtle dot-grid background aligned to UMCG surface/border tokens.
- All edges render with clear directional arrowheads (`marker-end`).
- Branch edges originating from a `Beslismoment` display a compact single-line pill truncated at ~18–20 characters with `…` (e.g., `"Bel direct de gyn…"`), exposing the full answer text on hover/focus (`title` / `aria-label`). When multiple answers from the same `Beslismoment` point to the same next step, render them as one grouped arrow labeled with the count (e.g., `"2 antwoorden"`), listing each individual linked answer when clicked/activated.
- Disconnected (unreachable from `Situatie`) steps and their edges remain visible on the canvas, neatly laid out without overlapping reachable steps, styled with a calm dashed border and `Losgekoppeld` label.
- Include accessible canvas controls in the bottom-left corner (each ≥40px): zoom out (`−`), current zoom readout, zoom in (`+`), and `Uitlijnen` (re-runs Dagre auto-layout and fits view).
- In structure edit mode:
  - Non-start steps show an input handle on the left; non-terminal steps show an output handle on the right.
  - Dragging from an output handle to another step's input handle creates a valid connection (subject to outgoing edge limits, preventing self-loops, and blocking any cycle/loop back to an earlier ancestor step).
  - Dragging any non-start step onto any other non-start step swaps their structural positions and automatically re-runs Dagre layout (with an accessible non-drag alternative via keyboard/actions). A `Beslismoment` always keeps all of its written answer options intact when swapped; if swapping incompatible step types leaves outgoing arrows that do not fit the swapped step type (for example, swapping a `Beslismoment` with a linear step or a terminal step), those incompatible outgoing connections are unlinked cleanly (`next_question_uuid = null`, preserving written answers), newly unreachable downstream steps remain on screen marked `Losgekoppeld`, and `Ongedaan maken` reverts the swap.

### Adding, inserting, branching, connecting & unlinking steps

- **No loops (strict DAG):** Arrows may connect forward or across branches (such as `Beslismoment 2 → Vraag 2`), but any connection that would create a cycle back to an earlier step is blocked in both drag-to-connect and `"Bestaande stap koppelen"` / `"Koppel"` pickers.
- **Multiple answers to the same step:** Multiple different answers inside the same `Beslismoment` are allowed to point to the same follow-up step; they render as one grouped arrow (`"N antwoorden"`) so arrows never stack.
- **Clicking an edge (`+ Stap tussenvoegen` / `Verbinding verwijderen`):**
  - In structure edit mode, every edge is interactive and keyboard-focusable (`tabIndex={0}`, `role="button"`). Clicking/activating an edge opens a small floating edge toolbar with two ≥40px actions:
    1. **`+ Stap tussenvoegen`**: opens the **`Stappen`** modal configured for insertion (`"Tussen '<A>' en '<B>'"`), listing only non-terminal question step types (`Vraag`, `Meerkeuzevraag`, `Beslismoment`). Confirming (`Voeg stap toe`) inserts the new step (`A → nieuw → B`), preserves the answer option(s) on `A` pointing to `nieuw`, re-runs auto-layout, and selects the new step.
    2. **`Verbinding verwijderen`**: opens an accessible confirmation dialog naming both connected steps (`"Verbinding tussen '<A>' en '<B>' verwijderen?"`; if the arrow represents multiple grouped answers on a `Beslismoment`, lets the admin unlink a specific answer or all of them). On confirmation, removes only the arrow link (`next_question_uuid = null`, or `start_question_uuid = null` if leaving `Situatie`) while **keeping both steps and any written answer text inside `Beslismoment` intact**. Unlinked answers stay preserved for automatic reuse when adding a branch or editing later in the WYSIWYG editor. If removing the arrow makes the target step unreachable from `Situatie`, it is marked `Losgekoppeld`.
- **Adding a branch or next step (`+ Tak` / `+ Stap`):**
  - Selecting a `Beslismoment` exposes `+ Tak`; selecting `Situatie` or a linear step with no outgoing edge exposes `+ Stap`. Terminal steps (`Casus Afgerond`, `Casus Beëindigd`) expose neither.
  - Opens the **`Stappen`** modal with two tabs (no answer picker or answer text input — answer/option text authoring belongs to the upcoming per-step WYSIWYG editor):
    1. **`Nieuwe stap`**: radio list of the 5 addable step types with icon, Dutch name, and literal description (`Vraag`, `Meerkeuzevraag`, `Beslismoment`, `Casus Afgerond`, `Casus Beëindigd` — `Situatie` is never listed because it is fixed to `Case.background_text`), with ≥44px rows and a full-width primary `Voeg stap toe` CTA.
    2. **`Bestaande stap koppelen`**: dropdown of existing non-start steps (excluding self and any ancestor that would create a loop; for a `Beslismoment`, already-linked targets remain selectable so multiple answers can lead to the same step), allowing cross-branch merges (such as `Beslismoment 2 → Vraag 2`) via mouse, touch, or keyboard.
  - When adding a branch from a `Beslismoment`, the flowchart silently reuses the first unlinked answer option (`next_question_uuid === null`) if one exists, or otherwise creates a lightweight placeholder option (such as `Optie A`, `Optie B`) under the hood so the admin can author the real answer text later in the WYSIWYG editor.

### In-node toolbar, renaming & deleting steps

- Selecting a step in structure edit mode renders a floating `<NodeToolbar>` anchored directly above that node (overlay only — zero layout reflow) with ≥40px buttons:
  - `Koppel` (primary, shown only when the step is `Losgekoppeld`): opens a dialog to attach the step to any eligible reachable parent step.
  - `Hernoemen` (outlined, with pencil icon; omitted on fixed `Introductie`, `Situatie`, `Casus Afgerond`, and `Casus Beëindigd`): opens an accessible rename dialog (`role="dialog"`, `aria-modal="true"`) with a required non-empty title input, `Annuleren`, and `Opslaan`. Steps without a rename button cannot be renamed.
  - `+ Tak` (on `Beslismoment`) or `+ Stap` (on `Situatie` or an unconnected non-terminal linear step).
  - Visual vertical divider separating constructive actions from destructive action.
  - `Verwijderen` (red outlined danger style with trash icon; omitted on fixed `Introductie` and `Situatie`).
- Deleting a step always requires explicit confirmation in an accessible dialog (`role="dialog"`, `aria-modal="true"`) stating the exact structural effect:
  - **Linear step with 1 outgoing edge:** removes the step and automatically bridges incoming edges to its next step.
  - **`Beslismoment` (branching step):** removes the `Beslismoment` and **disconnects** its downstream steps (does not delete them). Downstream steps stay on the canvas marked `Losgekoppeld`, and a calm banner summarizes how many steps are disconnected and how to reattach or remove them.
  - **Terminal end card (`Casus Afgerond`, `Casus Beëindigd`):** removes the end card and clears `ends_case = false` (`next_question_uuid = null`) on the incoming option(s) while keeping written answer text intact.

### Save, cancel, undo, local draft recovery & publish readiness

- **Explicit save & cancel (structure edit mode):**
  - `Wijzigingen opslaan` persists the updated graph structure via the CMS service, clears the local draft and undo stack, returns to view mode, and shows a calm confirmation status banner (`"Structuur opgeslagen."`). If saving fails, stay in structure edit mode, show a Dutch error alert, and preserve all unsaved changes.
  - `Annuleren` and `Ga terug` (when dirty) open an accessible unsaved-changes dialog with three ≥40px actions: `Blijf bewerken`, `Verwerpen` (restores last saved graph and exits edit mode), and `Opslaan`.
- **Undo & local draft recovery:**
  - Every structural mutation (add, insert, connect, reattach, unlink, rename, swap/reorder, delete) pushes a snapshot to an in-memory undo stack (`Ongedaan maken` button and `Ctrl+Z` / `Cmd+Z`).
  - While in structure edit mode with unsaved changes, the working graph is mirrored to `sessionStorage` keyed by `caseId`. Reopening the page with an unsaved local draft offers a calm notice to restore or discard the local draft so work is never silently lost on refresh.
- **Draft saving & publish readiness:**
  - Saving a `Concept` case with disconnected (`Losgekoppeld`) steps, unlinked `Beslismoment` answers, or without a reachable `Casus Afgerond` step is **allowed** so admins can save work in progress.
  - Structure readiness is evaluated live (every step reachable from `Situatie`, all `Beslismoment` answers linked to a next step, and at least one `Casus Afgerond` reachable) and drives both the calm toolbar pill and the `Gepubliceerd` option inside `Gegevens bewerken`.

### Responsive mobile layout (`< 900px`)

- Below the `900px` desktop breakpoint, render the exact same graph data as a calm vertical list of step cards ordered by graph progression (`col`, then `row`) with no horizontal scroll or pinch-zoom required.
- Each card shows its step icon, title, type/start/`Losgekoppeld` metadata, and compact outgoing link chips (e.g., `Optie A: → Vraag 2` or `2 antwoorden: → Beslismoment 2`).
- In structure edit mode, tapping/selecting a card expands its ≥40px action buttons (`Koppel opnieuw`, `Hernoemen`, `+ Tak toevoegen` / `+ Vervolgstap`, `Verwijderen`) directly inside the card, and each outgoing connection exposes ≥40px `+ Tussenvoegen` and `Verbinding verwijderen` actions.

### Data loading & error states

- Fetch module title and case graph in parallel using `apiRequest` with the Bearer token.
- Show one unified loading state (`role="status"`) during initial load.
- If the case or module returns `404`, show `"Deze casus kon niet worden gevonden."` with a `Terug naar overzicht` button navigating to `/cms/modules/:moduleId` (or `/cms/modules`).
- On network/server error, show a Dutch error alert (`role="alert"`) with an `Opnieuw proberen` button.

### ADHD/autism check

- **Small first step:** Opens calmly in view mode with clean title metadata and two clear actions (`Structuur bewerken` and `Gegevens bewerken`), and fixed `Introductie` + `Situatie` (`Startstap`) already in place.
- **No surprises:** Clear separation between edge clicks (insert/unlink) and `Beslismoment` `+ Tak` (branch); `Gegevens bewerken` hides during structure editing so there are never conflicting save states; published cases never lose live progress when edited (metadata edits in-place, structure edits clone to `Concept`); no unrequested animations, sounds, or auto-navigation.
- **Still layout:** Same toolbar height across view and edit modes; floating `<NodeToolbar>` overlays only the selected node without shifting card positions; Dagre auto-layout keeps spacing tidy and predictable.
- **Big targets:** Every button, toolbar icon, modal option row, form input, edge hit area, and mobile card action is at least 40px.
- **Literal text & no guilt:** Uses `"Stappen"` (never `"Modules"`), `"Wijzigingen opslaan"`, and calm, neutral phrasing for `Losgekoppeld`, unlinked answers, and incomplete draft states.
- **Safe data:** Local `sessionStorage` draft backup, `Ongedaan maken` undo history, non-destructive arrow unlinking (never deletes written `Beslismoment` answers), delete confirmations explaining exact graph consequences, unsaved-changes guard on `Annuleren` / `Ga terug`, and non-destructive `Concept` cloning for published structure edits.

## Acceptance Criteria

- [ ] Authenticated CMS users can access `/cms/modules/:moduleId/cases/:caseId/edit`; nurses redirect to `/menu` and unauthenticated users redirect to `/login`.
- [ ] Read-only CMS users can inspect the flowchart and case metadata in view mode, but do not see `Structuur bewerken`, `Gegevens bewerken`, or any editing controls.
- [ ] Header reuses `AppHeader` (`variant="cms"`, `activeSection="module"`, `Module - <module title>` with single-line ellipsis truncation); page shows clean case title, read-only metadata line (`Categorie` / `Geschatte tijd`, omitting null fields), status badge, optional CMS-only `version` badge (never in the title string or nurse UI), and `Ga terug`.
- [ ] `Introductie` appears as a fixed non-deletable, non-renamable card above the graph with no extra helper text; `Begrippenlijst` is omitted; `Situatie` (backed by `Case.background_text`) is the fixed `Startstap` pointing to `start_question_uuid` and is not listed in the `Stappen` add-modal.
- [ ] Clicking any step card (including `Introductie` and `Situatie`) in view mode stays on the flowchart and shows a calm Dutch status banner (`"De inhoudseditor voor '<stapnaam>' wordt in een volgende stap toegevoegd."`) until WYSIWYG editors are built.
- [ ] Clicking `Gegevens bewerken` opens a modal to edit `Naam`, `Categorie`, `Geschatte tijd`, and `Publicatiestatus`: on `Concept` cases, `Gepubliceerd` is enabled only when structure readiness passes and otherwise disabled with a literal Dutch reason; on `Gepubliceerd` cases, metadata edits save in-place without cloning `v2` while status stays locked to `Gepubliceerd`.
- [ ] Clicking `Structuur bewerken` on a `Gepubliceerd` case prompts confirmation and creates a new `Concept` copy with an incremented CMS-only version (keeping the published case untouched online until manually archived); `Gearchiveerd` cases open strictly read-only with `Structuur bewerken` and `Gegevens bewerken` hidden and a calm archived notice.
- [ ] The `Stappen` modal supports the 5 addable step types (`Vraag` → `TRUE_FALSE` by default with `IMAGE` also rendered as `?`, `Meerkeuzevraag` → `MULTIPLE_CHOICE`, `Beslismoment` → `MULTIPLE_CHOICE` / `TRUE_FALSE` with `is_branching: true`, `Casus Afgerond` → `Option { next_question_uuid: null, ends_case: true, is_correct: true }`, `Casus Beëindigd` → `Option { next_question_uuid: null, ends_case: true, is_correct: false }`); mid-edge insertion only offers non-terminal question steps.
- [ ] Desktop (`>= 900px`) renders the flowchart with `@xyflow/react` + `@dagrejs/dagre` auto-layout, directional arrowheads, compact truncated answer pills (~18–20 chars + `…`, full text on hover/focus, grouped as `"N antwoorden"` when multiple answers share a target), zoom controls, and `Uitlijnen`; any two non-start steps can be swapped by dragging (keeping `Beslismoment` answer texts intact while unlinking incompatible outgoing connections into `Losgekoppeld`, revertible via `Ongedaan maken`); mobile (`< 900px`) renders the same graph as a vertical outline list with no horizontal overflow.
- [ ] Clicking an edge in structure edit mode opens a ≥40px edge toolbar with `+ Stap tussenvoegen` and `Verbinding verwijderen` (confirmed, unlinks `next_question_uuid = null` / `ends_case = false` while preserving written `Beslismoment` answers and keeping both steps on screen, marking newly unreachable steps `Losgekoppeld`); terminal cards (`Casus Afgerond`, `Casus Beëindigd`) have no outgoing connections and fixed labels.
- [ ] Selecting a `Beslismoment` exposes `+ Tak` with both **Nieuwe stap** and **Bestaande stap koppelen** tabs (without answer picker or answer text inputs in the modal; silently reusing an unlinked option or creating a placeholder option under the hood, allowing multiple answers to point to the same follow-up step, and blocking loops/cycles back to earlier steps everywhere).
- [ ] Selecting any step in structure edit mode shows a floating `<NodeToolbar>` directly on the node (desktop) or inside the card (mobile) with ≥40px buttons (`Koppel`, `Hernoemen` on non-fixed steps, `+ Tak`/`+ Stap`, divider, `Verwijderen` on non-fixed steps), without shifting layout.
- [ ] Deleting a linear step auto-bridges its neighbors; deleting a `Beslismoment` disconnects downstream steps, marks them `Losgekoppeld` with a calm summary banner, and lets the admin reattach them via `Koppel` or revert via `Ongedaan maken`.
- [ ] `Wijzigingen opslaan`, `Annuleren`, `Ongedaan maken`, `sessionStorage` local draft recovery, and unsaved-changes confirmation on `Annuleren` / `Ga terug` all work cleanly; incomplete `Concept` graphs can be saved while the toolbar displays a calm publish-readiness indicator.
- [ ] Loading, `404`, and API error retry states render cleanly in Dutch, and saving errors never discard local edits.
- [ ] Unit and component tests in `__tests__/` cover graph manipulation utilities (insert, branch, link existing, remove edge, cycle blocking, linear bridge delete, branching disconnect delete, swap preserving answers, reachability/readiness checks, undo), `Gegevens bewerken` modal + publish gating, service calls, RBAC gating, published-to-concept cloning, modal flows, and keyboard accessibility.

## Out of Scope

- Implementing the per-step WYSIWYG content editors (including editing `Introductie`, `Situatie` / `background_text`, questions, answer/option texts, or `Casus Afgerond` / `Casus Beëindigd` text bodies).
- Managing `Begrippenlijst` (glossary terms) from this screen.
- Automatically archiving the previous published version when a newer concept version is published (admins archive manually from `CmsModuleCasesScreen`).
- Persisting manual/free-form `x, y` coordinates in the backend.
- Changes to nurse-facing screens (`ModuleOverviewScreen`, `CasePracticeScreen`).
- Backend API implementation (only the frontend service integration and contract expectations are scoped here).
