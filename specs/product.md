# Kraamafdeling Oefenen

Kraamafdeling Oefenen is a practice app for new nurses on the maternity ward (UMCG), designed with multi-organization support in mind so other hospitals can also use it in the future. Nurses work through realistic cases step by step: read the situation, make choices, receive feedback, and reflect on their approach. Admins and content managers get a separate CMS panel to manage modules, build branching cases, and publish them.

## Core action

Pick a case and practise it step by step

## Features (currently implemented)

1. **Login, registration, 2FA, passkeys, and account security** — Log in with email/password or a passkey (with Cloudflare Turnstile, optional TOTP two-factor authentication, and `__Host-session` HttpOnly cookie sessions), create a personal account using a work email address, open the forgot-password modal (UI-only), and manage 2FA, passkeys, and active sessions at `/instellingen`
2. [App header](./features/13-app-header/spec.md) — Shared header bar with `nurse` and `cms` variants, clickable brand title, CMS section links (`Modules`, `Accounts`), settings/help actions, and immediate logout
3. **Main menu, module selection, and case overview** — Choose an activity after login, pick a module available to your department, browse/filter/search cases by progress status, and resume a started case
4. **Case practice** — Walk through a case step by step: introduction, background with glossary (`Begrippenlijst`), questions with feedback, case review modal, interrupt confirmation, reflection/completion screen, and live case reset (`POST .../reset`) to retry completed cases
5. [Admin: dashboard](./features/12-admin-dashboard/spec.md) — CMS home page showing counts of published (`Gepubliceerd`), draft (`Concept`), and archived (`Gearchiveerd`) cases, plus up to five recently modified cases and theories
6. [Admin: module management](./features/19-cms-module-list-view/spec.md) ([CRUD](./features/22-module-and-case-crud/spec.md)) — Browse, search, create, edit, and archive learning modules per department
7. [Admin: module case list and creation](./features/20-cms-case-list/spec.md) ([CRUD](./features/22-module-and-case-crud/spec.md)) — View, filter by status, search, create, and archive cases (`Casussen`), theory items (`Theorie`), and final tests (`Eindtoets`) inside a module
8. [Admin: modular case flowchart editor](./features/21-cms-modular-case-editor/spec.md) — View and edit a case's step flow (`Introductie`, `Situatie`, `Vraag`, `Beslismoment`, `Meerkeuzevraag`, `Casus Afgerond`, `Casus Beëindigd`), edit metadata and publish status, and clone published cases into new draft versions
9. [Admin: case step WYSIWYG editors](./features/23-case-wysiwyg-editor/spec.md) — Edit rich-text content, answer options, clinical feedback, and uploaded images for each step in a case

## Not yet implemented (missing / planned features)

- **Admin: accounts, roles, and nurse progress** — Account overview, user/role management, and per-nurse case progress (`Nog niet gestart`, `Gestart`, `Afgerond`). `/cms/users` currently renders a placeholder screen (`CmsScreen`).
- **Companies (hospitals) and departments management** — Multi-organization management so different hospitals/companies can be onboarded and managed (companies, allowed email domains, and departments). Users and departments are already scoped by `company_uuid` in the API model, and the module form reads existing departments, but there is no UI to manage companies or departments yet.
- **Reading settings and Help screen** — Larger text (`Standaard` / `Grotere tekst`), high contrast (`Uit` / `Aan` with a contrast logo), and the `"Zo werkt deze keuzeroute"` help screen. `/instellingen` currently hosts account security (2FA, passkeys, active sessions), while reading settings and the header `Help` screen are still planned.
- **Theory and final exams (`Theorie bekijken` and `Eindtoets`)** — Learner flows for reading theory and completing final tests (buttons on `/menu` show placeholder notices), plus CMS create/edit screens for theory content.
- **Password recovery backend integration** — The `"Wachtwoord vergeten?"` modal validates the email address and shows a confirmation notice on the client, but is not yet connected to a backend reset endpoint.
- **CMS glossary (`Begrippenlijst`) editing** — Learners can view glossary terms during case practice, but adding or editing terms in the CMS is not built yet.
- **Learner `Inwerken` / `Verdieping` category filters** — Category selection exists in the CMS case details modal, while the learner case overview currently filters by progress status rather than `Inwerken` / `Verdieping`.

### Feature notes

**1. Login, registration, 2FA, passkeys, and account security**
- Login (`/login`) with email/password or passkey login (Cloudflare Turnstile check on login and passkey flows), link `"Wachtwoord vergeten?"` (opens a client-only modal), and link to register
- Session authentication uses the `__Host-session` HttpOnly cookie (`credentials: 'include'`), restored on load via `GET /api/auth/me`
- Optional TOTP 2FA verification screen (`/login/2fa`) for accounts with 2FA enabled (6-digit authenticator code + Turnstile)
- Account security screen (`/instellingen`, aliased at `/leesinstellingen`): enable/disable TOTP 2FA with QR code, register/rename/remove passkeys, and view/revoke active sessions
- Registration (`/register`): first name, last name, work email address (validated against configured company domains by the backend), password, confirm password, plus onboarding/privacy bullet points
- Single login screen for all users; after authentication, users with `general_admin`, `company_admin`, or CMS `permissions` go to `/cms`, while nurses go to `/menu`

