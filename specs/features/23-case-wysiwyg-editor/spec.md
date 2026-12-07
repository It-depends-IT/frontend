# CMS case step WYSIWYG editors

## Goal

An admin opens any step from the modular case flowchart (`/cms/modules/:id/cases/:caseId/edit`) by clicking its card in view mode and lands on a dedicated, learner-styled step content editor at `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`. Every step type (`Introductie`, `Situatie`, `Vraag` with and without images, `Beslismoment`, `Meerkeuzevraag`, `Casus Afgerond`, and `Casus Beëindigd`) gets an editor matched to its clinical purpose, using a calm, accessible TipTap WYSIWYG editor for all long-text fields and a targeted anti-scroll layout.

## Context

- Extends Feature 21 (`specs/features/21-cms-modular-case-editor/spec.md`) by replacing the temporary view-mode click banner (`"De inhoudseditor voor '<stapnaam>' wordt in een volgende stap toegevoegd."`) in `src/screens/CmsCaseEditorScreen.tsx` with direct navigation to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.
- Access control follows `src/services/authService.ts`:
  - Viewing any step editor requires CMS access (`hasCmsAccess(user)`); non-admin nurses redirect to `/menu` and unauthenticated users redirect to `/login`.
  - Editing step content, uploading images, saving, and cloning a `Gepubliceerd` case to a new `Concept` copy require case write permission (`hasCaseWriteAccess(user)`). Read-only CMS users can inspect step content in read-only mode with no edit or save controls.
- Reuses the shared CMS `AppHeader` (`src/components/AppHeader.tsx`, `variant="cms"`, `activeSection="module"`, title `Module - <module title>` falling back to `Module` while loading) and `CaseStepIcon` (`src/components/CaseStepIcon.tsx`).
- Step IDs in `:stepId` map directly to the existing graph model in `src/utils/caseGraph.ts`:
  - `introductie` — fixed case-level `Introductie` card (backed by `Case.description` and optional intro subtitle).
  - `situation-start` (`SITUATION_NODE_ID`) — fixed `Situatie` `Startstap` (backed by `Case.background_text` and optional situation image).
  - `<questionUuid>` — persisted `Question` row (`Vraag`, `Beslismoment`, or `Meerkeuzevraag`).
  - `end-finish-<questionUuid>` — virtual `Casus Afgerond` terminal screen (`Option { ends_case: true, is_correct: true, next_question_uuid: null }`).
  - `end-retry-<questionUuid>` — virtual `Casus Beëindigd` terminal screen (`Option { ends_case: true, is_correct: false, next_question_uuid: null }`).
