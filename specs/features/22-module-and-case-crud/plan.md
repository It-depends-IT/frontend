# CMS module and case CRUD — Plan

Source: [spec.md](./spec.md)

Implement dedicated CMS form pages for creating and editing modules (`/cms/modules/nieuw`, `/cms/modules/:id/bewerken`) and creating and editing cases/final tests (`/cms/modules/:id/cases/new`, `/cms/modules/:id/cases/:caseId/edit`), update `/cms/modules` to use consistent `Archiveren` wording, and unify `/cms/modules/:id` row edit actions into a single `Bewerk` button (updating `Concept` in place, creating a `Concept` copy when saving edits to a `Gepubliceerd` case, and disabling edits on `Gearchiveerd` items).

## Technical context

- **Stack:** React 19, TypeScript, Vite, React Router 7 (`react-router-dom`), plain CSS with custom properties in `src/styles/global.css`, Vitest + Testing Library (`__tests__/`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, `activeSection="module"`, `.app-header-title` single-line ellipsis truncation).
  - `src/components/FormField.tsx` (accessible labeled text/number input with inline `role="alert"` errors).
  - `src/context/AuthContext.tsx` (`useAuth()` for `user` and `token`).
  - `src/services/apiClient.ts` (`apiRequest<T>`, `ApiError`; handles Bearer auth, `403`/`404`/`409`/`422` errors, and `204 No Content`).
  - `src/services/authService.ts` (`hasCmsAccess`, `hasModuleWriteAccess`, `hasCaseWriteAccess`, `hasTheoryWriteAccess`).
  - `src/services/moduleService.ts` (`CmsDepartmentDto`, `CmsModuleDto`, `getModules`, `deleteModule`, `getModuleDisplayTitle`).
  - `src/services/cmsCasesService.ts` (`CmsModuleCaseDto`, `getCmsModule`, `listCmsCases`, `resolveCmsItemStatus`, `isNotFoundError`, `mapCmsCasesError`, `archiveCmsItem`).
  - `src/components/DeleteModuleDialog.tsx` and `src/components/CmsArchiveDialog.tsx` (accessible confirmation modal pattern: `.modal-backdrop`, `.modal-card`, safe cancel focus on mount, `Escape` / backdrop cancel when not submitting).
  - `src/utils/validation.ts` (`MAX_FIELD_LENGTH`, `hasErrors`).
  - `src/styles/global.css` (UMCG tokens, `.modules-*`, `.cms-cases-*`, `.field-*`, `.modal-*`, `.alert-error`, `.alert-info`, `.spinner`).
- **API contract (`/api/docs/CMS/openapi.json`):**
  - `GET /api/cms/company-departments` → `CmsDepartmentDto[] | null`
  - `GET /api/cms/modules` → `CmsModuleDto[] | null`
  - `GET /api/cms/modules/{id}` → `CmsModuleDto`
  - `POST /api/cms/modules` → body `CmsModuleInput` (`{ department_uuid, title, description, estimated_study_time, certificate_enabled }`), returns `201 Created` (`CmsModuleDto`)
  - `PUT /api/cms/modules/{id}` → body `CmsModuleUpdateInput` (`CmsModuleInput & { issue_existing_certificates: boolean }`), returns `200 OK` (`CmsModuleDto`)
  - `DELETE /api/cms/modules/{id}` → `204 No Content` (soft delete; labeled `Archiveren`)
  - `GET /api/cms/cases` → `CmsModuleCaseDto[] | null`
  - `GET /api/cms/cases/{id}` → `CmsModuleCaseDto`
  - `POST /api/cms/cases` → body `CmsCaseInput` (`{ module_uuid, type, sort_index, name, description, background_text, estimated_study_time, start_question_uuid }`), returns `201 Created` (`CmsModuleCaseDto`) — used for creating a new case and for creating a `Concept` copy when saving edits to a `Gepubliceerd` case (`start_question_uuid: null`)
  - `PUT /api/cms/cases/{id}` → body `CmsCaseInput`, returns `200 OK` (`CmsModuleCaseDto`) — used when updating an existing `Concept` case in place
  - `DELETE /api/cms/cases/{id}` → `204 No Content` (soft delete; labeled `Archiveren`)
