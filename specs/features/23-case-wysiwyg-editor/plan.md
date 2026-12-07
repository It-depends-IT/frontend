# CMS case step WYSIWYG editors — Plan

Source: [spec.md](./spec.md)

Add the `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` route (`CmsCaseStepEditorScreen`) with tailored editors for all 7 step types (`Introductie`, `Situatie`, `Vraag` with/without images, `Beslismoment` with 4 clinical ratings and desktop master-detail, `Meerkeuzevraag`, `Casus Afgerond`, and `Casus Beëindigd`), a shared TipTap Standard WYSIWYG editor (`RichTextEditor`), `/api/cms/assets` image upload support, non-blocking `Concept` draft saving, `Gepubliceerd` read-only + `v2` clone remapping, and direct navigation from `CmsCaseEditorScreen` view mode.

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + React Testing Library (`__tests__/`).
- **Approved new dependencies:** `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link` (install with `pnpm add` outside sandbox on Windows per `AGENTS.md`). No other new packages.
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `title="Module - <title>"`, `activeSection="module"`).
  - `src/components/CaseStepIcon.tsx` (`INTRO`, `SITUATION`, `QUESTION`, `MULTIPLE_CHOICE`, `DECISION`, `FINISH`, `RETRY`).
  - `src/components/CaseEditorActionDialogs.tsx` (`ClonePublishedCaseDialog`, `UnsavedGraphDialog`).
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`).
  - `src/services/authService.ts` (`hasCmsAccess`, `hasCaseWriteAccess`).
  - `src/services/cmsCaseEditorService.ts` (`loadCmsCaseEditorData`, `clonePublishedCaseToDraft`, `createCmsOption`, `updateCmsOption`, `deleteCmsOption`, `updateCmsQuestion`, `mapCaseEditorError`, `resolveCmsCaseVersion`).
  - `src/services/cmsCasesService.ts` (`updateCmsCase`, `isNotFoundError`, `CmsItemStatus`).
  - `src/utils/caseGraph.ts` (`CaseEditorGraph`, `EditorNode`, `EditorOption`, `SITUATION_NODE_ID`, `computeDagreLayout`, `isTerminalStepKind`).
  - `src/utils/useMediaQuery.ts` (`useIsDesktop`).
  - `src/styles/global.css` (existing UMCG tokens, `.modules-shell`, `.modules-loading`, `.modules-error`, `.modal-backdrop`, `.modal-card`, `.cms-editor-badge*`, `.cms-editor-banner*`, `.cms-editor-btn*`, `.alert-error`, `.spinner`).
- **Live API contract (`/api/docs/CMS/openapi.json`):**
  - `PUT /api/cms/cases/{id}` (`CaseInput`: `module_uuid`, `type`, `sort_index`, `name`, `description`, `background_text`, `estimated_study_time`, `start_question_uuid`; `additionalProperties: false`).
  - `PUT /api/cms/questions/{id}` (`QuestionInput`: `case_uuid`, `description`, `type: 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE'`, `option_sort_type: 'INDEX' | 'RANDOM'`; `additionalProperties: false`).
  - `POST/PUT/DELETE /api/cms/options` (`OptionInput`: `question_uuid`, `text`, `image_uuid`, `is_correct`, `ends_case`, `next_question_uuid`, `explanation`, `sort_index`; `additionalProperties: false`).
  - `POST /api/cms/assets` (multipart `FormData` with `file`; returns `{ uuid, filename, mimetype, path }`).
  - **Optional upcoming backend fields** read cleanly when returned by the API (and never sent on live `*Input` bodies while `additionalProperties: false` applies): `Option.assessment` (`'OPTIMAL' | 'APPROPRIATE' | 'AWKWARD' | 'UNSAFE'`), `Question.title`, `Question.instruction`, `Question.feedback_correct`, `Question.feedback_incorrect`, `Case.intro_subtitle`, `Case.situation_title`, `Case.situation_image_uuid`, and dedicated end-screen heading/subtitle/body fields.
