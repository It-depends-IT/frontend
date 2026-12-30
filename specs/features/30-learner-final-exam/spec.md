# Eindtoets (verpleegkundige)

## Goal

Let a logged-in nurse click "Eindtoets" on `/menu`, pick a module for their department, see the published final exams (`type === 'TEST'`) and their status for that module, complete an exam step by step (including `MULTIPLE_ANSWER` questions and question images from the live API), and view a clear completion or retry state that matches the UMCG design.

## Context

- In `src/screens/HomeScreen.tsx`, `data-testid="menu-exam-button"` currently shows a placeholder message instead of navigating.
- All learner routes require a logged-in user (`user !== null`). Unauthenticated users go to `/login`, and users with a pending 2FA challenge go to `/login/2fa`, matching `/modules` in `src/App.tsx`.
- Auth uses the `__Host-session` HttpOnly cookie sent by `apiRequest` (`credentials: 'include'`) in `src/services/apiClient.ts`. Do not pass a Bearer token or read tokens from browser storage.
- Live endpoints verified against `/api/courses/openapi.json`:
  - `GET /api/courses/modules` returns published `CourseModule[]` for the user's department.
  - `GET /api/courses/modules/{moduleId}` returns one `CourseModule`.
  - `GET /api/courses/modules/{moduleId}/cases` returns all published `CaseResponse[]` (`type: 'CASE' | 'TEST'`) ordered by `sort_index`, each with `progress: UserCaseProgress` (`status: 'NOT_STARTED' | 'DOING' | 'COMPLETED' | 'EXTENDED' | 'FAILED'`). `ModuleOverviewScreen` filters to `CASE`; final exams are `type === 'TEST'`.
  - `GET /api/courses/modules/{moduleId}/cases/{caseId}` returns one `CaseResponse`.
  - `GET /api/courses/modules/{moduleId}/cases/{caseId}/terms` returns optional `Term[]`.
  - `POST /api/courses/modules/{moduleId}/cases/{caseId}/start` starts a `NOT_STARTED` exam, resumes `DOING`/`EXTENDED`, or retries a `FAILED` exam from the start question.
  - `POST /api/courses/modules/{moduleId}/cases/{caseId}/reset` resets a `COMPLETED`, `FAILED`, or in-progress exam back to the start question (keeping any existing valid certificate intact).
  - `GET /api/courses/modules/{moduleId}/cases/{caseId}/questions/current` returns `QuestionResponse` (`uuid`, `case_uuid`, `description`, `type: 'MULTIPLE_CHOICE' | 'IMAGE' | 'TRUE_FALSE' | 'MULTIPLE_ANSWER'`, optional `image`, `options`). Note that live `Asset` objects expose `url` rather than `path`.
  - `POST /api/courses/modules/{moduleId}/cases/{caseId}/questions/{questionId}/submit` takes `{ option_uuid }` for single-choice questions or `{ option_uuids: string[] }` for `MULTIPLE_ANSWER`. A wrong answer sets `progress.status` to `FAILED`; a correct answer returns `next_question` or sets `progress.status` to `COMPLETED`. Optional `explanation` holds feedback.
- The existing CMS "Bekijk Inhoud" link in `src/components/CmsModuleItemRow.tsx` links `TEST` rows to `/modules/:moduleId/cases/:caseId`. Sharing runner logic between `/modules/:moduleId/eindtoets/:caseId` and `/modules/:moduleId/cases/:caseId` (adapting copy when `caseData.type === 'TEST'`) avoids duplicating `CasePracticeScreen` and keeps CMS previews accurate.
- Reuse the card-grid `LearnerModulePicker` component from Spec 25 (`25-learner-module-cards`) plus existing shared components (`AppHeader`, `RichTextContent`, `useFocusTrap`, `sanitizeAssetUrl`) and CSS tokens in `src/styles/global.css` and `src/theme/tokens.ts`.

## Constraints

