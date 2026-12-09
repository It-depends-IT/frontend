# CMS case step WYSIWYG editors — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Only add `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, and `@tiptap/extension-link` as new npm dependencies (install with `pnpm add` outside sandbox on Windows).
- Keep `Vraag` with images and `Vraag` without images as one unified node (`TRUE_FALSE` ↔ `IMAGE` toggle inside `QuestionStepEditor`); never add a separate image-question node type.
- Only include the Standard TipTap toolbar (`Vet`, `Cursief`, `Kop 2`, `Kop 3`, `Opsomming`, `Genummerde lijst`, inline `Link`, `Ongedaan maken`, `Opnieuw`); do not add tables, inline images, or `window.prompt`.
- Never block `Opslaan` on `Concept` drafts for incomplete text, feedback, images, or `Juist` / `Optimale handeling` selections; never show missing-image warnings on `Vraag`.
- Keep `Casus Afgerond` and `Casus Beëindigd` content strictly separate from any incoming `Beslismoment` choice's `option.explanation`.
- Do not send unsupported extra fields on live `*Input` payloads (`additionalProperties: false` in `/api/docs/CMS/openapi.json`).
- Do not modify `CasePracticeScreen.tsx`, `CmsCaseFormScreen.tsx`, `CmsCaseForm.tsx`, `CmsModuleFormScreen.tsx`, `CmsModulesScreen.tsx`, `CmsModuleCasesScreen.tsx`, or existing `data-testid` attributes.
- Do not add animations, sounds, or automatic navigation.

## Dependencies and upload support

