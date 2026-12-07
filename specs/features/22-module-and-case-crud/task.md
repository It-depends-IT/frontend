# CMS module and case CRUD — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Do not edit `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, `src/components/CmsArchiveDialog.tsx`, or nurse-facing screens.
- Preserve existing `data-testid` attributes on `CmsModulesScreen` and `DeleteModuleDialog` (`module-delete-${uuid}`, `delete-module-dialog`, `delete-module-cancel-button`, `delete-module-confirm-button`, `delete-module-error`).
- Do not show `"toegevoegd"` status banners after creating a module, creating a case, or saving a concept copy.
- Editing a `Gepubliceerd` case must never call `PUT /api/cms/cases/{id}` — it must create a new `Concept` copy via `POST /api/cms/cases` (`start_question_uuid: null`) leaving the published case unchanged.
- Archived cases (`status === 'archived'`) must have `Bewerk` disabled on `/cms/modules/:id` and block editing if `/cms/modules/:id/cases/:caseId/edit` is visited directly.
- Do not implement theory creation/editing or change `+ Theorie toevoegen` (`Bewerk` on `Theorie` stays a no-op).
- Do not add animations, sounds, native browser validation popups, or unexpected auto-navigation.

## Validation and services

- [x] Add `ModuleFormValues`, `ModuleFormErrors`, `CaseFormValues`, `CaseFormErrors`, `parseOptionalStudyTime`, `validateModuleForm`, and `validateCaseForm` in `src/utils/validation.ts` using the exact Dutch validation messages from `spec.md`.
- [x] Extend `src/services/moduleService.ts` with `CmsModuleInput`, `CmsModuleUpdateInput`, `getDepartments` (`GET /api/cms/company-departments`), `getModuleById` (`GET /api/cms/modules/{id}`), `createModule` (`POST /api/cms/modules`), `updateModule` (`PUT /api/cms/modules/{id}`), `extractDepartmentsFromModules`, `getDepartmentDisplayName`, `isForbiddenError`, and `mapModuleFormError`.
- [x] Extend `src/services/cmsCasesService.ts` with `CmsCaseType`, `CmsCaseInput`, `CmsCaseCreateContext`, `CmsCaseEditContext`, `getCmsCaseById`, `computeNextCaseSortIndex`, `loadCmsCaseCreateContext`, `loadCmsCaseEditContext`, `createCmsCase` (`POST /api/cms/cases`), `updateCmsCase` (`PUT /api/cms/cases/{id}`), and update `resolveCmsItemStatus` so cases with `start_question_uuid === null` (and no explicit API status) resolve to `'draft'` (`Concept`).

## Styles (`src/styles/global.css`)

- [x] Add `.cms-form-page`, `.cms-form-back-link`, `.cms-form-card`, `.cms-form-select`, `.cms-form-textarea`, `.cms-form-checkbox-row`, `.cms-form-checkbox-sub`, `.cms-form-actions`, `.cms-form-submit-button` (with fixed `min-width` to prevent reflow on `"Opslaan..."`), and `.modules-action-button--primary:disabled` styling aligned to existing UMCG tokens.
- [x] Add responsive rules at `@media (max-width: 900px)` and `@media (max-width: 700px)` so all form fields, checkbox rows, back links, and action buttons stay `>= 44px` tall with zero horizontal overflow.

## Shared form and dialog components

- [x] Create `src/components/UnsavedChangesDialog.tsx` (`role="dialog"`, `aria-modal="true"`, heading `"Niet-opgeslagen wijzigingen"`, `"Blijven"` focused on mount, `"Wijzigingen verwerpen"`, `Escape` and backdrop call `onStay`).
- [x] Create `src/components/CmsModuleForm.tsx` rendering `Titel`, `Afdeling` dropdown (always visible; disabled submit with calm literal message when zero departments exist), `Beschrijving`, `Geschatte studietijd (minuten)`, `Certificaat inschakelen`, conditional `Certificaat ook uitreiken aan al afgeronde verpleegkundigen` (edit mode only, visible only when `certificateEnabled` is checked, reset to `false` when unchecked), inline field/API `role="alert"` errors, and `Annuleren` / submit buttons (`noValidate`).
- [x] Create `src/components/CmsCaseForm.tsx` rendering optional published-copy notice (`"Deze casus is gepubliceerd. Bij het opslaan wordt een kopie als concept aangemaakt; de gepubliceerde casus blijft ongewijzigd."`), `Naam`, `Type` `<select>` (`Casus`/`Eindtoets`), `Beschrijving`, `Achtergrondtekst`, `Geschatte studietijd (minuten)`, inline field/API `role="alert"` errors, and `Annuleren` / submit buttons (`noValidate`).

## CRUD screens and list updates

