# Eindtoets voorwaarden en toetsweergave

## Goal

Make the final exam (`type === 'TEST'`) behave like a real module exam: nurses unlock a module's final exam only after completing all published practice cases (`type === 'CASE'`) in that module, see a calm checklist layout when a module has a single final exam, get blocked cleanly if they open a locked exam URL directly, and experience tighter exam-style feedback while answering questions.

## Context

- Spec 26 (`specs/features/26-learner-final-exam/spec.md`) built `/eindtoets`, `/modules/:moduleId/eindtoets`, `/modules/:moduleId/eindtoets/:caseId`, `src/utils/exams.ts`, `src/utils/practiceRunner.ts`, `src/components/PracticeQuestionStep.tsx`, and `src/screens/FinalExamOverviewScreen.tsx`.
- Live endpoint `GET /api/courses/modules/{moduleId}/cases` (`listModuleCases(moduleId)`) already returns every published `CASE` and `TEST` in the module together with each item's `progress.status` (`NOT_STARTED`, `DOING`, `COMPLETED`, `EXTENDED`, `FAILED`).
- Live endpoint `GET /api/courses/modules/{moduleId}` (`getModule(moduleId)`) includes `certificate_enabled: boolean`.
- `hasCmsAccess(user)` in `src/services/authService.ts` identifies CMS admins and content managers who may preview a final exam via "Bekijk Inhoud" without completing all practice cases first.
- Currently the backend does not reject `POST /api/courses/modules/{moduleId}/cases/{caseId}/start` on a `TEST` when practice cases are incomplete. Checking live `CASE` progress from `listModuleCases(moduleId)` enforces the rule cleanly in the UI on real backend progress data (and if the backend later adds a `403`/`409` gate on `/start`, `mapCoursesError` handles it naturally).

## Constraints

- Keep existing routes (`/eindtoets`, `/modules/:moduleId/eindtoets`, `/modules/:moduleId/eindtoets/:caseId`, `/modules/:moduleId/cases/:caseId`).
- Base unlock status strictly on live `listModuleCases(moduleId)` progress data. Never invent client-only fake progress or static fallback data.
- Never block a module's final exam when that module has zero published `CASE` items.
- Never block CMS admins (`hasCmsAccess(user) === true`) from previewing a final exam; show a calm admin preview notice instead when practice cases are not yet completed.
- Never use guilt wording (no "gezakt", "gefaald", "te laat", "vergeten").
- Keep all user-facing copy in plain, literal Dutch.
- Keep `Onderbreken` available during the exam (nurses on a hospital ward may need to pause; the backend already saves `current_question_uuid`).
- Keep existing `CASE` practice behavior and `data-testid` attributes untouched.
- Layouts must work on desktop (>= 900px), mobile (< 900px), and up to 200% (640px) and 400% (320px) zoom with no horizontal overflow.
- All clickable controls must be at least 40px tall.
- Zero code comments (`//` or `/* */`) in new or modified code files.
- No new packages.

## Requirements

### Prerequisite logic (`src/utils/exams.ts`)

- Add a pure helper (for example `getPracticeCasePrerequisite(allModuleCases, canPreviewAsCms)`) returning:
  - `totalPracticeCount`: count of `item.type === 'CASE'`
  - `completedPracticeCount`: count of `item.type === 'CASE'` with `item.progress.status === 'COMPLETED'`
  - `remainingPracticeCount`: `totalPracticeCount - completedPracticeCount`
  - `allPracticeCompleted`: `totalPracticeCount === 0 || completedPracticeCount === totalPracticeCount`
  - `isUnlocked`: `allPracticeCompleted || canPreviewAsCms`
  - `isCmsBypass`: `!allPracticeCompleted && canPreviewAsCms`

### Final exam overview (`/modules/:moduleId/eindtoets`)

- `FinalExamOverviewScreen.tsx` already fetches `getModule(moduleId)` and `listModuleCases(moduleId)` in parallel; pass the full `fetchedCases` array to compute prerequisite status alongside `exams` (`type === 'TEST'`).
- When `displayExams.length > 0` and `totalPracticeCount > 0`, show a calm prerequisite card (`data-testid="exam-prerequisite-card"`):
  - Displays progress: `Oefencasussen: X van Y afgerond` with a clear status label (`Voldaan` when complete, `Nog N te gaan` when incomplete).
  - When locked (`!isUnlocked`):
    - Neutral text: `Rond eerst alle oefencasussen van deze module af om de eindtoets te starten.`
    - Primary button (`data-testid="exam-go-to-cases-button"`): `Verder met oefencasussen` navigating to `/modules/${moduleId}`.
  - When `isCmsBypass` is true:
    - Neutral info text: `Beheerdervoorvertoning: verpleegkundigen moeten eerst alle oefencasussen afronden (X van Y afgerond).`
  - When `allPracticeCompleted` is true:
    - Calm confirmation text: `Alle oefencasussen zijn afgerond. Je kunt de eindtoets maken.`