- **Pinned implementation decisions:**
  - Extend `apiRequest` in `src/services/apiClient.ts` to pass `FormData` directly (omitting `Content-Type` so the browser sets the multipart boundary).
  - Persist `Vraag` and `Meerkeuzevraag` general feedback (`Bij juist antwoord` / `Bij onjuist antwoord`) by mirroring onto `Option.explanation` on live saves (`is_correct: true` options get correct feedback; `is_correct: false` options get incorrect feedback) and reading back on load; prefer `Question.feedback_correct` / `feedback_incorrect` automatically once present.
  - Keep `Casus Afgerond` and `Casus Beëindigd` closing-screen content strictly separate from incoming `Beslismoment` choice `option.explanation` values so editing an end screen never overwrites immediate choice feedback.
  - Preserve linear question outgoing graph links (`next_question_uuid` / `ends_case`) automatically when saving `Vraag` or `Meerkeuzevraag` even if the admin switches which option is marked `Juist`.
  - Use a lightweight `sessionStorage` metadata overlay (`umcg_cms_step_meta_${caseId}`) for pending backend fields (`Staptitel`, `Toelichting`, 4-level `assessment`, `Introductie` subtitle, `Situatie` heading/image, and separate `FINISH`/`RETRY` copy) so navigating between steps and the flowchart reflects saved values seamlessly today while always yielding to backend fields when present.
  - Build link insertion inside `RichTextEditor` using an accessible inline popover/dialog inside the toolbar (never `window.prompt`), validating `http://` / `https://` URLs and applying `rel="noopener noreferrer"`.
  - Sanitize rich-text HTML with a zero-dependency DOMParser allowlist (`p`, `br`, `strong`, `b`, `em`, `i`, `h2`, `h3`, `ul`, `ol`, `li`, `a[href,target,rel]`).
- **Constraints:**
  - Do not create separate node types for `Vraag` with images vs. without images; toggle `TRUE_FALSE` ↔ `IMAGE` inside `QuestionStepEditor`.
  - Do not enforce blocking content/image completeness checks on `Opslaan` in `Concept` drafts (only validate image file type/size client-side before uploading).
  - Do not add tables or inline images to the TipTap toolbar (Standard toolbar only).
  - Do not modify `CasePracticeScreen.tsx`, `Begrippenlijst`, `CmsCaseFormScreen.tsx`, `CmsModuleFormScreen.tsx`, `CmsModulesScreen.tsx`, or `CmsModuleCasesScreen.tsx`.
  - Preserve existing `data-testid` attributes across the repo.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Clicking any step opens one focused editor; `Beslismoment` pre-selects the first choice so only 1 WYSIWYG toolbar is visible; first `Beslismoment` choice defaults to `Optimale handeling` and additional choices default to `Onhandige handeling`.
  - **No surprises:** Saving stays on the step (no auto-navigation); `Gepubliceerd` opens read-only and requires confirmation before cloning `v2`; toggling images off on `Vraag` preserves `image_uuid` until `Opslaan`; no new animations, sounds, or auto-focus jumps.
  - **Still layout:** Sticky top action bar, desktop master-detail split on `Beslismoment`, and tabbed `Juist`/`Onjuist` feedback on `Vraag`/`Meerkeuzevraag` keep page height steady with zero reflow when switching choices or tabs.
  - **Big targets:** Every TipTap toolbar button, tab, choice row, radio/checkbox, upload control, and action button is at least `40px` (`44px` preferred).
  - **Literal text & no guilt:** Action-focused Dutch clinical labels (`Optimale handeling`, `Passende handeling`, `Onhandige handeling`, `Onveilige handeling`), calm neutral draft reminders, and no missing-image nagging or guilt phrasing.
  - **Safe data:** Non-blocking `Opslaan` for `Concept` drafts, `sessionStorage` draft recovery per `caseId` + `stepId`, unsaved-changes dialog (`Blijf bewerken` default focus / `Verwerpen` / `Opslaan`) on `Ga terug` / `Vorige stap` / `Volgende stap`, and explicit confirmation before deleting a `Beslismoment` choice linked to a downstream step.

## Target structure

