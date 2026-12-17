# CMS companies list — Plan

Source: [spec.md](./spec.md)

Extend `AppHeader` with an optional prop-driven `Organisaties` / `Organisatie` CMS navigation button (wired across CMS screens via one shared helper) and add the `general_admin`-only `/cms/companies` card-based overview (`CmsCompaniesScreen`) mirroring the Figma `Versie 3` Accounts list style (`489:4073`) with `Zoek organisatie...` and **`Ga Naar Organisatie`** links to `/cms/companies/:id`.

## Technical context

- **Stack:** React 19, TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + React Testing Library (`__tests__/`).
- **No new dependencies.**
- **Visual alignment:** Mirrors Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 91` (`489:4073`) card style (`.cms-entity-card*` added in Spec 24).
- **Depends on Specs 24 & 25 artifacts:**
  - `src/services/authService.ts` (`isGeneralAdmin`, `canAccessAnyCompanyView`).
  - `src/services/cmsCompaniesService.ts` (`CmsCompanyDto`, `getCmsCompanies`).
  - `src/utils/cmsCompanies.ts` (`UNNAMED_COMPANY_LABEL`, `getCompanyDisplayName`).
  - `src/utils/cmsFormatting.ts` (`formatDutchDate`).
  - `src/styles/global.css` (`.cms-card-list`, `.cms-entity-card*`).
- **Existing files reused:**
  - `src/components/AppHeader.tsx` (`variant="cms"`, center nav order `Modules`, `Accounts`, optional `Organisaties` / `Organisatie`).
  - `src/context/AuthContext.tsx` (`useAuth()`).
  - `src/services/apiClient.ts` (`apiRequest<T>`).
- **Live API contract (`/api/docs/CMS/openapi.json` & `/api/docs/Auth/openapi.json`):**
  - `GET /api/cms/companies` → `Company[] | null` (`uuid`, `name`, `description`, `domain`, `created_at`, `updated_at`).
  - No `COMPANIES` permission exists in `RolePermissionDto`; multi-company listing is strictly `general_admin`-only.
- **Constraints:**
  - Keep `AppHeader.tsx` strictly prop-driven (no URL or role checks inside `AppHeader`); render `data-testid="cms-companies-button"` **only** when `onCompaniesClick` is passed so all existing `AppHeader` unit tests stay green.
  - Keep existing `data-testid` attributes untouched (`header-brand-button`, `cms-module-button`, `cms-accounts-button`, `settings-button`, `logout-button`).
  - Read-focused screen: do not render create, edit, or delete buttons, and do not add `/cms/companies/:id` (Spec 27) or CRUD routes to `src/App.tsx`.
  - Guard `useEffect` fetches with a `cancelled` flag.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Opens on one calm card list with a single search input and one unmistakable `Ga Naar Organisatie` CTA per card.
  - **No surprises:** No animations, sounds, or silent changes; `company_admin` / company-permitted users visiting `/cms/companies` redirect cleanly to `/cms/companies/${user.company_uuid}`.
  - **Still layout:** Header, search bar, and card geometry remain steady across loading/error/ready states and collapse cleanly at `<= 700px`.
  - **Big targets:** Header nav buttons, search input (`>= 44px`), retry button, and `48px` `Ga Naar Organisatie` links.
  - **Literal text & no guilt:** Concrete Dutch labels (`Organisaties`, `Organisatie`, `Naamloze organisatie`, `Geen e-maildomein`, `Ga Naar Organisatie`) and neutral empty/error states.
  - **Safe data:** Read-only overview with zero destructive actions.

## Target structure

- **Change:** `src/components/AppHeader.tsx` — extend `CmsHeaderSection` to `'module' | 'accounts' | 'companies'` and add optional `onCompaniesClick?: () => void` and `companiesLabel?: string` (default `'Organisaties'`) to `CmsAppHeaderProps`.
- **Add:** `src/utils/cmsHeaderNav.ts` — shared helper `getCmsCompaniesNavProps(user, navigate)` returning `{ onCompaniesClick, companiesLabel }` (`Organisaties` → `/cms/companies` for `general_admin`; `Organisatie` → `/cms/companies/${user.company_uuid}` for `company_admin` or company-permitted CMS users; `{}` for others).
- **Change:** `src/utils/cmsCompanies.ts` — add `NO_DOMAIN_LABEL` (`'Geen e-maildomein'`), `getCompanyDomainLabel`, `getCompanyDescriptionPreview`, and `filterCmsCompanies(companies, query)`.
- **Add:** `src/components/CmsCompanyCard.tsx` — Figma-style organization card reusing `.cms-entity-card*` (left name, domain, optional truncated description or `Aangemaakt op dd-mm-yyyy`; vertical divider; right `48px` `#b54708` **`Ga Naar Organisatie`** `<Link to="/cms/companies/:uuid">`).
- **Add:** `src/screens/CmsCompaniesScreen.tsx` — `/cms/companies` screen with `AppHeader`, `Organisaties` heading, `Zoek organisatie...` search input, loading/error/empty states, and `CmsCompanyCard` list.
- **Change:** `src/App.tsx` — register `/cms/companies` with dedicated RBAC guard (`general_admin` → `<CmsCompaniesScreen />`, non-general CMS user with `canAccessAnyCompanyView(user)` → `/cms/companies/${user.company_uuid}`, other CMS → `/cms`, nurse → `/menu`, unauthenticated → `/login` or `/login/2fa`).
- **Change:** Existing CMS screens to spread `getCmsCompaniesNavProps(user, navigate)` onto `AppHeader`:
  - `src/screens/DashboardScreen.tsx`
  - `src/screens/CmsModulesScreen.tsx`
  - `src/screens/CmsModuleFormScreen.tsx`
  - `src/screens/CmsModuleCasesScreen.tsx`
  - `src/screens/CmsCaseFormScreen.tsx`
  - `src/screens/CmsCaseEditorScreen.tsx`
  - `src/screens/CmsCaseStepEditorScreen.tsx`
  - `src/screens/CmsUsersScreen.tsx`
  - `src/screens/CmsUserDetailScreen.tsx`
