# CMS company view — Plan

Source: [spec.md](./spec.md)

Add the multi-tenant `/cms/companies/:id` detail screen (`CmsCompanyDetailScreen`) mirroring the Figma `Versie 3` Account view (`219:2606`) and Accounts list (`489:4073`) style: clean open organization header block, permission-gated in-page tabs (`Afdelingen`, `Accounts`, `Rollen`, `Huisstijl & herinneringen`), white bordered cards reusing `CmsUserCard` and `CmsRolesList`, and strict multi-tenant UUID enforcement.

## Technical context

- **Stack:** React 19, TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`), Vite, React Router 7 (`react-router-dom`), plain CSS custom properties in `src/styles/global.css`, Vitest + React Testing Library (`__tests__/`).
- **No new dependencies.**
- **Visual alignment:** Mirrors Figma `Onboarding-new-nurses` → `Wireframes` → `Versie 3` → `Frame 80` (`219:2606`, open header metadata block) and `Frame 91` (`489:4073`, `.cms-entity-card*` white bordered cards).
- **Depends on Specs 24, 25, and 26 artifacts:**
  - `src/services/authService.ts` (`isGeneralAdmin`, `canAccessAnyCompanyView`, `canAccessCompany`, `hasDepartmentsReadAccess`, `hasUsersReadAccess`, `hasUserDepartmentsReadAccess`, `hasRolesReadAccess`, `hasCompanyBrandingReadAccess`, `hasCourseRemindersReadAccess`).
  - `src/services/cmsCompaniesService.ts` (`CmsCompanyDto`).
  - `src/services/cmsUsersService.ts` (`CmsUserDto`, `getCmsUsers`, `getCmsUserDepartments`).
  - `src/services/cmsRolesService.ts` (`CmsRoleDto`).
  - `src/services/moduleService.ts` (`CmsDepartmentDto`, `getDepartments(token?, companyUuid?)`, `getDepartmentDisplayName`, `isForbiddenError`).
  - `src/services/cmsCasesService.ts` (`isNotFoundError`).
  - `src/utils/cmsCompanies.ts` (`getCompanyDisplayName`, `NO_DOMAIN_LABEL`).
  - `src/utils/cmsUsers.ts` (`groupDepartmentNamesByUser`, `getUserDisplayName`).
  - `src/utils/cmsFormatting.ts` (`formatDutchDate`).
  - `src/utils/cmsHeaderNav.ts` (`getCmsCompaniesNavProps`).
  - `src/components/AppHeader.tsx`, `src/components/CmsUserCard.tsx`, `src/components/CmsRolesList.tsx`.
- **Live API contract (`/api/docs/CMS/openapi.json` & `/api/docs/Auth/openapi.json`):**
  - `GET /api/cms/companies/{id}` → `Company`.
  - `GET /api/cms/company-departments?company_uuid={id}` → `CompanyDepartment[] | null`.
  - `GET /api/cms/users?company_uuid={id}` → `User[] | null` (plus optional `GET /api/cms/user-departments` when `hasUserDepartmentsReadAccess` to show department labels on `CmsUserCard`).
  - `GET /api/auth/companies/{companyId}/roles` → `Role[] | null`.
  - `GET /api/cms/company-brandings` → `CompanyBranding[] | null` (no `company_uuid` query param — filter client-side for `company_uuid === id`; display logo via `logo_asset?.url` public CDN link when present).
  - `GET /api/cms/course-reminder-settings` → `CourseReminderSetting[] | null` (no `company_uuid` query param — filter client-side for `company_uuid === id`).
- **Constraints:**
  - Strict multi-tenant route guard: non-`general_admin` users opening `/cms/companies/:otherId` redirect immediately to `/cms/companies/${user.company_uuid}` (if `canAccessAnyCompanyView(user)`) or `/cms`.
  - Show `← Terug naar organisaties` only for `general_admin`.
  - Read-focused screen: no create/edit/delete controls for companies, departments, roles, branding, or reminder settings.
  - Each tab manages its own loading/`403`/error/retry state independently using `cancelled` guards inside `useEffect`.
- **Applicable ADHD & autism design principles (`AGENTS.md`):**
  - **Small first step:** Concise open organization header block with one active tab visible at a time.
  - **No surprises:** Switching tabs updates only the tab panel in place with zero animations, sounds, or unexpected navigation; non-`general_admin` users hitting another company ID redirect calmly to their own organization.
  - **Still layout:** Header, organization details, and tab bar stay fixed across tab switches and searches.
  - **Big targets:** Back link, tabs, search inputs, `48px` card CTA links (`Ga Naar Profiel`, `Bekijk accounts`), and retry buttons are all `>= 40px` tall.
  - **Literal text & no guilt:** Concrete Dutch labels (`Geen e-maildomein ingesteld`, `Ingeschakeld`, `Uitgeschakeld`, `Vanaf 9:00 uur`) and neutral empty/error states.
  - **Safe data:** Strictly read-only overview with multi-tenant isolation enforced on the route.

## Target structure

- **Change:** `src/services/cmsCompaniesService.ts` — add `CmsCompanyAssetDto`, `CmsCompanyBrandingDto`, `CmsCourseReminderSettingDto`, `getCmsCompanyById(companyId, token?)`, `getCmsCompanyBrandings(token?)`, and `getCmsCourseReminderSettings(token?)`.
- **Change:** `src/services/cmsRolesService.ts` — add `getCmsCompanyRoles(companyId, token?)` calling `GET /api/auth/companies/${encodeURIComponent(companyId)}/roles`.
- **Change:** `src/utils/cmsCompanies.ts` — add `CompanyDetailTab` (`'afdelingen' | 'accounts' | 'rollen' | 'instellingen'`), `parseCompanyDetailTabParam`, `filterCmsDepartments`, `findCompanyBranding`, `findCompanyReminderSetting`, and `formatReminderSendHour`.
- **Change:** `src/utils/cmsUsers.ts` — add `countUsersByStatus(users)` returning `{ total, active, onboarding, extended, inactive }`.
- **Add:** `src/components/CmsCompanyDepartmentsTab.tsx` — `Afdelingen` tab panel with search (`Zoek afdeling...`), white bordered cards reusing `.cms-entity-card*` (name, description, vertical divider + `"Bekijk accounts"` orange link to `/cms/users?company={id}&department={dept.uuid}` when `canReadUsers`), empty states, and per-tab error retry.
- **Add:** `src/components/CmsCompanyAccountsTab.tsx` — `Accounts` tab panel with status summary counts, `"Alle accounts bekijken"` link (`/cms/users?company={id}`), search (`Zoek account...`), `CmsUserCard` list (`Ga Naar Profiel` → `/cms/users/:userId`), empty states, and per-tab error retry.
- **Add:** `src/components/CmsCompanySettingsTab.tsx` — `Huisstijl & herinneringen` tab panel rendering up to two white bordered cards (`Huisstijl` with logo preview + color swatches/hex codes, and `Herinneringen` with status badge + schedule facts), independent error retry per card, and calm empty states.
- **Add:** `src/screens/CmsCompanyDetailScreen.tsx` — `/cms/companies/:id` screen with `AppHeader`, conditional `← Terug naar organisaties` link (`general_admin` only), open organization header block, and permission-gated tablist synced with `?tab=` (reusing `CmsRolesList` for `Rollen`).
- **Change:** `src/App.tsx` — register `/cms/companies/:id` with `GuardedCmsCompanyDetailRoute` enforcing multi-tenant company UUID access.
- **Change:** `src/styles/global.css` — add minimal `.cms-branding-*` and `.cms-summary-counts` styles (logo preview frame, accessible color swatch chips, 2-card settings grid collapsing to 1 column at `<= 900px`).
- **Change:** `__tests__/cmsCompaniesService.test.ts` — add unit tests for `getCmsCompanyById`, `getCmsCompanyBrandings`, `getCmsCourseReminderSettings`, `getCmsCompanyRoles`, client-side branding/reminder lookup helpers, `filterCmsDepartments`, and `countUsersByStatus`.
- **Add:** `__tests__/CmsCompanyDetailScreen.test.tsx` — component tests for multi-tenant RBAC route guard (`general_admin`, `company_admin` own vs. other UUID redirect, granular permissions, no-access CMS user, nurse, unauthenticated), `404`/`403`/error retry, open header block, all 4 tabs (`Afdelingen`, `Accounts` with `CmsUserCard`, `Rollen` with `CmsRolesList`, `Huisstijl & herinneringen` including logo URL vs. fallback & unconfigured states), `?tab=` sync, and per-tab error isolation.

## Implementation details

### 1. Multi-tenant route guard (`src/App.tsx`)

- Add `GuardedCmsCompanyDetailRoute` (matching `GuardedCmsCaseFormRoute`):
  ```tsx
  function GuardedCmsCompanyDetailRoute({ user }: { user: AuthUser | null }) {
    const { id } = useParams<{ id: string }>();
    if (!user || !canAccessAnyCompanyView(user)) {
      return <Navigate to="/cms" replace />;
    }
    if (!id || !canAccessCompany(user, id)) {
      return <Navigate to={`/cms/companies/${encodeURIComponent(user.company_uuid)}`} replace />;
    }
    return <CmsCompanyDetailScreen />;
  }
  ```

### 2. Company detail services & client-side filtering

- `getCmsCompanyById(companyId, token?)`: `GET /api/cms/companies/${encodeURIComponent(companyId)}`.
- `getCmsCompanyBrandings(token?)`: `GET /api/cms/company-brandings`, normalizes `null` to `[]`.
- `getCmsCourseReminderSettings(token?)`: `GET /api/cms/course-reminder-settings`, normalizes `null` to `[]`.
- `getCmsCompanyRoles(companyId, token?)`: `GET /api/auth/companies/${encodeURIComponent(companyId)}/roles`, normalizes `null` to `[]`.
- `findCompanyBranding(brandings, companyId)` & `findCompanyReminderSetting(settings, companyId)`: exact `item.company_uuid === companyId` match returning `item ?? null`.
- `formatReminderSendHour(hour: number)`: ``Vanaf ${hour}:00 uur (Nederlandse tijd)``.

### 3. Tab permissions & rendering (`src/screens/CmsCompanyDetailScreen.tsx`)

- Compute `allowedTabs` from the signed-in user's permissions (`afdelingen`, `accounts`, `rollen`, `instellingen`) and sync active tab with `?tab=` via `useSearchParams()`.
- Load `getCmsCompanyById(id, token)` first; on `404` show `"Deze organisatie kon niet worden gevonden."`, on `403` show `"Je hebt geen toegang tot deze organisatie."` with back link (`/cms/companies` for `general_admin`, `/cms` otherwise).
- Once `company` resolves, load permitted tab endpoints in parallel with `cancelled` guards and per-tab retry callbacks.
- For `Huisstijl`: render `<img src={branding.logo_asset.url} alt={`Logo van ${companyName}`} />` only when `branding.logo_asset?.url` is non-empty; otherwise show `"Logo gekoppeld"` (if `logo_asset_uuid` is set) or `"Geen logo ingesteld"` (if `null`).

## Implementation order

1. Extend `src/services/cmsCompaniesService.ts`, `src/services/cmsRolesService.ts`, `src/utils/cmsCompanies.ts`, and `src/utils/cmsUsers.ts`.
2. Create `src/components/CmsCompanyDepartmentsTab.tsx`, `src/components/CmsCompanyAccountsTab.tsx`, and `src/components/CmsCompanySettingsTab.tsx`.
3. Add minimal `.cms-branding-*` and `.cms-summary-counts` styles in `src/styles/global.css`.
4. Create `src/screens/CmsCompanyDetailScreen.tsx` and register `/cms/companies/:id` with `GuardedCmsCompanyDetailRoute` in `src/App.tsx`.
5. Add unit and component tests in `__tests__/` and run verification commands.

## Out of scope

- Creating, editing, or deleting an organization (`POST/PUT/DELETE /api/cms/companies`).
- Department CRUD (`POST/PUT/DELETE /api/cms/company-departments`).
- Role CRUD (`POST/PUT/DELETE /api/auth/companies/{companyId}/roles`).
- Branding upload/edit (`POST/PUT/DELETE /api/cms/company-brandings`) and live theme switching.
- Reminder settings CRUD (`POST/PUT/DELETE /api/cms/course-reminder-settings`).