- **Change:** `package.json` — add `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link`.
- **Change:** `src/services/apiClient.ts` — support `FormData` request bodies in `apiRequest`.
- **Change:** `src/utils/caseGraph.ts` — export `INTRO_STEP_ID`, optional `assessment` on `SourceOptionRecord` / `EditorOption`, and `buildOrderedStepSequence(graph)` helper.
- **Add:** `src/utils/richText.ts` — pure HTML sanitizer, plain-text-to-HTML normalizer, and empty-HTML check.
- **Add:** `src/utils/stepEditorState.ts` — pure types (`ClinicalRating`, `CLINICAL_RATING_META`, `StepEditorDraft`, `StepNavItem`), DTO-to-draft mappers for all 7 step kinds, feedback mirroring helpers, and dirty-state comparison.
- **Add:** `src/utils/stepEditorDraftStorage.ts` — `sessionStorage` unsaved-draft backup/restore keyed by `caseId` + `stepId` plus lightweight step-metadata overlay for pending backend fields.
- **Add:** `src/services/cmsAssetService.ts` — client-side file validation (`PNG`/`JPEG`/`WebP`, max `5 MB`) and `uploadCmsAsset(token, file)` via `POST /api/cms/assets`.
- **Change:** `src/services/cmsCaseEditorService.ts` — return `questionIdMap` from `clonePublishedCaseToDraft`, add `remapStepIdAfterClone`, hydrate step metadata overlay in `loadCmsCaseEditorData`, and add `saveCmsStepContent`.
- **Add:** `src/components/RichTextEditor.tsx` — reusable TipTap Standard WYSIWYG editor with accessible Dutch toolbar, inline link dialog, sanitized HTML output, and `readOnly` mode.
- **Add:** `src/components/StepImageUploadField.tsx` — reusable image preview/upload/replace/remove component wired to `cmsAssetService`.
- **Add:** `src/components/StepFeedbackTabs.tsx` — reusable tabbed `Juist`/`Onjuist` WYSIWYG feedback panel shared by `Vraag` and `Meerkeuzevraag`.
- **Add:** `src/components/stepEditors/NarrativeStepEditor.tsx` — single-column editors for `Introductie`, `Situatie`, `Casus Afgerond`, and `Casus Beëindigd`.
- **Add:** `src/components/stepEditors/QuestionStepEditor.tsx` — unified single-column editor for `Vraag` (with/without images toggle, 3-column image cards, single-select `Juist`, sort order, `StepFeedbackTabs`).
- **Add:** `src/components/stepEditors/DecisionStepEditor.tsx` — `Beslismoment` editor (desktop master-detail split, mobile single-expanded card, 4 clinical ratings, linked target chips, per-choice WYSIWYG, linked-choice delete confirmation dialog).
- **Add:** `src/components/stepEditors/MultipleChoiceStepEditor.tsx` — `Meerkeuzevraag` editor (multi-select `Juist` checkboxes, live count + calm 0-selected note, sort order, `StepFeedbackTabs`).
- **Add:** `src/screens/CmsCaseStepEditorScreen.tsx` — `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` screen with sticky action bar, read-only/clone banner, draft recovery, step editor dispatch, unsaved-changes guard, and bottom step navigation.
- **Change:** `src/screens/CmsCaseEditorScreen.tsx` — navigate to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` when clicking `Introductie` or any flowchart node in view mode (desktop and mobile).
- **Change:** `src/App.tsx` — register `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` under `hasCmsAccess(user)`.
- **Change:** `src/styles/global.css` — add `.cms-step-*` and `.cms-richtext-*` styles aligned to UMCG tokens and `< 900px` mobile rules.
- **Add:** `__tests__/richText.test.ts` — unit tests for `richText.ts`, `stepEditorState.ts`, `stepEditorDraftStorage.ts`, and `cmsAssetService.ts`.
- **Add:** `__tests__/RichTextEditor.test.tsx` — component tests for TipTap toolbar buttons, link dialog, HTML sanitization, and `readOnly` mode.
- **Add:** `__tests__/CmsCaseStepEditorScreen.test.tsx` — route guard, all 7 step editors, `Vraag` image toggle + upload validation/error, `Beslismoment` 4 ratings + master-detail + linked delete dialog, `Meerkeuzevraag` multi-select + feedback mirroring, non-blocking draft save, `Gepubliceerd` read-only + clone remap, `Gearchiveerd`/RBAC read-only, unsaved-changes guard, `sessionStorage` recovery, and mobile rendering.
- **Change:** `__tests__/CmsCaseEditorScreen.test.tsx` — update view-mode card-click test to assert navigation to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.

## Implementation details

### 1. Core types & pure utilities (`src/utils/caseGraph.ts`, `src/utils/richText.ts`, `src/utils/stepEditorState.ts`, `src/utils/stepEditorDraftStorage.ts`)

```ts
export type ClinicalRating = 'OPTIMAL' | 'APPROPRIATE' | 'AWKWARD' | 'UNSAFE';