**2. App header**
- Shared `AppHeader` component with explicit `"nurse"` and `"cms"` variants
- Nurse header: clickable UMCG brand/title (navigates to `/menu`), `Help`, `Instellingen`, and immediate `Uitloggen`
- CMS header: clickable UMCG brand/title (navigates to `/cms`), center navigation (`Modules` and `Accounts` with active highlight), `Instellingen`, and immediate `Uitloggen`

**3. Main menu, module selection, and case overview**
- Main menu (`/menu`): `"Welkom terug <name>!"` with `"Oefenen met een casus"` (primary, opens `/modules`), plus placeholder buttons `"Theorie bekijken"` and `"Eindtoets"`. Users with CMS access also see `"← Terug naar CMS"`
- Module selection (`/modules`): lists available modules for the nurse's department (`GET /api/courses/modules`)
- Case overview (`/modules/:moduleId`): shows published `CASE` items for the selected module
- `"Verder met: …"` banner with a `Hervatten` button when a case is in progress (`DOING` / `EXTENDED`)
- Progress-status filters (`Alle`, `Nog niet gestart`, `Gestart`, `Afgerond`) with counts, search by case title or description, and pagination (6 cards per page)
- Each card displays badge (`Oefencasus`), status (`Nog niet gestart`, `Gestart`, `Afgerond`, or `Opnieuw proberen`), title, description preview, estimated time, and action button (`Start casus`, `Hervatten`, `Opnieuw oefenen`, or `Bekijk afronding`)

**4. Case practice**
- Phases (`/modules/:moduleId/cases/:caseId`): introduction, background with `Begrippenlijst` (glossary terms), interactive questions (`MULTIPLE_CHOICE`, `TRUE_FALSE`, `IMAGE`), and completion/reflection
- Resuming an in-progress case (`DOING` / `EXTENDED`) jumps directly to the current question; opening a `COMPLETED` case shows the completion screen
- `"Controleer antwoord"` submits the chosen option and shows feedback/explanation (advance to next step, complete case, or retry after an incorrect/ending choice)
- `"Casus teruglezen"` opens a modal with the full case background and glossary terms
- `"Onderbreken"` opens a confirmation modal to continue practising or return to the overview with progress saved
- Completion screen: `"Afgerond is niet hetzelfde als bekwaam"` notice, `"Wat neem je mee?"` reflection questions, `"Casus teruglezen"`, and `"Naar overzicht"`
- Answers stay private; supervisors should only see progress status once the accounts/progress feature is built

**5. Admin: dashboard**
- CMS home page (`/cms`): `"Welkom <name>"` greeting, counts of `CASE` items grouped as `Gepubliceerd`, `Concept`, and `Gearchiveerd`, and a `"Recent Gewijzigd"` list (up to 5 recent cases and theories with `Vandaag`, `Gisteren`, `dd-mm-yyyy`, or `Datum onbekend`)
- Unified loading state and error state with `Retry`

**6. Admin: module management**
- Module list (`/cms/modules`): full-width grouped list of modules with search (`Zoek module...`), department labels when modules span multiple departments, row click to open `/cms/modules/:id`, and write-gated `Bewerk` and `Archiveren` actions (with confirmation dialog)
- Module create/edit forms (`/cms/modules/nieuw`, `/cms/modules/:id/bewerken`): title, department selector, description, estimated study time, certificate toggle (and `issue_existing_certificates` on edit), plus unsaved-changes confirmation

**7. Admin: module case list and creation**
- Module detail screen (`/cms/modules/:id`): tabs `Casussen` (`CASE`), `Theorie`, and `Eindtoets` (`TEST`); status filter (`Gepubliceerd`, `Concept`, `Gearchiveerd`); search; write-gated add buttons; and per-row `Bewerk` (for active cases/final tests) and `Archiveren` (soft-delete with confirmation dialog)
- Case/final-test creation form (`/cms/modules/:id/cases/new`, optional `?type=TEST`): name, type (`CASE` / `TEST`), description, background text, estimated study time, unsaved-changes confirmation; new items start as `Concept`

**8. Admin: modular case flowchart editor**
- Case editor (`/cms/modules/:id/cases/:caseId/edit`): fixed `Introductie` card plus interactive flowchart (desktop canvas and mobile list) starting from `Situatie` and connecting `Vraag`, `Beslismoment` (branching), `Meerkeuzevraag`, `Casus Afgerond`, and `Casus Beëindigd`
- `Gegevens bewerken` modal edits case title, category (`Inwerken` / `Verdieping`), estimated time, and one-way publish status (`Concept` → `Gepubliceerd`, gated by readiness checks)
- `Structuur bewerken` mode supports adding, inserting, branching, renaming, swapping, reattaching, unlinking, and deleting steps, undo (`Ctrl+Z`), local draft recovery, and readiness indicators
- Editing a `Gepubliceerd` case clones it into a new `Concept` version (`v2`, etc.) so the live version stays unchanged for nurses; `Gearchiveerd` cases are read-only

