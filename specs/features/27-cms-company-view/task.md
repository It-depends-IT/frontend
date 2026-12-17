# CMS company view — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Non-`general_admin` users must never view another company's UUID (redirect to `/cms/companies/${user.company_uuid}` or `/cms`).
- Show `← Terug naar organisaties` only for `general_admin`.
- Do not render create, edit, or delete buttons on `/cms/companies/:id`.
- Filter `GET /api/cms/company-brandings` and `GET /api/cms/course-reminder-settings` client-side by `company_uuid === id` (backend does not accept a query param on those endpoints).
- Do not add animations, sounds, or automatic navigation.

## Services & pure helpers

- [x] Extend `src/services/cmsCompaniesService.ts` with `CmsCompanyAssetDto`, `CmsCompanyBrandingDto`, `CmsCourseReminderSettingDto`, `getCmsCompanyById`, `getCmsCompanyBrandings`, and `getCmsCourseReminderSettings` (normalizing `null` lists to `[]`).
- [x] Extend `src/services/cmsRolesService.ts` with `getCmsCompanyRoles(companyId, token?)` calling `GET /api/auth/companies/{companyId}/roles` (normalizing `null` to `[]`).
- [x] Extend `src/utils/cmsCompanies.ts` with `CompanyDetailTab`, `parseCompanyDetailTabParam`, `filterCmsDepartments`, `findCompanyBranding`, `findCompanyReminderSetting`, and `formatReminderSendHour`.
- [x] Extend `src/utils/cmsUsers.ts` with `countUsersByStatus(users)`.

## Company detail tab components & styles

- [x] Create `src/components/CmsCompanyDepartmentsTab.tsx` rendering search (`Zoek afdeling...`), white bordered cards reusing `.cms-entity-card*` (name fallback `"Naamloze afdeling"`, optional description, vertical divider + conditional `"Bekijk accounts"` orange link to `/cms/users?company={id}&department={dept.uuid}`), empty states (`"Zoekopdracht wissen"`), and per-tab error retry.
- [x] Create `src/components/CmsCompanyAccountsTab.tsx` rendering status summary counts (`Totaal`, `Actief`, `Inwerken`, `Verlengd`, `Inactief`), `"Alle accounts bekijken"` link (`/cms/users?company={id}`), search (`Zoek account...`), reused `CmsUserCard` list (`Ga Naar Profiel` → `/cms/users/:userId`), empty states, and per-tab error retry.
- [x] Create `src/components/CmsCompanySettingsTab.tsx` rendering permission-gated `Huisstijl` (logo preview via `logo_asset.url` or text fallback, primary/secondary color swatches + hex codes, unconfigured state) and `Herinneringen` (`Ingeschakeld`/`Uitgeschakeld`, send hour, inactivity days, interval days, max reminders, unconfigured state) white bordered cards with independent error retry.
- [x] Add minimal `.cms-branding-*` and `.cms-summary-counts` styles in `src/styles/global.css` (logo preview frame, color swatches, 2-card settings grid collapsing cleanly at `<= 900px`).

## Company detail screen & routing

- [x] Create `src/screens/CmsCompanyDetailScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Organisatie - <company name>"` with ellipsis truncation, `activeSection="companies"`, wired with `getCmsCompaniesNavProps(user, navigate)`) and conditional `← Terug naar organisaties` link (`general_admin` only).
- [x] Load `getCmsCompanyById` with race-safe cancellation; render `"Organisatie laden"`, `404` (`"Deze organisatie kon niet worden gevonden."`), `403` (`"Je hebt geen toegang tot deze organisatie."`), and generic error with `"Opnieuw proberen"`.
- [x] Render the open organization header block (`<h1>` name fallback `"Naamloze organisatie"`, `E-maildomein:` with registration note or `"Geen e-maildomein ingesteld"`, optional `Beschrijving:`, and `Aangemaakt op:` in `dd-mm-yyyy`).
- [x] Render only tabs permitted by user permissions (`Afdelingen`, `Accounts`, `Rollen` reusing `CmsRolesList`, `Huisstijl & herinneringen`), synced with `?tab=`, fetching permitted tab endpoints in parallel with independent `403`/error retry handling.
- [x] Register `/cms/companies/:id` in `src/App.tsx` with `GuardedCmsCompanyDetailRoute` enforcing multi-tenant company access (`general_admin` any ID, `company_admin`/permitted CMS users own `company_uuid` only, others redirected to `/cms`, nurses to `/menu`, unauthenticated to `/login` or `/login/2fa`).

## Tests

- [x] Extend `__tests__/cmsCompaniesService.test.ts` to cover `getCmsCompanyById`, `getCmsCompanyBrandings`, `getCmsCourseReminderSettings`, `getCmsCompanyRoles`, client-side branding/reminder lookup helpers, `filterCmsDepartments`, and `countUsersByStatus`.
- [x] Create `__tests__/CmsCompanyDetailScreen.test.tsx` covering multi-tenant RBAC route guards (`general_admin`, `company_admin` own vs. other UUID redirect, granular permissions, no-access CMS user, nurse, unauthenticated), `404`/`403`/error retry, open header block, all 4 tabs (`Afdelingen`, `Accounts` with `CmsUserCard`, `Rollen` with `CmsRolesList`, `Huisstijl & herinneringen` with logo URL vs. fallback & unconfigured states), `?tab=` sync, and per-tab error isolation (cleaning up mocks after each test).

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Confirm code follows React & TypeScript best practices and `AGENTS.md` conventions (layer separation, reuse without duplication, race-safe async `useEffect`, no unsafe `as` casts, concise English comments).
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify ADHD/autism & multi-tenant rules: concise open header + one active tab at a time, no animations/sounds/auto-navigation, still layout across tab/search changes, all interactive targets `>= 40px` (`48px` CTAs), literal calm Dutch labels, strict own-company enforcement for non-`general_admin`, and read-only safety.