export const CLINICAL_RATING_META: Record<
  ClinicalRating,
  { label: string; icon: string; isCorrect: boolean; className: string }
> = {
  OPTIMAL: { label: 'Optimale handeling', icon: '✓', isCorrect: true, className: 'cms-step-rating--optimal' },
  APPROPRIATE: { label: 'Passende handeling', icon: '✓', isCorrect: true, className: 'cms-step-rating--appropriate' },
  AWKWARD: { label: 'Onhandige handeling', icon: '!', isCorrect: false, className: 'cms-step-rating--awkward' },
  UNSAFE: { label: 'Onveilige handeling', icon: '⚠', isCorrect: false, className: 'cms-step-rating--unsafe' },
};

export type EditableOptionDraft = {
  id: string;
  text: string;
  isCorrect: boolean;
  rating: ClinicalRating;
  explanationHtml: string;
  imageUuid: string | null;
  imageUrl: string | null;
  imageFilename: string | null;
  endsCase: boolean;
  nextNodeId: string | null;
  linkedTargetTitle: string | null;
};

export type StepEditorDraft =
  | { kind: 'INTRO'; stepId: 'introductie'; subtitle: string; bodyHtml: string }
  | {
      kind: 'SITUATION';
      stepId: 'situation-start';
      heading: string;
      bodyHtml: string;
      imageUuid: string | null;
      imageUrl: string | null;
      imageFilename: string | null;
    }
  | {
      kind: 'QUESTION';
      stepId: string;
      defaultTitle: string;
      stepTitle: string;
      questionText: string;
      instruction: string;
      useImages: boolean;
      optionSortType: ApiOptionSortType;
      options: EditableOptionDraft[];
      feedbackCorrectHtml: string;
      feedbackIncorrectHtml: string;
    }
  | {
      kind: 'DECISION';
      stepId: string;
      defaultTitle: string;
      stepTitle: string;
      questionText: string;
      instruction: string;
      optionSortType: ApiOptionSortType;
      options: EditableOptionDraft[];
    }
  | {
      kind: 'MULTIPLE_CHOICE';
      stepId: string;
      defaultTitle: string;
      stepTitle: string;
      questionText: string;
      instruction: string;
      optionSortType: ApiOptionSortType;
      options: EditableOptionDraft[];
      feedbackCorrectHtml: string;
      feedbackIncorrectHtml: string;
    }
  | { kind: 'FINISH' | 'RETRY'; stepId: string; heading: string; subtitle: string; bodyHtml: string };
