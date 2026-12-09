# CMS module and case CRUD

## Goal

An admin with CMS write permissions can create, update, and archive (soft-delete) learning modules from `/cms/modules`, and create, update, and archive cases (and final tests) from `/cms/modules/:id`, using dedicated form pages that match the existing calm CMS visual layout. Editing a `Concept` case updates it in place, while editing a `Gepubliceerd` case saves a new copy as `Concept` without modifying the published version, and `Gearchiveerd` cases cannot be modified.

## Context

- Builds directly on the implemented list screens from:
  - `specs/features/19-cms-module-list-view/spec.md` (`/cms/modules` — `src/screens/CmsModulesScreen.tsx`, `src/services/moduleService.ts`, `src/components/DeleteModuleDialog.tsx`)
  - `specs/features/20-cms-case-list/spec.md` (`/cms/modules/:id` — `src/screens/CmsModuleCasesScreen.tsx`, `src/services/cmsCasesService.ts`, `src/components/CmsModuleItemRow.tsx`, `src/components/CmsArchiveDialog.tsx`)
- Current state of routes and actions in `src/App.tsx`:
  - `/cms/modules` already renders `CmsModulesScreen`, with `+ Module toevoegen` navigating to `/cms/modules/nieuw`, `Bewerk` navigating to `/cms/modules/:id/bewerken`, and a delete button calling `DELETE /api/cms/modules/{id}` after confirmation. The create and edit routes do not exist yet and currently fall through to `*`.
  - All CMS `DELETE` operations will be soft deletes in the backend. Therefore, this spec updates `/cms/modules` (superseding Spec 19's `Verwijderen` wording) to label the module action and confirmation dialog **`Archiveren`** so admins know archived modules still exist and both `/cms/modules` and `/cms/modules/:id` use consistent terminology.
  - `/cms/modules/:id` already renders `CmsModuleCasesScreen`, with `+ Casus toevoegen` navigating to `/cms/modules/:id/cases/new`, `+ Eindtoets toevoegen` navigating to `/cms/modules/:id/cases/new?type=TEST`, and `Archiveren` calling `DELETE /api/cms/cases/{id}` after confirmation. The case create and edit routes do not exist yet.
  - Each row in `CmsModuleItemRow` currently renders two edit buttons (`Bewerk Inhoud` and `Bewerk Gegevens`). For visual and interaction consistency with `/cms/modules`, both buttons are replaced by a single normal orange `Bewerk` button that navigates to `/cms/modules/:id/cases/:caseId/edit` for active cases/final tests (and is disabled for `Gearchiveerd` items; `Theorie` editing remains out of scope).
- CMS API endpoints from `/api/docs/CMS/openapi.json` (all require Bearer token authentication):
  - **Departments**
    - `GET /api/cms/company-departments` → `CompanyDepartment[] | null` (`{ uuid, name, description, company_uuid, company? }`). Used to populate the required `department_uuid` dropdown on module forms with the company's existing departments.
  - **Modules**
    - `GET /api/cms/modules` → `Module[] | null`
    - `GET /api/cms/modules/{id}` → `Module` (`{ uuid, department_uuid, department?, title, description, estimated_study_time, certificate_enabled }`)
    - `POST /api/cms/modules` → body `ModuleInput`, returns `201 Created` (`Module`)
      - `department_uuid` (`string`, UUID, **required**)
      - `title` (`string | null`, max 255 chars)
      - `description` (`string | null`)
      - `estimated_study_time` (`integer | null`, min `0`)
      - `certificate_enabled` (`boolean`, default `false`)
    - `PUT /api/cms/modules/{id}` → body `ModuleUpdateInput`, returns `200 OK` (`Module`)
      - Same fields as `ModuleInput`, plus `issue_existing_certificates` (`boolean`, default `false` — when `certificate_enabled` is `true`, also issues certificates to users who already completed every case in the module)
    - `DELETE /api/cms/modules/{id}` → returns `204 No Content` (soft delete; labeled `Archiveren` on `/cms/modules`)
  - **Cases (and Final Tests)**
    - `GET /api/cms/cases` → `Case[] | null`
    - `GET /api/cms/cases/{id}` → `Case` (`{ uuid, module_uuid, name, description, type, background_text, estimated_study_time, start_question_uuid, sort_index }`)
    - `POST /api/cms/cases` → body `CaseInput`, returns `201 Created` (`Case`) — used both when creating a new case and when saving a `Concept` copy of a `Gepubliceerd` case
      - `module_uuid` (`string`, UUID, **required**)
      - `type` (`"CASE" | "TEST"`, **required**)
      - `sort_index` (`integer`, **required**)
      - `name` (`string | null`, max 255 chars)
      - `description` (`string | null`)
      - `background_text` (`string | null`)
      - `estimated_study_time` (`integer | null`, min `0`)
      - `start_question_uuid` (`string | null`, UUID; sent as `null` when creating a new case or a new `Concept` copy)
    - `PUT /api/cms/cases/{id}` → body `CaseInput`, returns `200 OK` (`Case`) — used when updating an existing `Concept` case in place
    - `DELETE /api/cms/cases/{id}` → returns `204 No Content`
  - Error responses follow `ErrorModel` (`401`, `403`, `404`, `409`, `422`, `500`).
- Permission checks reuse `AuthContext` and `src/services/authService.ts`:
  - Module write access: `hasModuleWriteAccess(user)` (`general_admin`, `company_admin`, or `{ resource: 'MODULES', access: 'WRITE' }`).
  - Case write access: `hasCaseWriteAccess(user)` (`general_admin`, `company_admin`, or `{ resource: 'CASES', access: 'WRITE' }`).

## Constraints

- Dedicated full-width CMS pages under the shared `AppHeader` (`variant="cms"`, `activeSection="module"`), matching the calm single-column layout and white rounded card styling (`--color-surface-card`, `--color-border-default`, `16px` radius) of `/cms/modules` and `/cms/modules/:id`.
- Routes:
  - `/cms/modules/nieuw` — Create module page
  - `/cms/modules/:id/bewerken` — Edit module page
  - `/cms/modules/:id/cases/new` — Create case / final test page (supports optional `?type=TEST`)
  - `/cms/modules/:id/cases/:caseId/edit` — Edit case / final test page (updates `Concept` in place, or creates a new `Concept` copy when opened from a `Gepubliceerd` case)
- All API calls live in `src/services/moduleService.ts` and `src/services/cmsCasesService.ts` (and a small department helper if needed) via `apiRequest` with the current Bearer token — no `fetch()` inside UI components.
- All user-facing text (headings, labels, helper texts, validation errors, API errors, status banners, confirmation dialogs) is in short, literal **Dutch**.
- All interactive targets (inputs, selects, checkboxes/labels, buttons, back links) are at least 40px tall.
- Responsive across desktop and mobile viewports (`900px` breakpoint) with no horizontal overflow or layout jumps.
- Reuse existing components (`AppHeader`, `FormField`, `PrimaryButton`, `DeleteModuleDialog`, `CmsArchiveDialog`) and CSS tokens in `src/styles/global.css` and `src/theme/tokens.ts`.
- No new dependencies.

## Requirements

### Route guards & access control

- Register `/cms/modules/nieuw`, `/cms/modules/:id/bewerken`, `/cms/modules/:id/cases/new`, and `/cms/modules/:id/cases/:caseId/edit` in `src/App.tsx`:
  - Unauthenticated users redirect to `/login` (or `/login/2fa` when a 2FA challenge is pending).
  - Authenticated users without CMS access redirect to `/menu`.
  - CMS users without `hasModuleWriteAccess(user)` visiting `/cms/modules/nieuw` or `/cms/modules/:id/bewerken` redirect to `/cms/modules`.
  - CMS users without `hasCaseWriteAccess(user)` visiting `/cms/modules/:id/cases/new` or `/cms/modules/:id/cases/:caseId/edit` redirect to `/cms/modules/:id`.

### Module create page (`/cms/modules/nieuw`)

- Render `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`, standard CMS nav callbacks).
- Show a `Terug naar modules` back link/button and `<h1>` heading `"Module toevoegen"` above one white rounded form card.
- Load available departments from `GET /api/cms/company-departments` on mount:
  - Show a single calm loading state (`role="status"`) while fetching departments.
  - If `GET /api/cms/company-departments` fails with `403` (user has `MODULES: WRITE` without `DEPARTMENTS: READ`), fall back to unique departments extracted from `GET /api/cms/modules`.
  - If loading fails for another reason, show an error alert (`role="alert"`) with an `Opnieuw proberen` button.
  - If zero departments are available, show a calm literal message (`"Er zijn geen afdelingen beschikbaar om een module aan te koppelen."`) and disable form submission.