- **Constraints:**
  - No new npm dependencies.
  - Keep `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, `src/components/CmsArchiveDialog.tsx`, and nurse-side screens untouched.
  - Preserve existing `data-testid` attributes on `CmsModulesScreen` and `DeleteModuleDialog` (`module-delete-${uuid}`, `delete-module-dialog`, `delete-module-cancel-button`, `delete-module-confirm-button`, `delete-module-error`); update `CmsModuleItemRow` edit action to `data-testid="cms-item-edit-${item.uuid}"` per `spec.md`.
  - Do not show `"toegevoegd"` status banners after creating a module, creating a case, or saving a concept copy.
  - Keep `+ Theorie toevoegen` and theory CRUD out of scope (`Bewerk` on `Theorie` stays a no-op).
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Focused single-column white form card with sensible defaults prefilled (single department pre-selected, `type` pre-selected from `?type=TEST` or `CASE`, `sort_index` auto-calculated, `certificate_enabled` defaulted to `false`).
  - **No surprises:** Opening a published case for editing displays a clear upfront notice that saving creates a `Concept` copy and leaves the published case unchanged; cancelling creates no stray copy; no animations, sounds, native browser validation popups (`noValidate`), or auto-focus jumps; `Escape` / backdrop only closes modals when not submitting.
  - **Still layout:** Keep `AppHeader` mounted identically across loading, `404`, archived-blocked, error, and ready states; consistent two-button row layout (`Bewerk` + `Archiveren` + `›`, with `Bewerk` disabled rather than removed on archived items) on both `/cms/modules` and `/cms/modules/:id`; fixed button `min-width` during `"Opslaan..."` / `"Archiveren..."`.
  - **Big targets:** All inputs, `<select>`, `<textarea>`, checkbox rows, back buttons, submit/cancel buttons, and dialog buttons are at least `44px` tall (`>= 40px`).
  - **Literal text & no guilt:** Concrete Dutch labels (`"Opslaan als concept"`, `"Archiveren"`), validation errors, API errors, and calm notices.
  - **Safe data:** Published cases are never overwritten on edit (saved via `POST /api/cms/cases` as a new `Concept`); archived cases cannot be modified; explicit confirmation dialogs protect archiving and discarding unsaved form changes (`"Niet-opgeslagen wijzigingen"` with `"Blijven"` focused by default); API failures keep every entered field intact.

## Target structure

- **Change:** `src/utils/validation.ts` — add pure form validation and numeric study-time parsing helpers (`validateModuleForm`, `validateCaseForm`, `parseOptionalStudyTime`).
- **Change:** `src/services/moduleService.ts` — add `CmsModuleInput`, `CmsModuleUpdateInput`, `getDepartments`, `getModuleById`, `createModule`, `updateModule`, `extractDepartmentsFromModules`, `getDepartmentDisplayName`, `isForbiddenError`, and `mapModuleFormError`.
- **Change:** `src/services/cmsCasesService.ts` — add `CmsCaseType`, `CmsCaseInput`, `CmsCaseCreateContext`, `CmsCaseEditContext`, `getCmsCaseById`, `computeNextCaseSortIndex`, `loadCmsCaseCreateContext`, `loadCmsCaseEditContext`, `createCmsCase`, `updateCmsCase`, and update `resolveCmsItemStatus` so cases with `start_question_uuid === null` (without explicit status) resolve to `'draft'` (`Concept`).
- **Add:** `src/components/UnsavedChangesDialog.tsx` — reusable accessible confirmation dialog for leaving a dirty form (`"Niet-opgeslagen wijzigingen"`, `"Blijven"`, `"Wijzigingen verwerpen"`).
- **Add:** `src/components/CmsModuleForm.tsx` — presentational module form card shared by create and edit modes (fields, validation messages, conditional `issue_existing_certificates` checkbox, submit/cancel buttons).
- **Add:** `src/screens/CmsModuleFormScreen.tsx` — container screen handling `/cms/modules/nieuw` (`mode="create"`) and `/cms/modules/:id/bewerken` (`mode="edit"`), department loading with `403` fallback, `404`/error retry, dirty-state tracking, `UnsavedChangesDialog`, and `POST`/`PUT` submission.
- **Add:** `src/components/CmsCaseForm.tsx` — presentational case form card shared by create and edit modes (fields, validation messages, optional published-copy info notice, submit/cancel buttons).
- **Add:** `src/screens/CmsCaseFormScreen.tsx` — container screen handling `/cms/modules/:id/cases/new` (`mode="create"`) and `/cms/modules/:id/cases/:caseId/edit` (`mode="edit"`), parallel context loading, `404`/archived-guard/error retry, `PUT` for `Concept`, `POST` copy-as-concept for `Gepubliceerd`, dirty-state `UnsavedChangesDialog`, and navigation back to `/cms/modules/:id?status=concept`.
- **Change:** `src/components/DeleteModuleDialog.tsx` — update Dutch wording from `Verwijderen` to `Archiveren` while preserving `data-testid` attributes and accessibility/focus rules.
- **Change:** `src/screens/CmsModulesScreen.tsx` — update row button label and error text to `Archiveren`, and show a neutral `role="status"` banner (`data-testid="modules-status"`) after archiving a module (no `"toegevoegd"` banner on create).
- **Change:** `src/components/CmsModuleItemRow.tsx` — replace `Bewerk Inhoud` and `Bewerk Gegevens` with one normal orange primary `Bewerk` button (`data-testid="cms-item-edit-${item.uuid}"`) that is disabled when `item.status === 'archived'`.
- **Change:** `src/screens/CmsModuleCasesScreen.tsx` — wire `Bewerk` to navigate to `/cms/modules/:id/cases/:caseId/edit` for active cases/final tests (no-op for `Theorie` and disabled for archived items), and sync `activeTab` / `activeStatus` when `?tab=` / `?status=` search params change.
- **Change:** `src/App.tsx` — register write-guarded routes `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, `/cms/modules/:id/cases/new`, and `/cms/modules/:id/cases/:caseId/edit`.
- **Change:** `src/styles/global.css` — add `.cms-form-*` styles for form pages, cards, selects, textareas, checkbox rows, back links, action footers, disabled primary action button styling, and responsive `< 900px` / `< 700px` layout.
- **Change:** `__tests__/validation.test.ts` — add tests for `validateModuleForm`, `validateCaseForm`, and `parseOptionalStudyTime`.
- **Change:** `__tests__/moduleService.test.ts` — add tests for `getDepartments`, `getModuleById`, `createModule`, `updateModule`, `extractDepartmentsFromModules`, `getDepartmentDisplayName`, and `mapModuleFormError`.
- **Change:** `__tests__/cmsCasesService.test.ts` — add tests for `getCmsCaseById`, `computeNextCaseSortIndex`, `loadCmsCaseCreateContext`, `loadCmsCaseEditContext`, `createCmsCase`, `updateCmsCase`, and `resolveCmsItemStatus` mapping `start_question_uuid: null` to `'draft'`.
- **Change:** `__tests__/CmsModulesScreen.test.tsx` — update assertions for `Archiveren` wording and archive status banner.
- **Change:** `__tests__/CmsModuleCasesScreen.test.tsx` — update row edit assertions for the single `Bewerk` button (navigating to `/cms/modules/:id/cases/:caseId/edit` for active cases/tests, no-op on `Theorie`, disabled on `Gearchiveerd`).
- **Add:** `__tests__/CmsModuleFormScreen.test.tsx` — component tests for `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, `403` fallback, `404`/error retry, validation, `certificate_enabled` + `issue_existing_certificates`, unsaved-changes dialog, submit success/error, and RBAC route guards.
- **Add:** `__tests__/CmsCaseFormScreen.test.tsx` — component tests for `/cms/modules/:id/cases/new`, `?type=TEST`, `/cms/modules/:id/cases/:caseId/edit` (`Concept` `PUT` update vs. `Gepubliceerd` `POST` copy-as-concept vs. `Gearchiveerd` blocked view), auto `sort_index`, `404`/error retry, validation, unsaved-changes dialog, submit error preservation, and RBAC route guards.

## Implementation details

### 1. Pure validation helpers (`src/utils/validation.ts`)

Add pure types and validators without touching existing auth validators:

```ts
export type ModuleFormValues = {
  title: string;
  departmentUuid: string;
  description: string;
  estimatedStudyTime: string;
  certificateEnabled: boolean;
  issueExistingCertificates: boolean;
};