```

- **`caseGraph.ts`:**
  - Export `INTRO_STEP_ID = 'introductie'`.
  - Add optional `assessment?: ClinicalRating | null` to `SourceOptionRecord` and `EditorOption` (defaulting from `is_correct` when absent: `'OPTIMAL'` when `is_correct === true`, `'AWKWARD'` when `false`).
  - Export `buildOrderedStepSequence(graph)`: returns `[{ stepId: INTRO_STEP_ID, kind: 'INTRO', title: 'Introductie' }, ...orderedGraphNodes]` using `computeDagreLayout(graph).orderedIds` so bottom `Vorige stap` / `Volgende stap` and `Stap X van Y` are deterministic.
- **`richText.ts`:**
  - `sanitizeRichTextHtml(html)`: parses via `DOMParser`, strips disallowed tags/attributes (keeping only `p`, `br`, `strong`, `b`, `em`, `i`, `h2`, `h3`, `ul`, `ol`, `li`, and `a` with validated `http:`/`https:` `href`, `target="_blank"`, `rel="noopener noreferrer"`).
  - `normalizeInitialHtml(value)`: returns `''` for empty strings, preserves sanitized HTML when tags exist, and wraps legacy plain text lines into `<p>` elements.
  - `isRichTextEmpty(html)`: strips tags/whitespace/`&nbsp;` and checks length `=== 0` (drives `ingevuld`/`leeg` tab indicators and `✓ Feedback`/`Geen feedback` choice badges).
- **`stepEditorState.ts`:**
  - `buildStepEditorDraft(editorData, stepId, stepMeta)`: maps `caseData`, `graph`, `originalQuestions`, `originalOptions`, and metadata overlay into a `StepEditorDraft` (returns `null` when `stepId` is unknown → `404` state).
  - For `Vraag` / `Meerkeuzevraag`: reads `feedbackCorrectHtml` from `question.feedback_correct` or first `is_correct: true` option's `explanation`, and `feedbackIncorrectHtml` from `question.feedback_incorrect` or first `is_correct: false` option's `explanation`. Ensures at least 2 options in the editor UI when a newly created step starts with 0–1 options (preserving existing outgoing `nextNodeId` / `endsCase`).
  - For `Beslismoment`: assigns smart defaults when adding choices (`options.length === 0 ? 'OPTIMAL' : 'AWKWARD'`) and computes `linkedTargetTitle` from `graph.nodes`.
  - `areStepDraftsEqual(left, right)`: stable JSON comparison driving `Opslaan` disabled state and unsaved-changes guard.
- **`stepEditorDraftStorage.ts`:**
  - Unsaved draft keys: `umcg_cms_step_editor_draft_${caseId}_${stepId}` (`saveStepDraft`, `loadStepDraft`, `clearStepDraft`).
  - Pending-backend metadata overlay key: `umcg_cms_step_meta_${caseId}` (`loadCaseStepMetadata`, `saveCaseStepMetadata`) storing optional client-persisted `questionTitles`, `questionInstructions`, `optionAssessments`, `optionImages`, `introSubtitle`, `situationTitle`, `situationImage`, and `terminalScreens[stepId]` (all safely wrapped in `try/catch`).

### 2. Asset uploads & CMS step persistence (`src/services/apiClient.ts`, `src/services/cmsAssetService.ts`, `src/services/cmsCaseEditorService.ts`)

- **`apiClient.ts`:** detect `const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;`. Only set `Content-Type: application/json` and `JSON.stringify(body)` when `body !== undefined && !isFormData`.
- **`cmsAssetService.ts`:**
  - Constants: `ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']`, `MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024`.
  - `validateImageFile(file)`: returns `null` when valid, or literal Dutch error (`"Kies een PNG-, JPG- of WebP-afbeelding."` / `"De afbeelding mag maximaal 5 MB groot zijn."`).
  - `uploadCmsAsset(token, file)`: validates client-side, posts `FormData` (`formData.append('file', file)`) to `POST /api/cms/assets` via `apiRequest<CmsAssetDto>`, and maps failures into calm Dutch copy.