- Form fields matching `ModuleInput`:
  - **Titel** (`title`, text input, required in UI, max 255 chars, placeholder `"Bijvoorbeeld: Inwerken kraamafdeling"`).
  - **Afdeling** (`department_uuid`, `<select>` dropdown, always rendered, required): lists the company's existing departments from `GET /api/cms/company-departments` (`department.name` or `"Naamloze afdeling"`). Automatically pre-selects the department when only one department exists.
  - **Beschrijving** (`description`, optional `<textarea>`): trimmed string, sent as `null` when empty.
  - **Geschatte studietijd (minuten)** (`estimated_study_time`, optional numeric input, `min="0"`, `step="1"`, `inputMode="numeric"`): integer `>= 0`, sent as `null` when empty.
  - **Certificaat inschakelen** (`certificate_enabled`, checkbox, default unchecked/`false`): literal helper text `"Verpleegkundigen ontvangen een certificaat per e-mail zodra alle casussen van deze module zijn afgerond."`.
- Client-side validation on submit (clear field-level `role="alert"` messages, no native browser popups with `noValidate`):
  - Empty/whitespace title: `"Vul een titel in."`
  - Title > 255 chars: `"Een titel mag maximaal 255 tekens bevatten."`
  - Missing department: `"Kies een afdeling."`
  - Invalid estimated study time (non-integer or `< 0`): `"Vul een geheel getal van 0 of hoger in."`
