# CMS companies list — Tasks

Source: [plan.md](./plan.md) | [spec.md](./spec.md)

Hard constraints:
- Only change or add files listed in `plan.md` under **Target structure**.
- Do not add any new npm dependencies.
- Keep `src/components/AppHeader.tsx` strictly prop-driven (no URL or role checks inside `AppHeader`) and preserve all existing `data-testid` attributes.
- Do not render create, edit, or delete buttons on `/cms/companies`, and do not add `/cms/companies/:id` or CRUD routes in `src/App.tsx`.
- Do not add animations, sounds, filter pills, or automatic navigation.

## `AppHeader` extension & shared nav helper

- [x] Extend `CmsHeaderSection` in `src/components/AppHeader.tsx` to `'module' | 'accounts' | 'companies'` and add optional `onCompaniesClick` and `companiesLabel` (default `'Organisaties'`) rendering `data-testid="cms-companies-button"` in order (`Modules`, `Accounts`, `Organisaties`) only when `onCompaniesClick` is passed.
- [x] Create `src/utils/cmsHeaderNav.ts` exporting `getCmsCompaniesNavProps(user, navigate)` (`Organisaties` → `/cms/companies` for `general_admin`, `Organisatie` → `/cms/companies/:company_uuid` for `company_admin` / company-permitted users, `{}` for others).
- [x] Wire `getCmsCompaniesNavProps(user, navigate)` into `DashboardScreen`, `CmsModulesScreen`, `CmsModuleFormScreen`, `CmsModuleCasesScreen`, `CmsCaseFormScreen`, `CmsCaseEditorScreen`, `CmsCaseStepEditorScreen`, `CmsUsersScreen`, and `CmsUserDetailScreen`.

## Company utils, card & styles

- [x] Extend `src/utils/cmsCompanies.ts` with `NO_DOMAIN_LABEL` (`'Geen e-maildomein'`), `getCompanyDomainLabel`, `getCompanyDescriptionPreview`, and `filterCmsCompanies(companies, query)`.
- [x] Create `src/components/CmsCompanyCard.tsx` reusing `.cms-entity-card*`: white bordered card (`#d9c8b9`, `8px` radius), left name (`"Naamloze organisatie"` fallback), email domain (`"Geen e-maildomein"` fallback), optional truncated description or `Aangemaakt op dd-mm-yyyy`, vertical divider, and right `48px` orange `<Link>` button **`Ga Naar Organisatie`** (`/cms/companies/:uuid`).
- [x] Update `src/styles/global.css` to ensure `.app-header-center` wraps cleanly with 3 buttons at `<= 900px` (`>= 44px` tall, zero overflow) and add `.cms-company-description` single-line ellipsis truncation.

## Companies list screen & routing

- [x] Create `src/screens/CmsCompaniesScreen.tsx` rendering `AppHeader` (`variant="cms"`, `title="Organisaties"`, `activeSection="companies"`) identically across loading, error, and ready states.
- [x] Fetch `getCmsCompanies` in `useEffect` with a `cancelled` guard and retry support; render `"Organisaties laden"` loading state and `"De organisaties kunnen niet worden geladen."` error alert with `"Opnieuw proberen"`.
- [x] Implement heading `"Organisaties"`, right-aligned `Zoek organisatie...` search input, and `CmsCompanyCard` list with `"Er zijn nog geen organisaties."` and `"Geen organisaties gevonden."` + `"Zoekopdracht wissen"` empty states.
- [x] Register `/cms/companies` in `src/App.tsx` with RBAC routing (`general_admin` → `<CmsCompaniesScreen />`, non-general CMS user with `canAccessAnyCompanyView(user)` → `/cms/companies/${user.company_uuid}`, other CMS → `/cms`, nurse → `/menu`, unauthenticated → `/login` or `/login/2fa`).

## Tests

- [x] Extend `__tests__/AppHeader.test.tsx` to cover optional `onCompaniesClick`, custom `companiesLabel`, `activeSection="companies"`, and button order (`Modules`, `Accounts`, `Organisaties`) while preserving existing tests.
- [x] Create `__tests__/cmsCompaniesService.test.ts` covering `filterCmsCompanies`, `getCompanyDomainLabel`, `getCompanyDescriptionPreview`, and `getCmsCompaniesNavProps` across all user roles.
- [x] Create `__tests__/CmsCompaniesScreen.test.tsx` covering RBAC route guards (including `company_admin` redirect to own organization), loading/error retry, card rendering, fallback name/domain, search + empty states + `"Zoekopdracht wissen"`, and `Ga Naar Organisatie` links (cleaning up mocks after each test).

## Verify

- [x] Confirm only files listed in `plan.md` under **Target structure** were added or modified.
- [x] Confirm code follows React & TypeScript best practices and `AGENTS.md` conventions (layer separation, reuse without duplication, race-safe async `useEffect`, no unsafe `as` casts, concise English comments).
- [x] Run `pnpm run lint` with zero errors.
- [x] Run `pnpm run typecheck` with zero errors.
- [x] Run `pnpm test` and confirm all unit and component tests pass.
- [x] Run `pnpm run build` and confirm production build succeeds.
- [x] Verify ADHD/autism rules: small first step (calm card list + search + `Ga Naar Organisatie`), no animations/sounds/auto-navigation, still layout across states and breakpoints, all interactive targets `>= 40px` (`48px` CTA), literal calm Dutch labels, and read-only safety.
