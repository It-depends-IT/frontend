# Modulekaarten voor verpleegkundigen (/modules en /theorie)

## Goal

Replace the stacked button list in `/modules` and `/theorie` (via the shared `LearnerModulePicker` component) with the same card grid layout used on the case and theory overview pages (`overview-page`, `overview-grid`, `overview-card`), and remove the hardcoded `Module 3` to `Module 8` placeholders from `/modules`.

## Context

- Currently `src/screens/ModulesScreen.tsx` (`/modules`) renders a centered `menu-card` button box and appends hardcoded `DRAFT_MODULES` (`Module 3` to `Module 8`) whenever the API returns fewer than 8 modules.
- `src/components/LearnerModulePicker.tsx` (used by `/theorie` and planned for `/eindtoets`) also renders a centered `menu-card` button box.
- Both module selection screens should use the calm overview card grid from `src/screens/ModuleOverviewScreen.tsx` and `src/screens/TheoryOverviewScreen.tsx` (`overview-page`, `overview-main`, `overview-heading`, `overview-toolbar`, `overview-grid`, `overview-card`).
- Live endpoint `GET /api/courses/modules` (`listModules()` in `src/services/coursesService.ts`) already returns `CourseModule[]` with:
  - `uuid: string`
  - `department_uuid: string`
  - `title: string | null`
  - `description: string | null`
  - `estimated_study_time: number | null`
  - `certificate_enabled: boolean`
- Auth continues using `__Host-session` HttpOnly cookies via `apiRequest` (`credentials: 'include'`).
- Existing Playwright E2E spec `e2e/login-and-tasks.spec.ts` asserts `/modules` and interacts with `data-testid="module-button-mod-kraam"`, so selectors and assertions there must stay aligned.

## Constraints

- Routes stay `/modules` (for oefencasussen) and `/theorie` (for theorie).
- Never render dummy or placeholder modules (`DRAFT_MODULES` must be removed completely from `src/screens/ModulesScreen.tsx`).
- Reuse `LearnerModulePicker` for both `ModulesScreen` (`/modules`) and `TheoryModulesScreen` (`/theorie`), keeping its props flexible so Spec 26 (`Eindtoets`, `/eindtoets`) can reuse it directly.
- All user-facing copy must be in Dutch, short, concrete, and literal.
- Reuse existing CSS tokens and overview card classes in `src/styles/global.css` and `src/theme/tokens.ts`.
- Layouts must work on desktop (>= 900px), mobile (< 900px), and up to 200% (640px) and 400% (320px) zoom with no horizontal overflow.
- All clickable controls (buttons, search input, pagination) must be at least 40px tall.
- No new packages.
- Zero code comments (`//` or `/* */`) in new or modified code files.

## Requirements

### Shared `LearnerModulePicker` card grid layout

- Switch `LearnerModulePicker` from `menu-page` / `menu-card` / illustrations to `overview-page` / `overview-main` matching `ModuleOverviewScreen` and `TheoryOverviewScreen`:
  - `AppHeader` (`variant="nurse"`, `title={headerTitle}`, `onHelpClick`, `onSettingsClick` -> `/instellingen`).
  - Back button (`data-testid="back-to-menu-button"`) `← Terug naar menu` pointing to `/menu`.
  - Heading block (`overview-heading`) with `<h1>` (`heading`) and optional calm subtitle (`subtitle`).
  - Unified loading state (`role="status"`), error state (`role="alert"` with `Opnieuw proberen`), and empty state (`Er zijn nog geen modules beschikbaar voor jouw afdeling.`) when the API returns no modules.