- Actions at bottom of card (both ≥40px tall) and top `Terug naar modules` button:
  - `Annuleren` (outlined button) and `Terug naar modules`: return immediately to `/cms/modules` when untouched. If the user has entered unsaved changes, open an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`) titled `"Niet-opgeslagen wijzigingen"` with `"Blijven"` (focused by default) and `"Wijzigingen verwerpen"` before discarding input.
  - `Module opslaan` (primary submit button): disables controls and shows `"Opslaan..."` while `POST /api/cms/modules` is in flight.
- On `201 Created`: navigate directly to `/cms/modules` showing the refreshed module list (no `"toegevoegd"` banner needed).
- On API error: stay on the page with all entered values preserved and display a literal Dutch error alert (`role="alert"`).

### Module edit page (`/cms/modules/:id/bewerken`)

- Render `AppHeader` (`variant="cms"`, `title="Modules"`, `activeSection="module"`).
- Show a `Terug naar modules` back link/button and `<h1>` heading `"Module bewerken"` above one white rounded form card.
- Load the module (`GET /api/cms/modules/{id}`) and available departments (`GET /api/cms/company-departments`, falling back to the loaded module's own `department` if `403` occurs) in parallel:
  - Show a single calm loading state (`role="status"`) while fetching.
  - On `404`, show `"Deze module kon niet worden gevonden."` with a `Terug naar modules` button navigating to `/cms/modules`.
  - On any other error, show an error alert (`role="alert"`) with an `Opnieuw proberen` button.
- Prefill all fields from the loaded `Module` (`title`, `department_uuid`, `description`, `estimated_study_time`, `certificate_enabled`).
- Include the update-specific `ModuleUpdateInput` option:
  - **Certificaat ook uitreiken aan al afgeronde verpleegkundigen** (`issue_existing_certificates`, checkbox, default unchecked/`false`): shown only when `certificate_enabled` is checked; hidden and sent as `false` whenever `certificate_enabled` is unchecked.
- Reuse the exact same client-side validation rules and field-level error alerts as the create page.
- Actions at bottom of card and top `Terug naar modules` button:
  - `Annuleren` and `Terug naar modules`: return immediately to `/cms/modules` when untouched, or open the `"Niet-opgeslagen wijzigingen"` confirmation dialog (`"Blijven"` / `"Wijzigingen verwerpen"`) when the form has unsaved edits.
  - `Wijzigingen opslaan`: disables controls and shows `"Opslaan..."` while `PUT /api/cms/modules/{id}` is in flight.
- On `200 OK`: navigate directly to `/cms/modules` showing the updated module list.
- On API error: stay on the page with all edited values preserved and display a literal Dutch error alert (`role="alert"`).

### Module overview (`/cms/modules`) updates

- Preserve Spec 19 behavior (list view, search, row navigation to `/cms/modules/:id`, write-permission gating, and confirmation before calling `DELETE /api/cms/modules/{id}`).
- Update the module archive action and confirmation dialog wording from `Verwijderen` to `Archiveren` (matching soft-delete semantics and `/cms/modules/:id`):
  - Row button label: `Archiveren` (outlined secondary button, placed next to `Bewerk` and `›`).
  - Dialog heading: `"Module archiveren"`; body: `"Weet je zeker dat je de module '<naam>' wilt archiveren?"`; helper text: `"De module wordt gearchiveerd en is daarna niet meer zichtbaar in het overzicht."`; confirm button: `"Archiveren"` / `"Archiveren..."`; error message: `"De module kon niet worden gearchiveerd. Probeer het opnieuw."`.
- Show a calm neutral status banner (`role="status"`) after archiving a module (`Module "<title>" is gearchiveerd.`). Do not show a `"toegevoegd"` banner after creating a module.

### Case create page (`/cms/modules/:id/cases/new`)

- Render `AppHeader` (`variant="cms"`, `title="Module - <module title>"` with single-line ellipsis truncation, falling back to `"Module"` while loading, `activeSection="module"`).
- Show a `Terug naar module` back link/button and `<h1>` heading matching the selected type (`"Casus toevoegen"` for `CASE`, `"Eindtoets toevoegen"` for `TEST`) above one white rounded form card.
- Load module metadata (`GET /api/cms/modules/{id}`) and existing cases (`GET /api/cms/cases`) in parallel on mount:
  - Show a single calm loading state (`role="status"`) while fetching.
  - On `404` for the module, show `"Deze module kon niet worden gevonden."` with a `Terug naar modules` button (`/cms/modules`).
  - On other errors, show an error alert (`role="alert"`) with an `Opnieuw proberen` button.
- Compute the default `sort_index` automatically from the module's existing cases (`max(sort_index) + 1`, or `0` when the module has no cases yet) so the admin does not have to manually calculate ordering.
- Form fields matching `CaseInput`:
  - **Naam** (`name`, text input, required in UI, max 255 chars, placeholder `"Bijvoorbeeld: Haemorrhagia postpartum"`).
  - **Type** (`type`, `<select>` dropdown with options `Casus` (`CASE`) and `Eindtoets` (`TEST`)): pre-selected to `TEST` when `?type=TEST` is present in the URL, otherwise `CASE`, and switchable by the admin.
  - **Beschrijving** (`description`, optional `<textarea>`): trimmed string, sent as `null` when empty.
  - **Achtergrondtekst** (`background_text`, optional `<textarea>`): patient/situation context, trimmed string, sent as `null` when empty.
  - **Geschatte studietijd (minuten)** (`estimated_study_time`, optional numeric input, `min="0"`, `step="1"`, `inputMode="numeric"`): integer `>= 0`, sent as `null` when empty.
- Send `module_uuid` from the route `:id`, the computed integer `sort_index`, and `start_question_uuid: null` (do not send unsupported extra fields, as `CaseInput` has `additionalProperties: false`).
- New cases start with status **`Concept`** (`draft`), never `Gepubliceerd`:
  - When the backend supplies an explicit `status` / `publish_status` (`DRAFT` / `CONCEPT`), map it to `Concept`.
  - While the current `Case` schema omits a `status` field, treat any case whose `start_question_uuid === null` (no questions attached yet, including every newly created case) as `Concept` in `resolveCmsItemStatus` so newly added cases appear under `Concept` both immediately and after reload.
- Client-side validation on submit:
  - Empty/whitespace name: `"Vul een naam in."`
  - Name > 255 chars: `"Een naam mag maximaal 255 tekens bevatten."`
  - Invalid estimated study time (non-integer or `< 0`): `"Vul een geheel getal van 0 of hoger in."`
- Actions at bottom of card (both ≥40px tall) and top `Terug naar module` button:
  - `Annuleren` and `Terug naar module`: return immediately to `/cms/modules/:id` (with `?tab=eindtoets` if started from the `Eindtoets` tab) when untouched, or open the `"Niet-opgeslagen wijzigingen"` confirmation dialog (`"Blijven"` / `"Wijzigingen verwerpen"`) when the user has unsaved input.
  - `Casus opslaan` (or `Eindtoets opslaan` when `type === 'TEST'`): disables controls and shows `"Opslaan..."` while `POST /api/cms/cases` is in flight.
- On `201 Created`: navigate directly back to `/cms/modules/:id?status=concept` (or `/cms/modules/:id?tab=eindtoets&status=concept` when `type === 'TEST'`) so the newly created item is immediately visible under `Concept` (no `"toegevoegd"` banner needed).
- On API error: stay on the page with all entered values preserved and display a literal Dutch error alert (`role="alert"`).

### Case edit page (`/cms/modules/:id/cases/:caseId/edit`)

- Render `AppHeader` (`variant="cms"`, `title="Module - <module title>"` with single-line ellipsis truncation, falling back to `"Module"` while loading, `activeSection="module"`).
- Show a `Terug naar module` back button and `<h1>` heading matching the case type (`"Casus bewerken"` for `CASE`, `"Eindtoets bewerken"` for `TEST`) above one white rounded form card.
- Load module metadata (`GET /api/cms/modules/{id}`), the target case (`GET /api/cms/cases/{caseId}`), and existing module cases (`GET /api/cms/cases`, used to compute `nextSortIndex` when saving a concept copy of a published case) in parallel on mount:
  - Show a single calm loading state (`role="status"`) while fetching.
  - On `404` (or if `caseData.module_uuid !== id`), show `"Deze casus kon niet worden gevonden."` with a `Terug naar module` button (`/cms/modules/:id`).
  - On any other error, show an error alert (`role="alert"`) with an `Opnieuw proberen` button.
- Guard against editing archived cases:
  - If the loaded case resolves to `archived` (`Gearchiveerd`), do not render editable fields; show a calm literal notice `"Gearchiveerde casussen kunnen niet worden bewerkt."` with a `Terug naar module` button (`/cms/modules/:id?status=gearchiveerd`).
- Prefill all form fields from the loaded `Case` (`name`, `type`, `description`, `background_text`, `estimated_study_time`) and reuse the exact same client-side validation rules and field-level error alerts as the case create page.
- Behavior based on the loaded case's status:
  - **Editing a `Concept` case (`status === 'draft'`):**
    - Submit button label: `"Wijzigingen opslaan"` (`"Opslaan..."` while pending).
    - Submitting calls `PUT /api/cms/cases/{caseId}` with the updated `CaseInput` (preserving `module_uuid`, `sort_index`, and `start_question_uuid` from the loaded case).
    - On `200 OK`: navigate back to `/cms/modules/:id?status=concept` (or `/cms/modules/:id?tab=eindtoets&status=concept` when `type === 'TEST'`).
  - **Editing a `Gepubliceerd` case (`status === 'published'`):**
    - Display a calm literal info notice inside the top of the card (`role="status"` / `.alert-info`): `"Deze casus is gepubliceerd. Bij het opslaan wordt een kopie als concept aangemaakt; de gepubliceerde casus blijft ongewijzigd."`
    - Submit button label: `"Opslaan als concept"` (`"Opslaan..."` while pending).
    - Submitting calls **`POST /api/cms/cases`** (never `PUT /api/cms/cases/{caseId}`) with the form values, `module_uuid: id`, auto-computed `nextSortIndex`, and `start_question_uuid: null` so the original published case remains untouched and the new copy is created with status `Concept`.
    - On `201 Created`: navigate directly to `/cms/modules/:id?status=concept` (or `/cms/modules/:id?tab=eindtoets&status=concept` when `type === 'TEST'`) where the new concept copy is immediately visible (no `"toegevoegd"` banner needed).
- Actions at bottom of card (both ≥40px tall) and top `Terug naar module` button:
  - `Annuleren` and `Terug naar module`: return immediately to `/cms/modules/:id` (preserving `?tab=eindtoets` for `TEST` and `?status=concept` if opened from a concept) when untouched, or open the `"Niet-opgeslagen wijzigingen"` confirmation dialog (`"Blijven"` / `"Wijzigingen verwerpen"`) when the form has unsaved edits.
- On API error: stay on the page with all edited values preserved and display a literal Dutch error alert (`role="alert"`).

### Module cases list (`/cms/modules/:id`) updates

- Replace the two row edit buttons (`Bewerk Inhoud` and `Bewerk Gegevens`) in `CmsModuleItemRow` with **one** normal orange primary button labeled **`Bewerk`** (`data-testid="cms-item-edit-${item.uuid}"`), placed next to `Archiveren` (or disabled `Gearchiveerd`) and the decorative `›` chevron so the row structure matches `/cms/modules` (`Bewerk` + `Archiveren` + `›`).
- Archived items (`status === 'archived'`) cannot be modified: render the `Bewerk` button `disabled` on archived rows (keeping the button slot intact so row layout stays still) and ignore edit clicks for archived items.
- Clicking `Bewerk` on active (`Gepubliceerd` / `Concept`) cases or final tests navigates to `/cms/modules/:id/cases/:caseId/edit` (on the `Theorie` tab, `Bewerk` remains a no-op since theory CRUD is out of scope).
- Preserve all Spec 20 behavior for tabs (`Casussen`, `Theorie`, `Eindtoets`), status filters (`Gepubliceerd`, `Concept`, `Gearchiveerd`), search, stretched-link row preview, write-permission gating, and archiving (`CmsArchiveDialog` + `DELETE /api/cms/cases/{id}` / `DELETE /api/cms/theories/{id}`).
- Keep `?tab=` and `?status=` query params synchronized when returning from case create/edit pages.

### ADHD/autism check

- **Small first step:** Each form opens on one focused white card with obvious defaults prefilled (single department pre-selected in the dropdown, `type` prefilled from the active tab, `sort_index` calculated automatically, `certificate_enabled` defaulted to off).
- **No surprises:** When editing a published case, an upfront literal notice explains that saving creates a `Concept` copy without altering the published case; cancelling never creates a stray copy; no animations, sounds, or automatic field jumps.
- **Still layout:** Consistent two-button row actions (`Bewerk` + `Archiveren`) across both `/cms/modules` and `/cms/modules/:id` (with `Bewerk` disabled rather than removed on archived items), and inline validation messages never shift the header or page shell.
- **Big targets:** Every input, select, checkbox row, back link, dialog action, and submit/cancel button is at least 40px tall.
- **Literal text & no guilt:** Short, concrete Dutch labels (`Archiveren` for soft-deletes, `"Opslaan als concept"` for published copies, literal field labels) and neutral error messages (e.g., `"Vul een titel in."`) with no blame wording.
- **Safe data:** Published cases are never overwritten when edited (a `Concept` copy is created on save instead); archived cases cannot be edited; destructive archive actions and discarding unsaved form changes always require explicit confirmation; failed API saves keep every entered field intact.

## Acceptance Criteria

- [ ] Navigating to `/cms/modules/nieuw` as a user with module write access renders the `Module toevoegen` form page with an `Afdeling` dropdown populated from `GET /api/cms/company-departments`; read-only CMS users redirect to `/cms/modules`, nurses to `/menu`, and unauthenticated users to `/login`.
- [ ] Submitting a valid new module calls `POST /api/cms/modules` with `department_uuid`, `title`, `description`, `estimated_study_time`, and `certificate_enabled`, then returns directly to `/cms/modules` displaying the new module (with no `"toegevoegd"` banner).
- [ ] Navigating to `/cms/modules/:id/bewerken` loads the module via `GET /api/cms/modules/{id}` and departments via `GET /api/cms/company-departments` (with graceful `403` fallback), prefills all fields, and shows `issue_existing_certificates` only when `certificate_enabled` is enabled.
- [ ] Submitting valid edits calls `PUT /api/cms/modules/{id}` and returns to `/cms/modules`; `404` and other load errors render dedicated Dutch states with `Terug naar modules` or `Opnieuw proberen`.
- [ ] On `/cms/modules`, each module row shows `Archiveren` (replacing `Verwijderen`); clicking `Archiveren` opens the confirmation dialog (`Module archiveren`), calls `DELETE /api/cms/modules/{id}`, removes the module from the active list, and shows a neutral confirmation banner (`Module "<title>" is gearchiveerd.`).
- [ ] Navigating to `/cms/modules/:id/cases/new` (or `?type=TEST`) as a user with case write access renders the `Casus toevoegen` / `Eindtoets toevoegen` form page; read-only CMS users redirect to `/cms/modules/:id`.
- [ ] Submitting a valid new case calls `POST /api/cms/cases` with `module_uuid`, `type`, computed `sort_index`, `name`, `description`, `background_text`, `estimated_study_time`, and `start_question_uuid: null`, then returns directly to `/cms/modules/:id?status=concept` (plus `&tab=eindtoets` for `TEST`) showing the newly created case under `Concept` (not `Gepubliceerd`, and with no `"toegevoegd"` banner).
- [ ] Navigating to `/cms/modules/:id/cases/:caseId/edit` as a user with case write access loads the case and module metadata; read-only CMS users redirect to `/cms/modules/:id`; `404` shows `"Deze casus kon niet worden gevonden."` with `Terug naar module`.
- [ ] Editing a `Concept` case calls `PUT /api/cms/cases/{caseId}` and updates the concept in place, then returns to `/cms/modules/:id?status=concept`.
- [ ] Clicking `Bewerk` on a `Gepubliceerd` case opens `/cms/modules/:id/cases/:caseId/edit` with a clear notice and `"Opslaan als concept"` button; submitting calls `POST /api/cms/cases` (creating a new `Concept` copy with `start_question_uuid: null` and leaving the published case unchanged) and returns to `/cms/modules/:id?status=concept`; cancelling creates no copy.
- [ ] Opening `/cms/modules/:id/cases/:caseId/edit` for a `Gearchiveerd` case blocks editing with `"Gearchiveerde casussen kunnen niet worden bewerkt."`, and on `/cms/modules/:id` the `Bewerk` button is disabled on `Gearchiveerd` rows.
- [ ] Validation errors on module and case forms block submission, show literal Dutch inline alerts, and never clear entered values; API errors keep form values intact and show an error alert.
- [ ] Leaving a form via `Annuleren` or `Terug naar modules` / `Terug naar module` with unsaved changes opens the `"Niet-opgeslagen wijzigingen"` dialog (`"Blijven"` / `"Wijzigingen verwerpen"`); leaving an untouched form navigates back immediately.
- [ ] On `/cms/modules/:id`, `Bewerk Inhoud` and `Bewerk Gegevens` are replaced by a single normal orange `Bewerk` button navigating to `/cms/modules/:id/cases/:caseId/edit` for active cases/final tests and disabled on `Gearchiveerd` rows; `Archiveren` continues to open `CmsArchiveDialog`, call `DELETE /api/cms/cases/{id}`, and move the case to `Gearchiveerd`.
- [ ] All interactive targets on the new and updated screens are at least 40px tall, and desktop/mobile layouts render without horizontal overflow.
- [ ] Unit and component tests in `__tests__/` cover `moduleService`, `cmsCasesService` (`createCmsCase`, `updateCmsCase`, `getCmsCaseById`, `computeNextCaseSortIndex`, `resolveCmsItemStatus`), module create/edit screens, case create/edit screens (including published → concept copy and archived read-only guard), updated `CmsModulesScreen` (`Archiveren` wording), updated `CmsModuleItemRow` (single `Bewerk` button + archived disabled), route guards, validation, unsaved-changes confirmation, and error handling.

## Out of Scope

- Building the interactive case-step / question-branching flow editor (editing questions, answer options, or glossary terms — separate future feature; `start_question_uuid` is not editable in this form).
- Publishing a `Concept` case or changing a case's status directly to `Gepubliceerd`.
- Adding, editing, or changing the `+ Theorie toevoegen` / theory edit flow on the `Theorie` tab (`POST /api/cms/theories`, `PUT /api/cms/theories/{id}`).
- Viewing or restoring archived modules (archived modules list / unarchive flow).
- Restoring/unarchiving archived cases.
- Drag-and-drop reordering of cases (`sort_index` is calculated automatically on creation/copy).
- Managing company departments (`POST/PUT/DELETE /api/cms/company-departments`).