**9. Admin: case step WYSIWYG editors**
- Per-step editor (`/cms/modules/:id/cases/:caseId/edit/steps/:stepId`) opened by clicking any step card in view mode
- Tailored editors for all 7 step types: narrative (`Introductie`, `Situatie`, `Casus Afgerond`, `Casus Beëindigd`), `Vraag` (with optional images toggle), `Beslismoment` (4-level clinical assessment and per-choice feedback), and `Meerkeuzevraag`
- TipTap WYSIWYG editor (Bold, Italic, H2/H3, bullet/numbered lists, links, undo/redo) for long-text fields, plus image uploads via `POST /api/cms/assets` (PNG/JPG/WebP, max 5 MB)
- Previous/next step footer navigation, local draft recovery, unsaved-changes confirmation, and clone-to-concept flow when opening a published case

## Data

- **API**: REST API behind `VITE_API_URL` (`/` via Vite dev proxy in `.env.local` or same-origin `/api/...` in production) using `__Host-session` HttpOnly cookie authentication (`credentials: 'include'`) via `apiRequest` in `src/services/apiClient.ts`
- **Implemented endpoints used by the frontend**:
  - **Auth**: `POST /api/auth/login`, `POST /api/auth/login/2fa`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`, TOTP setup/verify/disable (`/api/auth/totp*`), passkey login/registration/management (`/api/auth/passkey*` with `X-Turnstile-Token`), active sessions (`GET/DELETE /api/auth/sessions`)
  - **Courses (learner)**: `GET /api/courses/modules`, `GET /api/courses/modules/{id}`, `GET /api/courses/modules/{id}/cases`, `GET /api/courses/modules/{id}/cases/{caseId}`, `GET /api/courses/modules/{id}/cases/{caseId}/terms`, `POST .../start`, `POST .../reset`, `GET .../questions/current`, `POST .../questions/{questionId}/submit`
  - **CMS (admin)**: `GET /api/cms/company-departments`, `GET/POST/PUT/DELETE /api/cms/modules`, `GET/POST/PUT/DELETE /api/cms/cases`, `GET/DELETE /api/cms/theories`, `GET/POST/PUT/DELETE /api/cms/questions`, `GET/POST/PUT/DELETE /api/cms/options`, `POST /api/cms/assets`
- **Live backend endpoints not yet wired in the frontend**: learner theory (`GET /api/courses/modules/{id}/theory`, `GET /api/courses/modules/{id}/theory/{theoryId}`), learner final exams (`type === 'TEST'` cases), and learner certificates (`GET /api/courses/certificates`, PDF download)
- **Not yet wired in the frontend**: password recovery, CMS user/role/progress management, company/hospital & department management, CMS theory CRUD, and CMS glossary term CRUD
- **Core entities**:
  - `company` & `company_department`: multi-organization / hospital scoping (`company_uuid`, `department_uuid`)
  - `user`: `uuid`, `name_first`, `name_last`, `email`, `status` (`ONBOARDING`, `ONBOARDING_EXTENDED`, `ACTIVE`, `INACTIVE`), `company_uuid`, `totp_enabled`, `general_admin`, `company_admin`, `permissions`
  - `module`: `uuid`, `department_uuid`, `title`, `description`, `estimated_study_time`, `certificate_enabled`
  - `case`: `uuid`, `module_uuid`, `type` (`CASE` or `TEST`), `name`, `description`, `background_text`, `estimated_study_time`, `sort_index`, `start_question_uuid` (plus optional/planned `status`, `category`, `version`, `updated_at`)
  - `theory`: `uuid`, `module_uuid`, `name`, `description`, `sort_index`
  - `question` & `option`: `question` (`uuid`, `case_uuid`, `description`, `type`: `MULTIPLE_CHOICE` | `TRUE_FALSE` | `IMAGE`, `option_sort_type`) and `option` (`uuid`, `question_uuid`, `text`, `image_uuid`, `is_correct`, `ends_case`, `next_question_uuid`, `explanation`, `sort_index`)
  - `term` & `asset`: case glossary terms (`term`, `description`) and uploaded image assets (`uuid`, `filename`, `mimetype`, `path`)
  - `user_case_progress`: `user_uuid`, `case_uuid`, `status` (`NOT_STARTED`, `DOING`, `COMPLETED`, `EXTENDED`, `FAILED`), `current_question_uuid`, `started_at`, `completed_at`, `deadline`. Only status is meant to be visible to a supervisor.

## Out of scope

Showing a nurse's answers to a supervisor (only started / finished is visible)