export type ModuleFormErrors = {
  title?: string;
  departmentUuid?: string;
  estimatedStudyTime?: string;
};

export type CaseFormValues = {
  name: string;
  type: 'CASE' | 'TEST';
  description: string;
  backgroundText: string;
  estimatedStudyTime: string;
};

export type CaseFormErrors = {
  name?: string;
  estimatedStudyTime?: string;
};
```

- `parseOptionalStudyTime(raw: string)`:
  - Trimmed `''` → `{ valid: true, value: null }`.
  - Matches `/^\d+$/` and `Number.isSafeInteger(Number(trimmed))` → `{ valid: true, value: Number(trimmed) }`.
  - Otherwise → `{ valid: false, error: 'Vul een geheel getal van 0 of hoger in.' }`.
- `validateModuleForm(values)`:
  - Empty/whitespace `title` → `'Vul een titel in.'`; `> 255` chars → `'Een titel mag maximaal 255 tekens bevatten.'`.
  - Empty/whitespace `departmentUuid` → `'Kies een afdeling.'`.
  - Invalid `estimatedStudyTime` → `'Vul een geheel getal van 0 of hoger in.'`.
- `validateCaseForm(values)`:
  - Empty/whitespace `name` → `'Vul een naam in.'`; `> 255` chars → `'Een naam mag maximaal 255 tekens bevatten.'`.
  - Invalid `estimatedStudyTime` → `'Vul een geheel getal van 0 of hoger in.'`.

### 2. Module service extensions (`src/services/moduleService.ts`)

- Export `CmsModuleInput` and `CmsModuleUpdateInput` matching OpenAPI `ModuleInput` and `ModuleUpdateInput`.
- `getDepartments(token?: string)`: `GET /api/cms/company-departments` (normalizing `null` to `[]`).
- `getModuleById(moduleId: string, token?: string)`: `GET /api/cms/modules/${encodeURIComponent(moduleId)}`.
- `createModule(payload: CmsModuleInput, token?: string)`: `POST /api/cms/modules`.
- `updateModule(moduleId: string, payload: CmsModuleUpdateInput, token?: string)`: `PUT /api/cms/modules/${encodeURIComponent(moduleId)}`.
- `extractDepartmentsFromModules(modules)`: deduplicates by `department_uuid` for `403` fallback.
- `getDepartmentDisplayName(department)`: trimmed name or `'Naamloze afdeling'`.
- `isForbiddenError(err)`: `err instanceof ApiError && err.status === 403`.
- `mapModuleFormError(err, context: 'load' | 'save')`: concise literal Dutch error messages.

### 3. CMS cases service extensions (`src/services/cmsCasesService.ts`)

- Export types matching OpenAPI `CaseInput`:
  ```ts
  export type CmsCaseType = 'CASE' | 'TEST';

  export type CmsCaseInput = {
    module_uuid: string;
    type: CmsCaseType;
    sort_index: number;
    name: string | null;
    description: string | null;
    background_text: string | null;
    estimated_study_time: number | null;
    start_question_uuid: string | null;
  };

  export type CmsCaseCreateContext = {
    moduleId: string;
    moduleTitle: string;
    nextSortIndex: number;
  };

  export type CmsCaseEditContext = CmsCaseCreateContext & {
    caseData: CmsModuleCaseDto;
    caseStatus: CmsItemStatus;
  };
  ```
- Update `CmsModuleCaseDto` and `SoftDeleteStatusFields` to include optional `start_question_uuid?: string | null`.
- Update `resolveCmsItemStatus(item)`:
  - Keep soft-delete flags (`deleted_at`, `is_deleted`, `archived`) and explicit `publish_status` / `status` (`ARCHIVED`/`GEARCHIVEERD`/`DELETED` → `'archived'`, `DRAFT`/`CONCEPT` → `'draft'`, `PUBLISHED`/`GEPUBLICEERD` → `'published'`) highest priority.
  - When no explicit status string is supplied and `item.start_question_uuid === null`, return `'draft'` (`Concept`).
  - Otherwise default to `'published'`.
- `computeNextCaseSortIndex(cases, moduleId)`: filters by `module_uuid === moduleId`, returns `0` if empty else `Math.max(...finiteIndices) + 1`.
- `getCmsCaseById(token, caseId)`: `GET /api/cms/cases/${encodeURIComponent(caseId)}`.
- `loadCmsCaseCreateContext(token, moduleId)`: fetches `getCmsModule` + `listCmsCases` in parallel.
- `loadCmsCaseEditContext(token, moduleId, caseId)`: fetches `getCmsModule`, `getCmsCaseById`, and `listCmsCases` in parallel; throws `new ApiError(404, 'Not Found')` when `caseData.module_uuid !== moduleId`; resolves `caseStatus = resolveCmsItemStatus(caseData)`.
- `createCmsCase(token, payload)`: `POST /api/cms/cases` (only valid `CaseInput` keys since schema sets `additionalProperties: false`).
- `updateCmsCase(token, caseId, payload)`: `PUT /api/cms/cases/${encodeURIComponent(caseId)}`.

### 4. Unsaved changes dialog (`src/components/UnsavedChangesDialog.tsx`)

- Props: `onStay: () => void`, `onDiscard: () => void`.
- Renders `.modal-backdrop` + `.modal-card` with `role="dialog"`, `aria-modal="true"`, `aria-labelledby="unsaved-changes-dialog-title"`, `data-testid="unsaved-changes-dialog"`.
- Copy: heading `"Niet-opgeslagen wijzigingen"`, body `"Je hebt wijzigingen ingevuld die nog niet zijn opgeslagen. Weet je zeker dat je deze pagina wilt verlaten?"`, buttons `"Blijven"` (`data-testid="unsaved-changes-stay-button"`, focused on mount) and `"Wijzigingen verwerpen"` (`data-testid="unsaved-changes-discard-button"`).
- `Escape` and backdrop click call `onStay()`.

### 5. Module form component & screen (`src/components/CmsModuleForm.tsx`, `src/screens/CmsModuleFormScreen.tsx`)

- `CmsModuleForm`: renders `Titel`, `Afdeling` dropdown (always visible; shows `"Er zijn geen afdelingen beschikbaar om een module aan te koppelen."` and disables submit when empty), `Beschrijving`, `Geschatte studietijd (minuten)`, `Certificaat inschakelen`, conditional `Certificaat ook uitreiken aan al afgeronde verpleegkundigen` (edit mode only, visible only when `certificateEnabled` is checked and reset to `false` when unchecked), inline field/API `role="alert"` errors, and `Annuleren` / submit buttons (`noValidate`).
- `CmsModuleFormScreen` (`mode: 'create' | 'edit'`):
  - Renders `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`), `Terug naar modules`, and `<h1>` (`"Module toevoegen"` / `"Module bewerken"`).
  - Handles department fetch with `403` fallback, single-department pre-selection, `404` / error retry on edit, dirty-state `UnsavedChangesDialog` on `Annuleren` and `Terug naar modules`, `POST` / `PUT` submission, and direct navigation back to `/cms/modules` on success (no `"toegevoegd"` banner).

### 6. Case form component & screen (`src/components/CmsCaseForm.tsx`, `src/screens/CmsCaseFormScreen.tsx`)

- `CmsCaseForm` (`noValidate`, inside `.cms-form-card`):
  - Optional published-copy banner (`data-testid="case-form-published-notice"`, `role="status"`, `.alert-info`) rendered when `isPublishedCopy === true`: `"Deze casus is gepubliceerd. Bij het opslaan wordt een kopie als concept aangemaakt; de gepubliceerde casus blijft ongewijzigd."`
  - Fields: `Naam` (`testID="case-name-input"`, max 255), `Type` (`<select data-testid="case-type-select">`: `Casus` / `Eindtoets`), `Beschrijving` (`data-testid="case-description-input"`), `Achtergrondtekst` (`data-testid="case-background-input"`), `Geschatte studietijd (minuten)` (`testID="case-study-time-input"`).
  - Optional API error (`data-testid="case-form-error"`, `role="alert"`).
  - Footer buttons: `Annuleren` (`data-testid="case-form-cancel-button"`) and submit button (`data-testid="case-form-submit-button"`, label `"Casus opslaan"` / `"Eindtoets opslaan"` on create, `"Wijzigingen opslaan"` on concept edit, `"Opslaan als concept"` on published edit, `"Opslaan..."` while pending).
- `CmsCaseFormScreen` (`mode: 'create' | 'edit'`):
  - Renders `AppHeader` (`variant="cms"`, `title={moduleTitle ? \`Module - \${moduleTitle}\` : 'Module'}`, `activeSection="module"`).
  - Loading (`role="status"`), `404` (`"Deze module kon niet worden gevonden."` on create with `Terug naar modules`, or `"Deze casus kon niet worden gevonden."` on edit with `Terug naar module`), archived-case block (`data-testid="case-form-archived-notice"`, `"Gearchiveerde casussen kunnen niet worden bewerkt."` with `Terug naar module` → `/cms/modules/:id?status=gearchiveerd`), and error retry (`Opnieuw proberen`).
  - Submit logic:
    - **Create (`mode === 'create'`):** calls `createCmsCase(token, { ..., sort_index: nextSortIndex, start_question_uuid: null })` → navigates directly to `/cms/modules/${moduleId}?${values.type === 'TEST' ? 'tab=eindtoets&status=concept' : 'status=concept'}` (no `"toegevoegd"` banner).
    - **Edit `Concept` (`mode === 'edit' && caseStatus === 'draft'`):** calls `updateCmsCase(token, caseId, { module_uuid: moduleId, type: values.type, sort_index: loadedCase.sort_index, name, description, background_text, estimated_study_time, start_question_uuid: loadedCase.start_question_uuid ?? null })` → navigates to `/cms/modules/${moduleId}?${values.type === 'TEST' ? 'tab=eindtoets&status=concept' : 'status=concept'}`.
    - **Edit `Gepubliceerd` (`mode === 'edit' && caseStatus === 'published'`):** calls **`createCmsCase`** (`POST /api/cms/cases`) with `module_uuid: moduleId`, `sort_index: nextSortIndex`, `start_question_uuid: null`, leaving the published case untouched → navigates directly to `/cms/modules/${moduleId}?${values.type === 'TEST' ? 'tab=eindtoets&status=concept' : 'status=concept'}` (no `"toegevoegd"` banner).
  - Dirty-state guard: `Annuleren` and `Terug naar module` return immediately when clean (to the originating tab/status), or open `<UnsavedChangesDialog>` when dirty.