- Routes:
  - `/eindtoets` for module selection
  - `/modules/:moduleId/eindtoets` for the module final exam overview
  - `/modules/:moduleId/eindtoets/:caseId` for taking a final exam (sharing runner logic with `CasePracticeScreen`)
- Never add static or dummy fallback data. Always rely on live `/api/courses` responses and show honest empty or error states.
- Never use guilt or harsh wording (no "gezakt", "gefaald", "te laat", or "vergeten"). Use calm Dutch text like `Nog niet behaald` and `Opnieuw proberen`.
- All user-facing text must be in Dutch, short, concrete, and literal.
- Layouts must work on desktop (>= 900px), mobile (< 900px), and up to 200% (640px) and 400% (320px) zoom with no horizontal overflow.
- All clickable targets must be at least 40px tall.
- No new packages.
- Keep existing `CASE` behavior and `data-testid` attributes in `ModuleOverviewScreen` and `CasePracticeScreen` intact.

## Requirements

### Main menu (`/menu`)

- Clicking `data-testid="menu-exam-button"` in `src/screens/HomeScreen.tsx` navigates to `/eindtoets`.

### Module picker (`/eindtoets`)

- Reuse the shared card-grid `LearnerModulePicker` from Spec 25 with `headerTitle="Eindtoets"`, `heading="Kies een module voor een eindtoets"`, `subtitle="Kies een module om de eindtoets te bekijken en te maken."`, `actionLabel="Bekijk eindtoets"`, and module clicks navigating to `/modules/:moduleId/eindtoets`.
- Load live modules from `GET /api/courses/modules` with no dummy modules.

### Final exam overview (`/modules/:moduleId/eindtoets`)

- Show `AppHeader` (`variant="nurse"`, `title={moduleTitle || 'Eindtoets'}`) and `← Terug naar modules` pointing to `/eindtoets`.
- Show `<h1>` `Eindtoets` and subtitle `Toets je kennis voor deze module. Je kunt een eindtoets altijd opnieuw maken.`
- Load `getModule(moduleId)` and `listModuleCases(moduleId)` in parallel, filtering to `item.type === 'TEST'` while keeping `sort_index` order.
- Show one loading state (`role="status"`) while fetching, and an error alert (`role="alert"`) with `Opnieuw proberen` and `Terug naar modules` on failure.
- If a final exam is in progress (`DOING` or `EXTENDED`), show the shortcut banner (`Verder met: <title>` + `Hervatten`).
- Provide progress filter buttons (`Alle`, `Nog niet gestart`, `Gestart`, `Behaald`) with live counts, an item count (`X van Y eindtoetsen` or `1 van 1 eindtoets`), and a search input (`type="search"`, placeholder `Zoek op eindtoets…`) filtering by title and plain-text description.
- Render cards in `overview-grid` (6 per page, paginated when > 6). Each card shows badge `Eindtoets`, status (`Nog niet gestart`, `Gestart`, `Behaald`, or `Opnieuw proberen`), title (fallback `Naamloze eindtoets`), optional `Geschatte tijd: <N> min`, and action button pointing to `/modules/:moduleId/eindtoets/:caseId`: `Start eindtoets`, `Hervatten`, `Opnieuw maken` (`FAILED`), or `Bekijk resultaat` (`COMPLETED`).
- Empty states:
  - No published final exams: `Er is nog geen eindtoets beschikbaar voor deze module.`
  - No matches for filter/search: `Geen eindtoetsen gevonden voor deze filter of zoekopdracht.` with `Filters wissen`.

### Final exam runner (`/modules/:moduleId/eindtoets/:caseId` and shared `TEST` mode)