- [x] Install `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, and `@tiptap/extension-link` in `package.json`.
- [x] Update `src/services/apiClient.ts` so `apiRequest` handles `FormData` bodies without forcing `Content-Type: application/json` or `JSON.stringify`.
- [x] Create `src/services/cmsAssetService.ts` with client-side image validation (`image/png`, `image/jpeg`, `image/webp`, max `5 MB`) and `uploadCmsAsset(token, file)` posting `FormData` to `POST /api/cms/assets`.

## Pure rich-text, step-state, and draft utilities

- [x] Create `src/utils/richText.ts` implementing `sanitizeRichTextHtml`, `normalizeInitialHtml`, and `isRichTextEmpty` with a strict tag/attribute allowlist and `http:`/`https:` link validation.
- [x] Update `src/utils/caseGraph.ts` to export `INTRO_STEP_ID`, add optional `assessment` on `SourceOptionRecord` and `EditorOption`, and add `buildOrderedStepSequence(graph)` using `computeDagreLayout`.
- [x] Create `src/utils/stepEditorState.ts` defining `ClinicalRating`, `CLINICAL_RATING_META` (4 action-focused Dutch labels, icons, colors, and `isCorrect` mapping), `StepEditorDraft`, DTO-to-draft mappers for all 7 step kinds (including `Option.explanation` feedback extraction and `Beslismoment` smart defaults), and `areStepDraftsEqual`.
- [x] Create `src/utils/stepEditorDraftStorage.ts` implementing `sessionStorage` draft backup (`saveStepDraft`, `loadStepDraft`, `clearStepDraft` keyed by `caseId` + `stepId`) and the pending-backend step metadata overlay (`loadCaseStepMetadata`, `saveCaseStepMetadata`).

## CMS step persistence service

- [x] Update `src/services/cmsCaseEditorService.ts` so `clonePublishedCaseToDraft` returns `questionIdMap` and export `remapStepIdAfterClone`.
- [x] Hydrate `loadCmsCaseEditorData` with `loadCaseStepMetadata` fallback (always yielding to server fields when returned).
- [x] Implement `saveCmsStepContent` in `src/services/cmsCaseEditorService.ts` saving `Introductie` (`Case.description`), `Situatie` (`Case.background_text`), `Vraag`/`Meerkeuzevraag` (updating question type/sort/description, diffing options, preserving linear outgoing edges, and mirroring `Bij juist antwoord` / `Bij onjuist antwoord` onto matching `Option.explanation`), `Beslismoment` (mapping 4 ratings to `is_correct`, saving per-choice `explanation`, preserving `next_question_uuid`/`ends_case`), and separate `Casus Afgerond`/`Casus Beëindigd` content without touching incoming choice explanations.

## Styles (`src/styles/global.css`)

- [x] Add `.cms-richtext-*` styles for the TipTap Standard toolbar (`>= 40px` buttons, active/focus/disabled states, inline link bar) and editable/read-only document surface.
- [x] Add `.cms-step-*` styles for the sticky top action bar, calm single-column layout, 3-column `Vraag` image card grid, `Beslismoment` desktop master-detail split (`42%`/`58%`) and mobile single-expanded card, tabbed `Juist`/`Onjuist` feedback panel, the 4 clinical rating color/icon badges, bottom step navigation bar, and `< 900px` mobile rules with zero horizontal overflow.

## Shared editor components

- [x] Create `src/components/RichTextEditor.tsx` backed by TipTap (`StarterKit` + `Link`) with accessible Dutch Standard toolbar (`Vet`, `Cursief`, `Kop 2`, `Kop 3`, `Opsomming`, `Genummerde lijst`, inline `Link` bar, `Ongedaan maken`, `Opnieuw`), sanitized HTML output, and `readOnly` support.
- [x] Create `src/components/StepImageUploadField.tsx` supporting image preview, `PNG`/`JPEG`/`WebP` (`<= 5 MB`) validation, `/api/cms/assets` upload progress/error handling, replace, remove, and `readOnly` mode.
- [x] Create `src/components/StepFeedbackTabs.tsx` rendering `>= 44px` `Juist`/`Onjuist` tabs (`ingevuld`/`leeg` indicator) and a single still-height `RichTextEditor` panel.

## Tailored step editors (`src/components/stepEditors/`)

- [x] Create `src/components/stepEditors/NarrativeStepEditor.tsx` supporting `Introductie` (read-only case title, optional subtitle, WYSIWYG body), `Situatie` (optional heading, WYSIWYG body, optional `StepImageUploadField`), `Casus Afgerond`, and `Casus Beëindigd`.
- [x] Create `src/components/stepEditors/QuestionStepEditor.tsx` for `Vraag` (editable `Staptitel`, `Vraagtekst`, `Toelichting`, sort order, `Afbeeldingen bij antwoorden tonen` toggle switching text rows ↔ 3-column image cards while preserving `imageUuid` until saved, single-select `Juist` radio, `+ Optie toevoegen`, and `StepFeedbackTabs`).
- [x] Create `src/components/stepEditors/DecisionStepEditor.tsx` for `Beslismoment` (editable `Staptitel`, `Vraagtekst`, `Toelichting`, sort order, calm neutral reminder when 0 choices are `Optimale handeling`, desktop master-detail split / mobile single-expanded list, 4 clinical ratings with smart defaults, read-only linked target chips, per-choice `RichTextEditor`, and accessible confirmation dialog when deleting a linked choice).
- [x] Create `src/components/stepEditors/MultipleChoiceStepEditor.tsx` for `Meerkeuzevraag` (editable `Staptitel`, `Vraagtekst`, `Toelichting`, sort order, multi-select `Juist` checkboxes with live count and calm 0-selected reminder, `+ Optie toevoegen`, and `StepFeedbackTabs`).

## Screen, flowchart navigation, and routing

- [x] Create `src/screens/CmsCaseStepEditorScreen.tsx` rendering `AppHeader`, loading/`404`/error retry states, sticky top action bar (`Ga terug`, `Opslaan`, status/version badges), `Gepubliceerd` read-only banner + `ClonePublishedCaseDialog` step-ID remap flow, `Gearchiveerd`/RBAC read-only gating, `sessionStorage` draft recovery banner, active step editor, unsaved-changes guard (`UnsavedGraphDialog`), and bottom `Vorige stap` / `Stap X van Y` / `Volgende stap` bar.
- [x] Update `src/screens/CmsCaseEditorScreen.tsx` so clicking `Introductie` or any node in view mode (desktop and mobile) navigates to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.
- [x] Register `/cms/modules/:id/cases/:caseId/edit/steps/:stepId` in `src/App.tsx` guarded by `hasCmsAccess(user)`.

## Tests

- [x] Create `__tests__/richText.test.ts` testing `sanitizeRichTextHtml`, `normalizeInitialHtml`, `isRichTextEmpty`, `buildStepEditorDraft`, `Beslismoment` 4-rating mapping & defaults, `stepEditorDraftStorage`, and `cmsAssetService` validation/upload.
- [x] Create `__tests__/RichTextEditor.test.tsx` testing Standard toolbar actions, `aria-pressed` states, inline `Link` dialog (apply/remove/cancel/invalid URL), and `readOnly` mode.
- [x] Create `__tests__/CmsCaseStepEditorScreen.test.tsx` testing RBAC route guards, all 7 step editors, `Vraag` image toggle + upload validation/error + optional images, `Beslismoment` 4 ratings + master-detail + linked-choice delete confirmation, `Meerkeuzevraag` multi-select + feedback mirroring, non-blocking `Concept` draft saves, `Gepubliceerd` read-only + clone remap, `Gearchiveerd`/RBAC read-only, unsaved-changes guard, `sessionStorage` recovery, `404`/error states, and mobile layout.
- [x] Update `__tests__/CmsCaseEditorScreen.test.tsx` to verify view-mode clicks on `Introductie` and flowchart nodes navigate to `/cms/modules/:id/cases/:caseId/edit/steps/:stepId`.

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all interactive targets (TipTap toolbar buttons, feedback tabs, `Beslismoment` choice rows, radios, checkboxes, upload buttons, sticky top bar, and bottom navigation buttons) are at least 40px.
- [ ] Verify switching `Juist`/`Onjuist` feedback tabs and switching `Beslismoment` choices do not jump or reflow the page layout, sticky top bar stays still while scrolling, and `< 900px` mobile view has zero horizontal overflow.
- [x] Verify no new animations, sounds, or automatic navigation were added.
- [x] Verify all new labels, tooltips, ARIA labels, banners, and dialogs are short, literal, calm, guilt-free, and in Dutch (using the 4 action-focused labels on `Beslismoment`, with no missing-image nagging on `Vraag`).
- [x] Verify `Concept` drafts always save freely even when incomplete, `sessionStorage` draft recovery restores unsaved work, `Ga terug`/`Vorige stap`/`Volgende stap` confirm before discarding edits, deleting a linked `Beslismoment` choice requires confirmation, and `Gepubliceerd` cases never mutate in place.