- Backend / CMS OpenAPI (`/api/docs/CMS/openapi.json`) alignment:
  - **Existing live endpoints:** `GET/PUT /api/cms/cases/{id}`, `GET/POST/PUT/DELETE /api/cms/questions/{id}`, `GET/POST/PUT/DELETE /api/cms/options/{id}` via `apiRequest` in `src/services/apiClient.ts`.
  - **Image uploads:** wired through a dedicated service function targeting `POST /api/cms/assets` (multipart file upload returning `{ uuid, filename, mimetype, path }`) with client-side file type/size validation and graceful Dutch error handling.
  - **Strict `additionalProperties: false` compatibility:** live `*Input` payloads continue sending only OpenAPI-accepted fields today, while safely reading and preserving optional upcoming backend fields when present (matching Spec 21's compatibility pattern):
    - `Beslismoment` 4-level clinical assessment: maps `OPTIMAL` and `APPROPRIATE` → `is_correct: true` and `AWKWARD` and `UNSAFE` → `is_correct: false` on live `OptionInput`, while supporting an optional `assessment?: 'OPTIMAL' | 'APPROPRIATE' | 'AWKWARD' | 'UNSAFE'` field once exposed by the backend.
    - `Vraag` & `Meerkeuzevraag` general feedback (`Bij juist antwoord` / `Bij onjuist antwoord`): mirrored automatically onto `Option.explanation` on live API saves (`Bij juist antwoord` written to all options with `is_correct: true`; `Bij onjuist antwoord` written to all options with `is_correct: false`, and read back from the first matching correct/incorrect option on load) so feedback persists immediately on the live backend, while seamlessly preferring dedicated `Question.feedback_correct` / `Question.feedback_incorrect` fields once exposed by the backend.
    - `Casus Afgerond` & `Casus Beëindigd` closing screens stay strictly separate from any incoming `Beslismoment` choice's own `option.explanation` so editing an end screen never overwrites a choice's immediate feedback (persisted via dedicated end-screen fields once exposed by the backend, with safe non-destructive fallback handling until then).
    - Optional `Question.title`, `Question.instruction`, `Case.intro_subtitle`, `Case.situation_title`, and `Case.situation_image_uuid` are read cleanly when present and fall back to existing persisted fields (`Case.description`, `Case.background_text`, `Question.description`) without breaking live OpenAPI payloads.
- Approved new dependencies for this feature: TipTap core & Standard toolbar extensions (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link`). No other rich-text or UI libraries.

## Constraints

- Route URL is `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.
- All user-facing copy (labels, toolbar tooltips, ARIA labels, validation errors, banners, dialogs) must be in **Dutch**, short, concrete, and literal (matching `specs/product.md` and `AGENTS.md`).
- Reuse UMCG design tokens and CSS custom properties from `src/theme/tokens.ts` and `src/styles/global.css`.
- `Vraag` with images and `Vraag` without images are **not** separate node types; both live inside the single `Vraag` editor via an in-editor toggle that switches `Question.type` between `'TRUE_FALSE'` and `'IMAGE'`.
- All long-text fields use the shared TipTap WYSIWYG editor configured with the **Standard** toolbar only (Bold, Italic, Headings H2/H3, Bullet list, Numbered list, Link, Undo, Redo).
- Graph structure editing (creating/connecting/reordering steps or changing which step a `Beslismoment` branch points to) stays on the flowchart screen (`Structuur bewerken`), not inside the step content editor.
- Responsive across desktop (`>= 900px`) and mobile (`< 900px`) with zero horizontal page overflow.
- Full keyboard and touch accessibility; every interactive target (toolbar buttons, tabs, choice rows, inputs, checkboxes, radios, save/back buttons) must be at least `40px` tall/wide (`44px` preferred).

## Requirements

### Navigation, header, sticky action bar & step switching

- In `CmsCaseEditorScreen` view mode (both desktop canvas and mobile list), clicking `Introductie`, `Situatie`, any question node, or any `Casus Afgerond` / `Casus Beëindigd` card navigates directly to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` (no placeholder status banner).
- Render the shared `AppHeader` (`variant="cms"`, `activeSection="module"`, title `Module - <module title>` falling back to `Module` while loading) identically across loading, `404`, error, and ready states.
- Directly below `AppHeader`, render a **sticky compact action bar** that stays pinned cleanly while scrolling long content:
  - Left side: `CaseStepIcon`, literal step type eyebrow (`Introductie`, `Situatie · Startstap`, `Vraag`, `Beslismoment`, `Meerkeuzevraag`, `Casus Afgerond`, or `Casus Beëindigd`), step heading, case status badge (`Concept`, `Gepubliceerd`, or `Gearchiveerd`), and optional CMS-only version badge (`v2`, `v3`, … when `version > 1`).
  - Right side: `Ga terug` (outlined, navigating back to `/cms/modules/:id/cases/:caseId/edit`) and `Opslaan` (primary, shown only when editable — `hasCaseWriteAccess(user)` and `caseStatus === 'draft'` — and disabled when there are no unsaved changes or while saving).
- At the bottom of the editor, render a calm step-navigation bar showing `Vorige stap`, `Stap X van Y` (ordered deterministically using `computeDagreLayout(graph).orderedIds` with `Introductie` first), and `Volgende stap`. Navigating away via `Ga terug`, `Vorige stap`, or `Volgende stap` when dirty triggers the unsaved-changes confirmation dialog.

### View mode, published cloning & read-only enforcement

- **Editing a `Concept` case (`hasCaseWriteAccess(user)` is true):** all fields, option controls, image uploaders, and TipTap toolbars are interactive and save directly via the CMS service.
- **Opening a step in a `Gepubliceerd` case:**
  - Opens in **read-only mode** (no live mutation of the published case; all inputs disabled, TipTap editors set to `editable: false`, `Opslaan` hidden).
  - If `hasCaseWriteAccess(user)` is true, display a calm banner directly beneath the sticky action bar explaining that the published version remains live for practicing nurses, with a primary **`Nieuwe conceptversie (v<N>) aanmaken`** button.
  - Clicking that button opens the accessible clone confirmation dialog (reusing `ClonePublishedCaseDialog` behavior from Spec 21). On confirm, clones the case via `clonePublishedCaseToDraft`, remaps `:stepId` to the corresponding cloned step ID (`introductie`, `situation-start`, cloned question UUID, or cloned virtual end ID), and navigates straight to the matching step editor of the new editable `Concept` copy with a calm confirmation banner.
- **Opening a step in a `Gearchiveerd` case (or as a read-only CMS user):**
  - Strictly read-only: hide `Opslaan`, hide cloning controls, disable all fields and TipTap toolbars; on `Gearchiveerd` cases display `"Deze casus is gearchiveerd en kan alleen worden bekeken."`.

### Shared TipTap WYSIWYG editor (Standard toolbar)

- Implement one reusable `<RichTextEditor />` component backed by TipTap (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-link`) and styled exclusively with UMCG CSS custom properties.
- **Standard toolbar controls** (each button `>= 40px × 40px`, `type="button"`, clear `aria-label`, `aria-pressed` for active formatting marks/nodes, keyboard-reachable):
  1. `Vet` (`Bold`)
  2. `Cursief` (`Italic`)
  3. `Kop 2` (`Heading level 2`)
  4. `Kop 3` (`Heading level 3`)
  5. `Opsomming` (`Bullet list`)
  6. `Genummerde lijst` (`Ordered list`)
  7. `Link` (accessible inline URL prompt/dialog supporting `https://` / `http://` links with `rel="noopener noreferrer"` and an option to remove an existing link; never relies on `window.prompt` in final implementation)
  8. `Ongedaan maken` (`Undo`) & `Opnieuw` (`Redo`)
- Outputs clean, sanitized HTML (stripping disallowed scripts/inline styles on paste and render) and converts plain-text legacy API values cleanly into paragraphs on load.
- Respects `readOnly` mode (`editable: false`, toolbar disabled, calm read-only surface tint).

### Per-step editors (all 7 node types)

#### 1. `Introductie` (single-column learner layout)
- Read-only case title field referencing `Gegevens bewerken` on the flowchart screen.
- Optional **Korte subtitel** text input (single-line).
- **Introductietekst** (TipTap WYSIWYG — persisted to `Case.description`).

#### 2. `Situatie` (single-column learner layout)
- Optional **Kop boven de situatie** text input (e.g., `"Maak kennis met mevrouw C."`).
- **Achtergrond & actuele situatie** (TipTap WYSIWYG — persisted to `Case.background_text`; shown to nurses before the first question and inside `Casus teruglezen`).
- Optional **Afbeelding bij situatie** upload block (preview thumbnail, filename, `Afbeelding uploaden` / `Afbeelding wijzigen` / `Afbeelding verwijderen`).

#### 3. `Vraag` — met en zonder afbeeldingen (single-column learner layout, 1 unified node)
- **Staptitel** (editable short internal title shown on the flowchart card, e.g., `"Fluxus afkapwaarde"`, separate from `Vraagtekst`).
- **Vraagtekst** (question heading shown to the nurse, e.g., `"Was het bloedverlies rond de bevalling een fluxus?"`).
- **Toelichting / instructie onder de vraag** (optional short text, e.g., `"Gebruik hier de Nederlandse afkapwaarde: 1000 ml binnen 24 uur."`).
- **Volgorde van antwoorden** select (`Vaste volgorde` → `'INDEX'` | `Willekeurige volgorde` → `'RANDOM'`).
- **Toggle: `Afbeeldingen bij antwoorden tonen`:**
  - Switches `Question.type` between `'TRUE_FALSE'` (off) and `'IMAGE'` (on) on the **same node**.
  - **When off:** renders answer options (`A`, `B`, `C`, …) as clean horizontal rows with letter badge, option text input, single-select `Juist` radio (`>= 44px`), and remove button (disabled/hidden when only 2 options remain).
  - **When on:** renders answer options as a responsive **3-column card grid on desktop** (1-column on mobile), matching the nurse image-question layout; each card has option letter, image preview + upload/replace/remove controls, caption input, and single-select `Juist` radio. Images per option are completely **optional** with no nagging or missing-image warnings (admins review and take responsibility for image completeness).
  - Turning the toggle off preserves uploaded `image_uuid` references until saved so accidental toggles never lose data immediately.
- `+ Optie toevoegen` button (`>= 44px`), minimum 2 options, single-select radio for marking the `Juist` option (`is_correct: true`). Incomplete `Concept` drafts can always be saved freely.
- **Tabbed general feedback box** (targeted anti-scroll layout — one full-width TipTap WYSIWYG box below options, zero layout shift; switching tabs keeps both edits in memory until `Opslaan`):
  - Two `>= 44px` tabs: **`✓ Bij juist antwoord`** (green active styling) and **`Bij onjuist antwoord`** (soft red active styling).
  - Each tab displays a subtle literal status (`ingevuld` / `leeg`).
  - Persisted to live API by mirroring `Bij juist antwoord` onto every `is_correct: true` option's `explanation` and `Bij onjuist antwoord` onto every `is_correct: false` option's `explanation` (or to `Question.feedback_correct` / `feedback_incorrect` once available).

#### 4. `Beslismoment` (desktop master-detail split, 4 action-focused clinical ratings)
- Top compact question card: editable **Staptitel** (flowchart card name), **Vraagtekst** (optional), **Toelichting / instructie** (e.g., `"Kies de optimale eerste handeling in deze situatie."`), and **Volgorde van antwoorden** (`INDEX` / `RANDOM`).
- **4 action-focused clinical `beoordelingen`** (exclusive to `Beslismoment`; never shown on `Vraag` or `Meerkeuzevraag`), each with distinct calm color + icon + literal label (never color alone):
  1. `Optimale handeling` (`OPTIMAL`) — Green + `✓` (`is_correct: true`)
  2. `Passende handeling` (`APPROPRIATE`) — Calm Blue + `✓` (`is_correct: true`)
  3. `Onhandige handeling` (`AWKWARD`) — Warm Amber + `!` (`is_correct: false`)
  4. `Onveilige handeling` (`UNSAFE`) — Soft Red + `⚠` (`is_correct: false`)
- **Rating rules & smart defaults:**
  - Flexible routing: **any** rating (including `Onveilige handeling`) may link to either a follow-up step or `Casus Beëindigd` in the flowchart; the rating never forces or blocks graph connections.
  - At least 1 `Optimale handeling` is required for publishing (multiple `Optimale handeling` choices are allowed). Saving a `Concept` draft with zero `Optimale handeling` choices is always **allowed**, displaying a calm neutral reminder (`"Let op voor publicatie: er is nog geen keuze gemarkeerd als Optimale handeling. Je kunt dit concept wel al opslaan."`).
  - Defaults when adding choices: the first choice defaults to `Optimale handeling`; every additional choice created via `+ Keuze toevoegen` defaults to `Onhandige handeling`.
- **Desktop layout (`>= 900px`) — Master-detail split (targeted anti-scroll):**
  - **Left column (~42% width):** compact list of all choices (`A`, `B`, `C`, `D`, …) plus `+ Keuze toevoegen`. Each selectable row (`>= 60px`) displays the letter, truncated choice text, colored rating pill (icon + label), read-only linked follow-up target chip (`→ Vraag 2`, `→ Casus Beëindigd`, or `Nog niet gekoppeld`), and a subtle `✓ Feedback` / `Geen feedback` indicator. Switching choices keeps all edited choices in memory (the entire step saves together on `Opslaan`).
  - **Right column (~58% width):** focused editor for the **currently selected choice only** (so only 1 TipTap toolbar is visible at a time and the layout stays completely still): choice text input, `Beoordeling` dropdown (`4` ratings), read-only `Vervolgstap` chip, **Feedback bij keuze `<letter>`** (TipTap WYSIWYG — persisted to `option.explanation`), and `Verwijder keuze` button.
- **Deleting a linked choice:** if the choice currently links to a downstream step or terminal card in the flowchart (`nextNodeId !== null` or `endsCase === true`), clicking `Verwijder keuze` opens an accessible confirmation dialog naming the linked step and stating that removing the choice will unlink that connection (leaving the downstream step on the flowchart as `Losgekoppeld`). Minimum 2 choices required.

#### 5. `Meerkeuzevraag` (single-column learner layout)
- Compact question card: editable **Staptitel** (flowchart card name), **Vraagtekst** (e.g., `"Wat doe je nadat het bloedverlies afneemt?"`), **Toelichting / instructie** (e.g., `"Er zijn meerdere antwoorden juist. Selecteer alle passende vervolgstappen."`), and **Volgorde van antwoorden** (`INDEX` / `RANDOM`).
- Answer options list (`A`, `B`, `C`, `D`, …) with `+ Optie toevoegen` (minimum 2 options), where each row has letter badge, option text input, **`Juist` multi-select checkbox** (`>= 44px`, multiple options may be marked `is_correct: true`), and remove button (when `> 2` options). Displays live count (`"X gemarkeerd als juist"`) and a calm neutral reminder when 0 options are marked `Juist` (never blocking `Opslaan` on a `Concept` draft).
- **Tabbed general feedback box** (same anti-scroll pattern as `Vraag`, keeping both tabs in memory until `Opslaan`): **`✓ Bij juiste selectie`** and **`Bij onvolledige of onjuiste selectie`** tabs with filled/empty indicator and one full-width TipTap WYSIWYG editor.

#### 6. `Casus Afgerond` (single-column learner layout)
- Calm green-accented completion card matching the nurse completion screen:
  - **Koptekst** (short text, default `"Je hebt deze casus doorlopen"`).
  - **Korte subtitel** (optional, e.g., `"Neem je inzichten mee naar een gesprek met je begeleider."`).
  - **Afrondingstekst & reflectievragen** (TipTap WYSIWYG — e.g., `"Wat neem je mee?"` bullet list).
  - Kept strictly separate from any incoming `Beslismoment` choice's `option.explanation` so editing `Casus Afgerond` never overwrites immediate choice feedback.

#### 7. `Casus Beëindigd` (single-column learner layout)
- Calm soft-red-accented card with guilt-free helper hint:
  - **Koptekst** (short text, default `"Deze route stopt hier"`).
  - **Korte subtitel** (optional, e.g., `"Je kunt de casus rustig opnieuw proberen vanaf het begin."`).
  - **Toelichting waarom deze route stopt** (TipTap WYSIWYG — encourages calm clinical explanation without guilt wording).
  - Kept strictly separate from any incoming `Beslismoment` choice's `option.explanation` so editing `Casus Beëindigd` never overwrites the immediate feedback shown under the stopping choice.

### Image uploads (`/api/cms/assets`)

- Used for `Vraag` option images (when `Afbeeldingen bij antwoorden tonen` is on) and the optional `Situatie` image.
- Validate client-side before uploading: allow `image/png`, `image/jpeg`, and `image/webp`, maximum `5 MB`. Invalid files show a literal Dutch inline error (`role="alert"`) without clearing other fields.
- While uploading, show a non-jumping inline status indicator on that image slot and disable duplicate clicks on that slot.
- On upload success, store the returned `asset.uuid` (`image_uuid`) and render the returned preview URL (`asset.path`) with accessible `alt` text; on failure, show a literal Dutch error alert with retry capability and preserve all other form edits.
- Removing an image clears `image_uuid` to `null` (confirmed or undoable until `Opslaan`).

### Saving, unsaved-changes guard & local draft recovery

- **Explicit, non-blocking draft save:** clicking `Opslaan` on a `Concept` step **always saves work in progress** — even when fields such as `Vraagtekst`, option texts, feedback, images, or `Juist` / `Optimale handeling` selections are still incomplete — so busy admins can save mid-way and resume later. Empty `Staptitel` falls back safely to its existing default step label (`Vraag N`, `Beslismoment N`, `Meerkeuzevraag N`). Persists updates via `cmsCaseEditorService.ts`, clears the local draft for that step, updates the saved snapshot, and shows a calm status banner (`"Wijzigingen opgeslagen."`). On API error, keep all edits intact and show an inline Dutch `role="alert"`.
- **Unsaved-changes guard:** clicking `Ga terug`, `Vorige stap`, or `Volgende stap` while dirty opens an accessible dialog (`role="dialog"`, `aria-modal="true"`) with three `>= 44px` actions: `Blijf bewerken` (default focus), `Verwerpen`, and `Opslaan`. Switching tabs (`Bij juist antwoord` / `Bij onjuist antwoord`) or switching choices inside `Beslismoment` never triggers the dialog and preserves all edits in memory.
- **Local draft backup:** while editing a `Concept` step with unsaved changes, mirror the working step state to `sessionStorage` keyed by `caseId` + `stepId`. Reopening the step with an unsaved local draft offers a calm recovery banner (`Herstellen` / `Verwerpen`) so refreshing the browser never silently loses written text.

### Data loading, 404 & error states

- Fetch module metadata, case data, questions, and options via `loadCmsCaseEditorData` (or reuse passed navigation state while refreshing cleanly).
- Show one unified loading indicator (`role="status"`, `"Stap laden"`) during initial load.
- If the module, case, or `:stepId` does not exist in the case graph, show `"Deze stap kon niet worden gevonden."` with a primary `Terug naar overzicht` button navigating to `/cms/modules/:id/cases/:caseId/edit`.
- On network/server error, show a Dutch error alert (`role="alert"`) with an `Opnieuw proberen` button.

### Responsive mobile layout (`< 900px`)

- All single-column editors stack naturally with zero horizontal overflow.
- `Vraag` with images collapses its 3-column image card grid to a single vertical column.
- `Beslismoment` switches from desktop master-detail to a single-column list where tapping a choice expands its editor & WYSIWYG box (1 choice expanded at a time so mobile never stacks 4 open TipTap toolbars).
- The sticky action bar wraps cleanly into compact rows while keeping `Ga terug` and `Opslaan` at `>= 44px`.

### ADHD/autism check

- **Small first step:** Clicking any step opens directly into one focused editor; `Beslismoment` pre-selects the first choice and shows only 1 WYSIWYG toolbar at a time; new `Beslismoment` choices prefill smart defaults (`Optimale handeling` first, `Onhandige handeling` for additional choices).
- **No surprises:** Never auto-navigates after saving; never mutates a `Gepubliceerd` case in place (requires explicit confirmation to clone `v2`); toggling images off on `Vraag` does not silently destroy image references before saving; no new animations, sounds, or auto-focus jumps.
- **Still layout:** Sticky top action bar, master-detail split on `Beslismoment`, and tabbed `Juist`/`Onjuist` feedback on `Vraag`/`Meerkeuzevraag` keep page height steady and avoid vertical reflow when switching choices or tabs.
- **Big targets:** Every TipTap toolbar button, tab, choice row, radio/checkbox hit area, upload button, and action button is at least `40px` (`44px` preferred).
- **Literal text & no guilt:** Uses action-focused clinical labels (`Optimale handeling`, `Passende handeling`, `Onhandige handeling`, `Onveilige handeling`), literal validation messages, and calm draft notices (never `"fout"`, `"gezakt"`, or `"te laat"`).
- **Safe data:** Explicit `Opslaan`, `sessionStorage` draft recovery per step, unsaved-changes dialog on `Ga terug` / `Vorige stap` / `Volgende stap`, and explicit confirmation before deleting a `Beslismoment` choice linked to a downstream flowchart step.

## Acceptance Criteria

- [ ] Clicking `Introductie`, `Situatie`, any question step, `Casus Afgerond`, or `Casus Beëindigd` in view mode on `CmsCaseEditorScreen` (desktop and mobile) navigates to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.
- [ ] Route guard redirects unauthenticated users to `/login` and nurses to `/menu`; read-only CMS users and `Gearchiveerd` cases render strictly read-only with no `Opslaan` or clone controls.
- [ ] Opening a step in a `Gepubliceerd` case renders read-only with a `Nieuwe conceptversie (v<N>) aanmaken` button that confirms, clones the case into a `Concept` copy, and navigates to the corresponding cloned step editor.
- [ ] Shared `RichTextEditor` uses TipTap with the Standard toolbar (`Vet`, `Cursief`, `Kop 2`, `Kop 3`, `Opsomming`, `Genummerde lijst`, `Link`, `Ongedaan maken`, `Opnieuw`), `>= 40px` buttons, Dutch ARIA labels, sanitized HTML output, and read-only support.
- [ ] `Introductie`, `Situatie` (with optional `/api/cms/assets` image upload), `Casus Afgerond`, and `Casus Beëindigd` render calm single-column editors with WYSIWYG long-text fields and persist cleanly via the CMS service.
- [ ] `Vraag` supports editable `Staptitel`, both text-only (`TRUE_FALSE`) and image cards (`IMAGE`, 3-column desktop grid with optional `/api/cms/assets` upload and no missing-image nagging) via one unified toggle inside the same node, single-select `Juist` radio, option sort order, and tabbed `Bij juist antwoord` / `Bij onjuist antwoord` WYSIWYG feedback mirrored onto `Option.explanation` on live saves.
- [ ] `Beslismoment` renders editable `Staptitel`, the desktop master-detail split (`>= 900px`) and mobile single-expanded list (`< 900px`), all 4 action-focused `beoordelingen` (`Optimale handeling` green `✓`, `Passende handeling` blue `✓`, `Onhandige handeling` amber `!`, `Onveilige handeling` red `⚠`) with smart defaults, flexible routing, calm draft reminder when no `Optimale handeling` is selected, read-only linked target chips, per-choice WYSIWYG feedback, `is_correct` API mapping + optional `assessment` support, and confirmation when deleting a linked choice.
- [ ] `Meerkeuzevraag` supports editable `Staptitel`, multi-select `Juist` checkboxes (with calm reminder when 0 marked, never blocking draft save), option sort order, and tabbed `Bij juiste selectie` / `Bij onvolledige of onjuiste selectie` WYSIWYG feedback mirrored onto `Option.explanation`.
- [ ] `Opslaan` on `Concept` steps always allows saving incomplete work in progress (only rejecting invalid image file type/size client-side); sticky top action bar (`Ga terug`, `Opslaan`) and bottom step navigation (`Vorige stap`, `Stap X van Y`, `Volgende stap`) enforce the unsaved-changes confirmation dialog when dirty and mirror unsaved edits to `sessionStorage` with calm draft recovery on reload.
- [ ] Loading, invalid `:stepId` `404`, and API error retry states render cleanly in Dutch, and save/upload failures preserve all unsaved user input.
- [ ] Unit and component tests in `__tests__/` cover all 7 step editors, TipTap `RichTextEditor`, `Vraag` image toggle + asset upload validation/errors, `Beslismoment` 4-level ratings + master-detail + linked-delete confirmation, `Meerkeuzevraag` multi-select + feedback mirroring, non-blocking `Concept` draft saves, `Gepubliceerd` read-only + clone flow, `Gearchiveerd`/RBAC read-only gating, unsaved-changes guard, and `sessionStorage` recovery.

## Out of Scope

- Changing graph connections, inserting/deleting steps, or rewiring `Beslismoment` branch targets from inside the step content editor (handled in `Structuur bewerken` from Spec 21).
- Enforcing content-completeness or missing-image review checks inside the step editor (reviewing content and image completeness is the admin's responsibility).
- Editing `Begrippenlijst` (glossary terms).
- Nurse-facing screen updates (`CasePracticeScreen.tsx` HTML rendering or 4-level badge rendering — separate follow-up feature once backend contract is finalized).
- Backend API implementation (OpenAPI extensions for `Option.assessment`, `/api/cms/assets`, and dedicated end-screen fields).
- Tables and inline images inside the TipTap toolbar (intentionally kept to Standard toolbar).