- When at least one module exists, render `overview-catalogue`:
  - Toolbar (`overview-toolbar`) with item count (`X van Y modules` or `1 van 1 module`) and a search input (`type="search"`, `aria-label="Zoek op module"`, placeholder `Zoek op module…`) that filters client-side by module title and plain-text description.
  - Responsive grid (`overview-grid`, 6 modules per page with pagination controls when more than 6 match).
  - Each module renders as an `<article className="overview-card">`:
    - Top meta row (`overview-card-meta`): left badge `Module` (`overview-badge overview-badge--default`), and right muted label `Met certificaat` (`overview-card-status`) only when `module.certificate_enabled` is true.
    - Title (`<h2 className="overview-card-title">`), falling back to `Module ${index + 1}` when blank or null.
    - Optional plain-text description preview (`overview-card-description theory-card-description`, clamped cleanly to 3 lines) when `module.description` is present.
    - Optional `Geschatte tijd: <N> min` (`overview-card-time`) when `module.estimated_study_time` is a positive number.
    - Full-width primary action button (`overview-card-action overview-card-action--primary`) using `actionLabel` (for example `Bekijk casussen` or `Bekijk theorie`), navigating to `getModulePath(module.uuid)`.
  - When search matches nothing, show `Geen modules gevonden voor deze zoekopdracht.` with a `Zoekopdracht wissen` button.
- Support clean `testIdPrefix` and optional `actionTestIdPrefix` props so existing test IDs on `/modules` (`modules-heading`, `modules-error`, `modules-retry-button`, `module-button-<uuid>`) remain consistent and easy to target.
- Put pure module sorting/filtering/formatting/display helpers in `src/utils/modules.ts` (keeping UI components thin).

### Screen updates

- `src/screens/ModulesScreen.tsx`: replace the custom list implementation and remove `DRAFT_MODULES` / `TARGET_MODULE_COUNT`. Render `LearnerModulePicker` with:
  - `headerTitle="Modules"`
  - `heading="Kies een module"`
  - `subtitle="Kies een module om te oefenen met casussen in je eigen tempo."`
  - `actionLabel="Bekijk casussen"`
  - `getModulePath={(moduleId) => \`/modules/${moduleId}\`}`
  - `testIdPrefix="modules"` and `actionTestIdPrefix="module-button"`
- `src/screens/TheoryModulesScreen.tsx`: pass:
  - `headerTitle="Theorie"`
  - `heading="Kies een module voor theorie"`
  - `subtitle="Kies een module om de theorie in je eigen tempo te lezen."`
  - `actionLabel="Bekijk theorie"`
  - `getModulePath={(moduleId) => \`/modules/${moduleId}/theories\`}`

### Tests

- Update `__tests__/ModulesScreen.test.tsx` to verify card rendering, real modules only (no `Module 3` to `Module 8`), search, error retry, and navigation to `/modules/:moduleId`.
- Update `__tests__/LearnerModulePicker.test.tsx` and add `__tests__/modules.test.ts` covering card display fields (badge, optional `Met certificaat`, description preview, study time), search + clear search, pagination (6 per page), empty state, error retry, and navigation.
- Update `e2e/login-and-tasks.spec.ts` so the `/modules` card check verifies the module card text (`Inwerken kraamafdeling`) and clicks `module-button-mod-kraam`.

### ADHD/autism check

- One clear first step: pick a module card and click its button.
- No auto-navigation, popups, animations, or sounds.
- Searching and paginating keep the layout calm and still.
- All buttons, search input, and pagination buttons are at least 40px tall.
- Short, literal Dutch labels with neutral empty and error text.

## Acceptance Criteria

- [ ] `/modules` renders modules in the `overview-grid` card layout via `LearnerModulePicker` with zero hardcoded `Module 3` to `Module 8` items.
- [ ] `/theorie` renders modules in the same `overview-grid` card layout with `Bekijk theorie` buttons.
- [ ] Module cards show the `Module` badge, optional `Met certificaat` label, title, optional clamped description preview, optional `Geschatte tijd: <N> min`, and primary action button.
- [ ] Search (`Zoek op module…`), `Zoekopdracht wissen`, item count, pagination (> 6 modules), loading, error + retry, and empty state all work cleanly.
- [ ] Desktop, mobile, and 200%/400% zoom views have no horizontal overflow and all click targets are at least 40px.
- [ ] Updated unit/component tests and E2E selector checks align with the card layout.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Changing `/modules/:moduleId` (`ModuleOverviewScreen`), `/modules/:moduleId/theories` (`TheoryOverviewScreen`), or `/modules/:moduleId/theories/:theoryId` (`TheoryReaderScreen`).
- Building `/eindtoets` (covered in Spec 26).
- Backend API changes.