- When `moduleData.certificate_enabled` is true and `displayExams.length > 0`, show a calm note (`data-testid="exam-certificate-note"`): `Na het behalen van alle oefencasussen en de eindtoets ontvang je het certificaat voor deze module.`
- Single final exam layout (`displayExams.length === 1`):
  - Hide the filter buttons (`Alle`, `Nog niet gestart`, `Gestart`, `Behaald`), search bar, pagination, and separate `Verder met:` resume banner so the screen stays calm and focused.
  - Render one clear exam card (`data-testid="exam-card-<uuid>"`) below the prerequisite card showing badge `Eindtoets`, status (`Vergrendeld` when `!isUnlocked`, otherwise the exam status label), title, optional description preview, optional `Geschatte tijd: <N> min`, and action button:
    - When `!isUnlocked`: disabled button (`data-testid="exam-action-<uuid>"`) with label `Eindtoets vergrendeld`.
    - When `isUnlocked`: enabled button with the normal exam action label (`Start eindtoets`, `Hervatten`, `Opnieuw maken`, or `Bekijk resultaat`).
- Multiple final exams layout (`displayExams.length > 1`):
  - Show the prerequisite card above the list.
  - Hide the `Verder met:` resume banner when `!isUnlocked`.
  - Keep existing status filters, search, grid, and pagination.
  - When `!isUnlocked`, show status `Vergrendeld` and disable each card's action button (`Eindtoets vergrendeld`).

### Direct exam route guard (`CasePracticeScreen.tsx`)

- During `loadCase`, when `routeMode === 'exam'` or `fetchedCase.type === 'TEST'`, also fetch `listModuleCases(moduleId)` so prerequisite completion is verified even if a nurse opens `/modules/:moduleId/eindtoets/:caseId` (or `/modules/:moduleId/cases/:caseId` for a `TEST`) directly by URL.
- If `!isUnlocked` (non-CMS nurse with incomplete practice cases):
  - Do not fetch `getCurrentQuestion`, do not call `startCase`, and do not render exam questions.
  - Render a calm locked panel (`data-testid="exam-locked-state"`):
    - Heading: `Eindtoets nog vergrendeld`
    - Text: `Rond eerst alle oefencasussen van deze module af (X van Y afgerond) voordat je de eindtoets start.`
    - Actions: secondary `Naar overzicht` (`/modules/${moduleId}/eindtoets`) and primary `Naar oefencasussen` (`/modules/${moduleId}`).
- If `isCmsBypass` is true, allow full exam preview and render a calm info banner (`data-testid="exam-admin-preview-banner"`): `Beheerdervoorvertoning: voor verpleegkundigen is deze eindtoets pas beschikbaar na het afronden van alle oefencasussen.`

### Exam question feedback (`src/utils/practiceRunner.ts`)

- Keep `CASE` feedback unchanged.
- For `isExam === true` in `getFeedbackContent`:
  - When `feedback.outcome === 'next'`: return a short, clean confirmation without long coaching explanation (`title: 'Antwoord goedgekeurd'`, `html: 'Je antwoord is juist. Ga door naar de volgende vraag.'`).
  - When `feedback.outcome === 'completed'`: keep `'Juist antwoord - eindtoets afgerond'` and `'Je hebt alle vragen juist beantwoord. Bekijk de afronding.'`.
  - When `feedback.outcome === 'failed'`: keep `'Nog niet behaald'` and display `feedback.explanation` (or the calm fallback) so the nurse understands why that choice was incorrect before retrying.

### ADHD/autism check

- One clear next step when locked: click `Verder met oefencasussen`.
- Single-exam view removes unnecessary search and filter clutter.
- No guilt wording on locked or failed states.
- No auto-navigation, popups, animations, or sounds.
- All buttons and cards stay >= 40px tall with zero horizontal overflow at 320px/640px zoom.

## Acceptance Criteria

- [ ] `getPracticeCasePrerequisite` accurately computes completion counts, unlock state, empty-cases unlock, and CMS admin bypass.
- [ ] On `/modules/:moduleId/eindtoets`, a nurse with incomplete practice cases sees `Oefencasussen: X van Y afgerond`, a `Verder met oefencasussen` button to `/modules/:moduleId`, and locked/disabled exam start controls.
- [ ] When a module has exactly 1 final exam, filters and search are hidden and the screen shows the calm prerequisite checklist + single exam card (plus certificate note when `certificate_enabled` is true).
- [ ] When a module has multiple final exams, the prerequisite card appears above the existing filter/search/grid layout and locks exam buttons until practice cases are completed.
- [ ] Opening `/modules/:moduleId/eindtoets/:caseId` (or `/modules/:moduleId/cases/:caseId` for a `TEST`) directly while practice cases are incomplete shows `exam-locked-state` without calling `startCase` or `getCurrentQuestion`.
- [ ] CMS admins (`hasCmsAccess(user) === true`) can still open and preview locked final exams with a calm admin preview notice.
- [ ] During a final exam, a correct intermediate answer shows short confirmation (`Antwoord goedgekeurd`), while a wrong answer shows `Nog niet behaald` with the backend explanation.
- [ ] Existing `CASE` flows remain untouched and all tests in `__tests__/` pass.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Downloading certificate PDFs (`GET /api/courses/certificates`, planned for a later spec).
- Backend changes to enforce the prerequisite check server-side on `POST .../start` (recommended separately to the backend team).
- Changing how practice cases (`CASE`) work.