### 7. Existing list screen updates (`DeleteModuleDialog.tsx`, `CmsModulesScreen.tsx`, `CmsModuleItemRow.tsx`, `CmsModuleCasesScreen.tsx`)

- `src/components/DeleteModuleDialog.tsx`: update copy from `Verwijderen` to `Archiveren` while keeping `data-testid`s and focus/keyboard rules.
- `src/screens/CmsModulesScreen.tsx`: update row button and error message to `Archiveren`, and show `<div data-testid="modules-status" role="status" className="alert-info">Module "${displayTitle}" is gearchiveerd.</div>` after archiving (no `"toegevoegd"` banner).
- `src/components/CmsModuleItemRow.tsx`: replace `Bewerk Inhoud` and `Bewerk Gegevens` with one primary `Bewerk` button (`data-testid="cms-item-edit-${item.uuid}"`, `disabled={isArchived}`, ignoring clicks when archived).
- `src/screens/CmsModuleCasesScreen.tsx`: wire `onEdit` so active `casussen` and `eindtoets` items navigate to `/cms/modules/${moduleId}/cases/${item.uuid}/edit` (and `theorie` stays a no-op), and keep `activeTab` and `activeStatus` synchronized when `?tab=` / `?status=` search params change.

### 8. Route registration & guards (`src/App.tsx`)