- **`cmsCaseEditorService.ts`:**
  - Extend `ClonePublishedCaseResult` with `questionIdMap: Record<string, string>`.
  - Export `remapStepIdAfterClone(stepId, questionIdMap)`: preserves `'introductie'` and `'situation-start'`, remaps `end-finish-<oldId>` / `end-retry-<oldId>`, and remaps `<oldId>` → `questionIdMap[oldId] ?? 'situation-start'`.
  - Hydrate `loadCmsCaseEditorData` with `loadCaseStepMetadata(caseId)` only as a fallback when backend DTOs omit optional `title` / `assessment` fields.
  - Export `saveCmsStepContent(token, params)`:
    - Refuses client-side when `caseStatus !== 'draft'`.
    - `INTRO`: sanitizes `bodyHtml`, calls `updateCmsCase` updating `description` (preserving all other `CaseInput` fields), saves `introSubtitle` in metadata overlay.
    - `SITUATION`: sanitizes `bodyHtml`, calls `updateCmsCase` updating `background_text`, saves `situationTitle` / `situationImage` in metadata overlay.
    - `QUESTION` / `DECISION` / `MULTIPLE_CHOICE`:
      - Updates `PUT /api/cms/questions/{id}` with `QuestionInput` (`case_uuid`, `description: draft.questionText`, `type: draft.kind === 'QUESTION' ? (draft.useImages ? 'IMAGE' : 'TRUE_FALSE') : 'MULTIPLE_CHOICE'`, `option_sort_type`).
      - Diffs `draft.options` against existing `originalOptions` for that question:
        - Preserves `next_question_uuid` and `ends_case` (for linear `QUESTION`/`MULTIPLE_CHOICE`, ensures the question's single outgoing link stays attached to the first `isCorrect` option or option 0 if none is marked `Juist`).
        - For `QUESTION`/`MULTIPLE_CHOICE`, sets `explanation` to sanitized `feedbackCorrectHtml` on `isCorrect: true` options and sanitized `feedbackIncorrectHtml` on `isCorrect: false` options.
        - For `DECISION`, sets `is_correct: CLINICAL_RATING_META[opt.rating].isCorrect` and `explanation: sanitizeRichTextHtml(opt.explanationHtml)`.
        - Sends `image_uuid: draft.kind === 'QUESTION' && draft.useImages ? opt.imageUuid : null` (so toggling images off keeps `imageUuid` in memory until `Opslaan`, and clears cleanly only when saved).
        - Creates new options (`POST`), updates existing options (`PUT`), deletes removed options (`DELETE`).
      - Updates `CaseStepMetadata` overlay for `Staptitel`, `Toelichting`, `optionAssessments`, and `optionImages`.
    - `FINISH` / `RETRY`: persists heading/subtitle/sanitized `bodyHtml` to `CaseStepMetadata.terminalScreens[stepId]` without touching any incoming `Beslismoment` option's `explanation`.
    - Returns refreshed `CmsCaseEditorData` so the screen updates its saved snapshot cleanly.

### 3. Shared editor UI components (`RichTextEditor`, `StepImageUploadField`, `StepFeedbackTabs`)

- **`RichTextEditor.tsx`:**
  - Configures TipTap `useEditor` with `StarterKit.configure({ heading: { levels: [2, 3] }, code: false, codeBlock: false, blockquote: false, horizontalRule: false })` and `Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } })`.
  - Renders accessible `role="toolbar"` with `>= 40px × 40px` buttons: `Vet`, `Cursief`, `Kop 2`, `Kop 3`, `Opsomming`, `Genummerde lijst`, `Link`, `Ongedaan maken`, `Opnieuw` (each with `aria-label` and `aria-pressed` where applicable).
  - Clicking `Link` opens a calm inline link bar right under the toolbar (URL input `>= 44px`, `Toepassen`, `Link verwijderen`, `Annuleren`; `Escape` closes and returns focus to the `Link` button).
  - Syncs `editable: !readOnly` cleanly without recreating the editor instance on every keystroke.
- **`StepImageUploadField.tsx`:**
  - Hidden `<input type="file" accept="image/png,image/jpeg,image/webp" />` triggered by a `>= 44px` `Afbeelding uploaden` / `Afbeelding wijzigen` button, plus `Afbeelding verwijderen` when an image exists.
  - Validates via `validateImageFile`, uploads via `uploadCmsAsset`, shows inline `role="status"` (`"Uploaden..."`) during upload and `role="alert"` on error without clearing surrounding inputs.
- **`StepFeedbackTabs.tsx`:**
  - Renders two `>= 44px` `role="tab"` buttons (`aria-selected`, `aria-controls`) in a `role="tablist"`: correct tab (`✓ Bij juist antwoord` / `✓ Bij juiste selectie`) and incorrect tab (`Bij onjuist antwoord` / `Bij onvolledige of onjuiste selectie`), each showing `ingevuld` / `leeg` via `isRichTextEmpty`.
  - Renders one `RichTextEditor` panel (`role="tabpanel"`) whose `key` swaps cleanly between tabs so the box height stays completely still.

### 4. Tailored step editor components (`src/components/stepEditors/`)

- **`NarrativeStepEditor.tsx`:** handles `INTRO`, `SITUATION`, `FINISH`, and `RETRY` in a calm centered single column (`max-width: 820px`):
  - `INTRO`: read-only case title pointing to `Gegevens bewerken`, optional `Korte subtitel`, `Introductietekst` (`RichTextEditor`).
  - `SITUATION`: optional `Kop boven de situatie`, `Achtergrond & actuele situatie` (`RichTextEditor`), optional `StepImageUploadField`.
  - `FINISH` / `RETRY`: calm green (`FINISH`) or soft-red (`RETRY`) header card with `Koptekst`, `Korte subtitel`, and `RichTextEditor` (`Afrondingstekst & reflectievragen` / `Toelichting waarom deze route stopt`).
- **`QuestionStepEditor.tsx`:** unified `Vraag` editor:
  - Compact top card: editable `Staptitel`, `Vraagtekst`, `Toelichting / instructie`, `Volgorde van antwoorden` (`INDEX`/`RANDOM`), and `Afbeeldingen bij antwoorden tonen` checkbox (`>= 44px` hit row).
  - Options: horizontal rows when `!useImages`, responsive 3-column desktop (`1fr` mobile) cards with `StepImageUploadField` when `useImages`. Single-select `Juist` radio (`>= 44px`), `+ Optie toevoegen`, remove button (`> 2` options). Zero missing-image warnings.
  - Bottom: `StepFeedbackTabs`.
- **`DecisionStepEditor.tsx`:** `Beslismoment` editor:
  - Compact top card: editable `Staptitel`, `Vraagtekst`, `Toelichting / instructie`, `Volgorde van antwoorden`.
  - Calm neutral banner (`role="status"`) when `0` choices are marked `OPTIMAL` (`"Let op voor publicatie: er is nog geen keuze gemarkeerd als Optimale handeling. Je kunt dit concept wel al opslaan."`).
  - Desktop (`useIsDesktop() === true`): 2-column master-detail (`42%` left choice list + `+ Keuze toevoegen`; `58%` right single selected choice editor with choice text, 4-level `Beoordeling` select, read-only `Vervolgstap` chip, `RichTextEditor` feedback, and `Verwijder keuze`).
  - Mobile (`useIsDesktop() === false`): single vertical list where tapping a choice expands its editor in place (1 expanded at a time).
  - Deleting a choice where `linkedTargetTitle !== null` opens an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`, default focus on `Annuleren`) naming the linked step and explaining that it becomes `Losgekoppeld`.
- **`MultipleChoiceStepEditor.tsx`:** `Meerkeuzevraag` editor:
  - Compact top card: editable `Staptitel`, `Vraagtekst`, `Toelichting / instructie`, `Volgorde van antwoorden`.
  - Options list with multi-select `Juist` checkboxes (`>= 44px`), live `"X gemarkeerd als juist"` count, calm neutral note when `0` marked, `+ Optie toevoegen`, remove button (`> 2` options).
  - Bottom: `StepFeedbackTabs`.

### 5. Screen orchestration, flowchart wiring, routing & styling (`CmsCaseStepEditorScreen.tsx`, `CmsCaseEditorScreen.tsx`, `App.tsx`, `global.css`)

- **`CmsCaseStepEditorScreen.tsx`:**
  - Uses `useParams<{ id: string; caseId: string; stepId: string }>()`, `useAuth()`, `useNavigate()`, `useLocation()`.
  - Renders `AppHeader` (`variant="cms"`, `title={moduleTitle ? \`Module - \${moduleTitle}\` : 'Module'}`, `activeSection="module"`) identically across `loading`, `not_found`, `error`, and `ready`.
  - Sticky compact action bar (`.cms-step-sticky-bar`, `position: sticky; top: 0; z-index: 20`): `CaseStepIcon`, step kind eyebrow, step heading, status badge, optional `v<N>` badge, `Ga terug`, and `Opslaan` (shown only when `canWriteCases && caseStatus === 'draft'`, disabled when `!isDirty || isSaving`).
  - Read-only / clone banners:
    - `Gepubliceerd` + `canWriteCases`: calm banner with `Nieuwe conceptversie (v<N>) aanmaken` → `ClonePublishedCaseDialog` → `clonePublishedCaseToDraft` → `remapStepIdAfterClone` → navigate to `/cms/modules/:id/cases/:newCaseId/edit/steps/:mappedStepId`.
    - `Gearchiveerd`: `"Deze casus is gearchiveerd en kan alleen worden bekeken."`.
  - `sessionStorage` draft recovery banner (`Herstellen` / `Verwerpen`) on `Concept` steps when a stored draft differs from the loaded step.
  - Bottom step navigation bar: `Vorige stap`, `Stap X van Y`, `Volgende stap` using `buildOrderedStepSequence(graph)`.
  - Pending navigation guard: `Ga terug`, `Vorige stap`, or `Volgende stap` when `isDirty` opens `UnsavedGraphDialog` (`Blijf bewerken` / `Verwerpen` / `Opslaan`).
- **`CmsCaseEditorScreen.tsx`:**
  - In view mode (`!isEditMode`), clicking `Introductie` navigates to `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${INTRO_STEP_ID}` and `onViewNodeClick={(node) => ...}` navigates to `/cms/modules/${moduleId}/cases/${caseId}/edit/steps/${encodeURIComponent(node.id)}`.
- **`App.tsx`:**
  - Add `<Route path="/cms/modules/:id/cases/:caseId/edit/steps/:stepId" ... />` rendering `<CmsCaseStepEditorScreen />` for authenticated CMS users (`canAccessCms`), redirecting nurses to `/menu` and unauthenticated users to `/login`.
- **`global.css`:**
  - Add `.cms-step-*` and `.cms-richtext-*` classes aligned to UMCG CSS variables, including calm color pairs for the 4 clinical ratings (`.cms-step-rating--optimal`, `--appropriate`, `--awkward`, `--unsafe`), `.cms-step-sticky-bar`, `.cms-step-beslis-grid`, `.cms-step-image-grid`, and `< 900px` mobile rules with zero horizontal overflow.

## Implementation order

1. Install `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, and `@tiptap/extension-link` via `pnpm add` (outside sandbox on Windows per `AGENTS.md`).
2. Update `src/services/apiClient.ts` for `FormData` uploads and create `src/services/cmsAssetService.ts`.
3. Create `src/utils/richText.ts`, update `src/utils/caseGraph.ts` (`INTRO_STEP_ID`, `assessment`, `buildOrderedStepSequence`), and create `src/utils/stepEditorState.ts` and `src/utils/stepEditorDraftStorage.ts`.
4. Update `src/services/cmsCaseEditorService.ts` (`questionIdMap` on clone, `remapStepIdAfterClone`, metadata overlay hydration, and `saveCmsStepContent`).
5. Add `.cms-step-*` and `.cms-richtext-*` styles in `src/styles/global.css`.
6. Create shared editor components: `RichTextEditor.tsx`, `StepImageUploadField.tsx`, and `StepFeedbackTabs.tsx`.
7. Create the 4 step-editor components in `src/components/stepEditors/`: `NarrativeStepEditor.tsx`, `QuestionStepEditor.tsx`, `DecisionStepEditor.tsx`, and `MultipleChoiceStepEditor.tsx`.
8. Create `src/screens/CmsCaseStepEditorScreen.tsx`, wire view-mode navigation in `src/screens/CmsCaseEditorScreen.tsx`, and register the route in `src/App.tsx`.
9. Add `__tests__/richText.test.ts`, `__tests__/RichTextEditor.test.tsx`, `__tests__/CmsCaseStepEditorScreen.test.tsx`, and update `__tests__/CmsCaseEditorScreen.test.tsx`.
10. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build`.

## Out of scope

- Changing graph connections, inserting/deleting steps, or rewiring `Beslismoment` branch targets inside the step content editor (handled in `Structuur bewerken`).
- Enforcing content-completeness or missing-image review checks inside the step editor.
- Editing `Begrippenlijst` (glossary terms).
- Changes to nurse-facing screens (`CasePracticeScreen.tsx`) or backend API code.
- Tables and inline images inside the TipTap toolbar.