- Share runner logic cleanly with `CasePracticeScreen` so `type === 'TEST'` shows final exam copy on both `/modules/:moduleId/eindtoets/:caseId` and `/modules/:moduleId/cases/:caseId`. Return `Naar overzicht` to `/modules/:moduleId/eindtoets` when `type === 'TEST'` or when opened via the exam route.
- Intro step: eyebrow `EINDTOETS`, short step overview, estimated time, privacy note, and `Start eindtoets` / `Volgende`. Skip the background step if `background_text` is empty/null; if `background_text` is present, show it (with optional `Begrippenlijst`) and enable `Achtergrond teruglezen` during questions.
- Question step:
  - Single-choice (`MULTIPLE_CHOICE`, `TRUE_FALSE`, `IMAGE`) uses radio selection and sends `{ option_uuid }`.
  - Multi-select (`MULTIPLE_ANSWER`) uses checkbox selection (`role="group"`, `aria-checked`, instruction `Kies alle juiste antwoorden`) and sends `{ option_uuids }`.
  - Render optional `currentQuestion.image` and `option.image` using `sanitizeAssetUrl(image?.url ?? image?.path)` so live `Asset.url` values work.
  - Show backend `explanation` feedback after clicking `Controleer antwoord`.
  - When `progress.status === 'FAILED'`, show a calm notice (`Nog niet behaald` + explanation if present) with `Naar overzicht` and `Opnieuw proberen` (`POST .../start`).
  - Keep the `Onderbreken` confirmation dialog so progress stays saved if the nurse pauses.
- Completion step (`progress.status === 'COMPLETED'`):
  - Show `Eindtoets behaald`, a short confirmation message, optional `Achtergrond teruglezen` (only if background text or terms exist), `Opnieuw maken` (calling `POST .../reset` via `resetCase`), and `Naar overzicht`.

### ADHD/autism check

- Linear flow with one clear action per step: pick module, pick exam, intro, one question at a time.
- No countdown timer, auto-submit, auto-navigation, new animations, or sounds.
- Selecting options, toggling checkboxes, filtering, and showing feedback do not shift the header or jump surrounding controls.
- All filters, options, checkboxes/radios, and buttons are at least 40px tall.
- Calm, literal Dutch copy (`Nog niet behaald`, `Opnieuw proberen`, `Eindtoets behaald`) with zero guilt wording.
- `Onderbreken` always confirms before leaving and keeps backend progress intact.

## Acceptance Criteria

- [ ] Clicking "Eindtoets" on `/menu` navigates to `/eindtoets`.
- [ ] Unauthenticated users hitting `/eindtoets`, `/modules/:moduleId/eindtoets`, or `/modules/:moduleId/eindtoets/:caseId` redirect to `/login` (or `/login/2fa` with a pending 2FA challenge).
- [ ] `/eindtoets` loads live modules from `GET /api/courses/modules` with no dummy modules and opens `/modules/:moduleId/eindtoets`.
- [ ] `/modules/:moduleId/eindtoets` filters cases to `type === 'TEST'`, supports status filters, search, pagination, resume banner, and neutral empty/error states.
- [ ] `/modules/:moduleId/eindtoets/:caseId` runs the live exam flow (`start`, `current`, `submit`, `reset`), supports `MULTIPLE_ANSWER` (`option_uuids`), renders `question.image` and `option.image` via `url ?? path`, skips empty background steps, and uses guilt-free copy on `FAILED` and `COMPLETED`.
- [ ] Existing `CASE` behavior and tests remain green with no regressions.
- [ ] Desktop, mobile, and 200%/400% zoom views have no horizontal overflow and all click targets are at least 40px.
- [ ] Unit and component tests in `__tests__/` cover `coursesService` (`option_uuids`, `Asset.url`), `HomeScreen` navigation, `/eindtoets` module picker, final exam overview, and final exam runner (`MULTIPLE_ANSWER`, `FAILED`, `COMPLETED`, `reset`).
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Viewing or downloading earned module certificates (`GET /api/courses/certificates` and PDF download), saved for a separate spec (`27-...`).
- Countdown timers, proctoring, or percentage scores (not in the live API).
- CMS editing changes for `TEST` items.
- Unrelated refactoring outside the learner menu, shared module picker, and shared case/exam runner.