Register four write-guarded CMS routes (static `/cms/modules/nieuw` before `/cms/modules/:id`):
- `/cms/modules/nieuw` → requires CMS access + `hasModuleWriteAccess(user)` (else redirect to `/cms/modules`), renders `<CmsModuleFormScreen mode="create" />`.
- `/cms/modules/:id/bewerken` → same guard, renders `<CmsModuleFormScreen mode="edit" />`.
- `/cms/modules/:id/cases/new` → requires CMS access + `hasCaseWriteAccess(user)` (else redirect to `/cms/modules/:id`), renders `<CmsCaseFormScreen mode="create" />`.
- `/cms/modules/:id/cases/:caseId/edit` → same guard, renders `<CmsCaseFormScreen mode="edit" />`.

### 9. Styles (`src/styles/global.css`)

- Add `.cms-form-page`, `.cms-form-back-link`, `.cms-form-card`, `.cms-form-select`, `.cms-form-textarea`, `.cms-form-checkbox-row`, `.cms-form-checkbox-sub`, `.cms-form-actions`, `.cms-form-submit-button` (fixed `min-width: 176px`), and `.modules-action-button--primary:disabled { background-color: var(--color-brand-primary-disabled); }`, plus responsive `< 900px` and `< 700px` rules.

## Implementation order