- **Change:** `src/styles/global.css` — verify `.app-header-center` wraps cleanly with 3 buttons at `<= 900px` (`>= 44px` tall, zero overflow) and add `.cms-company-description` single-line ellipsis truncation.
- **Change:** `__tests__/AppHeader.test.tsx` — add tests for optional `onCompaniesClick`, `companiesLabel`, `activeSection="companies"`, and fixed button order (`Modules`, `Accounts`, `Organisaties`).
- **Add:** `__tests__/cmsCompaniesService.test.ts` — unit tests for `cmsCompanies` pure helpers and `getCmsCompaniesNavProps`.
- **Add:** `__tests__/CmsCompaniesScreen.test.tsx` — component tests for RBAC route guards (including `company_admin` redirect), loading/error retry, card rendering, fallback name/domain, description/date line, live search + empty states + `"Zoekopdracht wissen"`, and `Ga Naar Organisatie` links.

## Implementation details

### 1. `AppHeader` & shared nav helper

- In `src/components/AppHeader.tsx`: render `data-testid="cms-companies-button"` in `CmsCenterNav` only when `onCompaniesClick` is passed, after `Modules` and `Accounts`.
- In `src/utils/cmsHeaderNav.ts`:
  ```ts
  export function getCmsCompaniesNavProps(
    user: AuthUser | null,
    navigate: NavigateFunction,
  ): { onCompaniesClick?: () => void; companiesLabel?: string } {
    if (isGeneralAdmin(user)) {
      return {
        onCompaniesClick: () => navigate('/cms/companies'),
        companiesLabel: 'Organisaties',
      };
    }
    if (user && canAccessAnyCompanyView(user)) {
      return {
        onCompaniesClick: () => navigate(`/cms/companies/${encodeURIComponent(user.company_uuid)}`),
        companiesLabel: 'Organisatie',
      };
    }
    return {};
  }
  ```

### 2. Company utils & screen (`src/utils/cmsCompanies.ts`, `src/screens/CmsCompaniesScreen.tsx`)

- `filterCmsCompanies(companies, query)`: case-insensitive match against `getCompanyDisplayName(company)`, `company.domain ?? ''`, and `company.description ?? ''`.
- `CmsCompaniesScreen` fetches `getCmsCompanies(token)` inside `useEffect` with a `cancelled` guard + `retryTick` for `"Opnieuw proberen"`, and filters client-side via `useMemo`.
- Empty states: `"Er zijn nog geen organisaties."` (total 0) and `"Geen organisaties gevonden."` with `"Zoekopdracht wissen"` (search mismatch).

## Implementation order

1. Update `src/components/AppHeader.tsx` and create `src/utils/cmsHeaderNav.ts`.
2. Extend `src/utils/cmsCompanies.ts` and create `src/components/CmsCompanyCard.tsx`.
3. Update `src/styles/global.css`.
4. Create `src/screens/CmsCompaniesScreen.tsx` and register `/cms/companies` in `src/App.tsx`.
5. Wire `getCmsCompaniesNavProps(user, navigate)` into existing CMS screens.
6. Add/update unit and component tests in `__tests__/` and run verification commands.

## Out of scope

- Creating, editing, or deleting organizations (`/cms/companies/nieuw`, `/cms/companies/:id/bewerken`, `POST/PUT/DELETE /api/cms/companies`).
- Organization detail view (`/cms/companies/:id` — Spec 27).
- Inline department, branding, role, or reminder editing.
- Multi-domain lists, pagination, or sorting controls.