- [x] Create `src/screens/CmsModuleFormScreen.tsx` supporting `mode="create"` (`/cms/modules/nieuw`) and `mode="edit"` (`/cms/modules/:id/bewerken`) with `AppHeader` (`title="Modules"`), loading/`404`/error retry states, `403` department fallback, pre-selection for single department, dirty-state `UnsavedChangesDialog` on `Annuleren` and `Terug naar modules`, `POST`/`PUT` submission, and direct navigation back to `/cms/modules` (no `"toegevoegd"` banner).
- [x] Create `src/screens/CmsCaseFormScreen.tsx` supporting `mode="create"` (`/cms/modules/:id/cases/new`) and `mode="edit"` (`/cms/modules/:id/cases/:caseId/edit`) with `AppHeader` (`title="Module - <title>"` or `"Module"`), loading/`404`/archived-blocked/error retry states, `?type=TEST` pre-selection on create, auto-computed `sort_index`, `PUT /api/cms/cases/{caseId}` for `Concept` edits, `POST /api/cms/cases` (`start_question_uuid: null`, `"Opslaan als concept"`) for `Gepubliceerd` edits, dirty-state `UnsavedChangesDialog`, and direct navigation back to `/cms/modules/:id?status=concept` (plus `tab=eindtoets` for `TEST`, no `"toegevoegd"` banner).
- [x] Update `src/components/DeleteModuleDialog.tsx` copy from `Verwijderen` to `Archiveren` (`"Module archiveren"`, `"Weet je zeker dat je de module '<naam>' wilt archiveren?"`, `"De module wordt gearchiveerd en is daarna niet meer zichtbaar in het overzicht."`, `"Archiveren"` / `"Archiveren..."`) while preserving existing `data-testid`s and focus/keyboard behavior.
- [x] Update `src/screens/CmsModulesScreen.tsx` row button label and error message to `Archiveren`, and display a calm `role="status"` banner (`data-testid="modules-status"`) after archiving a module (no `"toegevoegd"` banner).
- [x] Update `src/components/CmsModuleItemRow.tsx` to replace `Bewerk Inhoud` and `Bewerk Gegevens` with one normal orange primary `Bewerk` button (`data-testid="cms-item-edit-${item.uuid}"`) that is `disabled` when `item.status === 'archived'` so archived items cannot be modified.
- [x] Update `src/screens/CmsModuleCasesScreen.tsx` so clicking `Bewerk` on active `Casussen` / `Eindtoets` rows navigates to `/cms/modules/:id/cases/:caseId/edit` (while `Theorie` stays a no-op), and keep `activeTab` and `activeStatus` synchronized when `?tab=` / `?status=` search params change.

## Routing (`src/App.tsx`)

- [x] Register `/cms/modules/nieuw` (before `/cms/modules/:id`) and `/cms/modules/:id/bewerken` guarded by CMS access + `hasModuleWriteAccess(user)` (redirecting read-only CMS users to `/cms/modules`, nurses to `/menu`, unauthenticated users to `/login` or `/login/2fa`).
- [x] Register `/cms/modules/:id/cases/new` and `/cms/modules/:id/cases/:caseId/edit` guarded by CMS access + `hasCaseWriteAccess(user)` (redirecting read-only CMS users to `/cms/modules/:id`, nurses to `/menu`, unauthenticated users to `/login` or `/login/2fa`).

## Tests

- [x] Update `__tests__/validation.test.ts` with tests for `parseOptionalStudyTime`, `validateModuleForm`, and `validateCaseForm`.
- [x] Update `__tests__/moduleService.test.ts` with tests for `getDepartments`, `getModuleById`, `createModule`, `updateModule`, `extractDepartmentsFromModules`, `getDepartmentDisplayName`, and `mapModuleFormError`.
- [x] Update `__tests__/cmsCasesService.test.ts` with tests for `getCmsCaseById`, `computeNextCaseSortIndex`, `loadCmsCaseCreateContext`, `loadCmsCaseEditContext`, `createCmsCase`, `updateCmsCase`, and `resolveCmsItemStatus` mapping `start_question_uuid: null` (without explicit status) to `'draft'` (`Concept`).
- [x] Update `__tests__/CmsModulesScreen.test.tsx` for `Archiveren` button/dialog wording and archive confirmation banner.
- [x] Update `__tests__/CmsModuleCasesScreen.test.tsx` for the single `Bewerk` button (`cms-item-edit-${uuid}`: navigates to `/cms/modules/:id/cases/:caseId/edit` on active cases/tests, no-op on `Theorie`, disabled on `Gearchiveerd`).
- [x] Create `__tests__/CmsModuleFormScreen.test.tsx` covering create and edit flows, `403` department fallback, `404`/error retry, validation, `certificate_enabled` + `issue_existing_certificates`, unsaved-changes dialog (dirty vs. clean), API error value preservation, and route guards.
- [x] Create `__tests__/CmsCaseFormScreen.test.tsx` covering create (`/cms/modules/:id/cases/new` and `?type=TEST`), concept edit (`PUT /api/cms/cases/{caseId}`), published edit (`POST /api/cms/cases` copy-as-concept leaving published untouched, cancel creates no copy), archived guard (`"Gearchiveerde casussen kunnen niet worden bewerkt."`), auto `sort_index`, `404`/error retry, validation, unsaved-changes dialog, API error value preservation, and route guards.

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify all interactive targets (inputs, selects, textareas, checkbox rows, back buttons, form submit/cancel buttons, row actions, dialog buttons) are at least `40px` (`44px`) tall.
- [ ] Verify layout stays still during loading, validation errors, `"Opslaan..."` / `"Archiveren..."` transitions, and narrow viewports (`< 900px`) with no horizontal overflow.
- [x] Verify no new animations, sounds, native validation popups, `"toegevoegd"` banners, or unexpected auto-navigation were added.
- [x] Verify all new labels, notices, validation messages, errors, and dialogs are short, literal, calm, and in Dutch.
- [x] Verify published cases are never overwritten on edit (saved as a new `Concept` copy instead), archived cases cannot be edited, archiving and discarding unsaved changes always require confirmation, and failed saves keep entered form values intact.