1. Add pure form validation helpers in `src/utils/validation.ts`.
2. Extend `src/services/moduleService.ts` and `src/services/cmsCasesService.ts` (including `start_question_uuid === null` → `'draft'` in `resolveCmsItemStatus`, `getCmsCaseById`, `loadCmsCaseEditContext`, `createCmsCase`, `updateCmsCase`).
3. Add `.cms-form-*` and disabled primary action button styles in `src/styles/global.css`.
4. Create `src/components/UnsavedChangesDialog.tsx`, `src/components/CmsModuleForm.tsx`, and `src/components/CmsCaseForm.tsx`.
5. Create `src/screens/CmsModuleFormScreen.tsx` and `src/screens/CmsCaseFormScreen.tsx`.
6. Update `src/components/DeleteModuleDialog.tsx`, `src/screens/CmsModulesScreen.tsx`, `src/components/CmsModuleItemRow.tsx`, and `src/screens/CmsModuleCasesScreen.tsx`.
7. Register all four write-guarded routes in `src/App.tsx`.
8. Update existing tests and add `__tests__/CmsModuleFormScreen.test.tsx` and `__tests__/CmsCaseFormScreen.test.tsx`.
9. Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build`.

## Out of scope

- Building the interactive case-step / question-branching flow editor (questions, options, glossary terms; `start_question_uuid` is not editable in this form).
- Publishing a `Concept` case or changing a case's status directly to `Gepubliceerd`.
- Creating or editing theories (`POST /api/cms/theories`, `PUT /api/cms/theories/{id}`) or changing `+ Theorie toevoegen`.
- Viewing or restoring archived modules or archived cases.
- Drag-and-drop `sort_index` reordering.
- Managing company departments (`POST/PUT/DELETE /api/cms/company-departments`).
- Modifying `src/screens/DashboardScreen.tsx`, `src/screens/CmsScreen.tsx`, or nurse-facing screens.
