# Admin dashboard

Link naar de spec: [spec.md](./spec.md)

Een admin opent het dashboard op `/cms` (met `/cms/dashboard` als doorverwijzing naar `/cms`) en ziet de administratie-header, casus-tellingen en maximaal vijf recent gewijzigde items opgehaald uit de CMS API.

## Technical context

- Stack: React 19, React Router 7, TypeScript, Vite.
- Bestaande routing: `src/App.tsx` gebruikt `react-router-dom` en routeert ingelogde gebruikers via `AuthContext`.
- De dashboardgegevens komen vanuit de CMS API via `apiRequest<T>` in `src/services/apiClient.ts` met `GET /api/cms/cases` en `GET /api/cms/theories` (met Bearer-token).
- Huidige CMS API-beperkingen (volgens `/swagger/cms/swagger.json`):
  - Er bestaat geen `/api/admin/dashboard` endpoint.
  - `CaseDto` bevat nog geen publicatiestatus (`PUBLISHED` / `DRAFT` / `ARCHIVED`); `CaseProgressDto.status` is leerlingvoortgang en geen publicatiestatus. De service ondersteunt alvast een optioneel publicatiestatusveld en telt casussen zonder dat veld als `published` (`Gepubliceerd`), met `draft: 0` en `archived: 0`. Alleen items met `type === 'CASE'` tellen mee (geen `TEST`).
  - `CaseDto` en `TheoryDto` bevatten nog geen wijzigingsdatum (`updated_at` / `changed_at`). De service leest `updated_at` / `changed_at` wanneer aanwezig en zet anders `changedAt: null`, waarop de UI `"Datum onbekend"` toont.
- Bestaande UI: kleur-, type- en componenttokens staan in `src/styles/global.css`; het dashboard volgt het UMCG-ontwerp inclusief de witte administratie-header.
- Technisch zijn er geen nieuwe dependencies nodig.
- ADHD/autisme: gebruik één duidelijke hoofdactie per statuskaart, korte letterlijke Nederlandse teksten, vaste rust in de layout, minstens 40 px hoge klikdoelen, geen animatie of automatisch navigeren buiten de knoppen.

## Target structure

- Wijzigen: `src/App.tsx`
- Wijzigen: `src/styles/global.css`
- Wijzigen: `src/screens/DashboardScreen.tsx`
- Wijzigen: `src/services/dashboardService.ts`
- Wijzigen: `__tests__/DashboardScreen.test.tsx`
- Toevoegen: `__tests__/dashboardService.test.ts` (approved)
- Wijzigen: `e2e/admin-dashboard.spec.ts`
- Wijzigen: `specs/features/12-admin-dashboard/spec.md`, `plan.md`, `task.md` (op verzoek gebruiker)

## Look and feel

- **Header**: witte balk met subtiele onderrand (`--color-border-header`).
  - Links: UMCG-logo (`umcg-logo.png`) naast de gestapelde titel `Dashboard` en subtitel `Administratie`.
  - Midden: oranje/bruine tekstlinks `Modules` (`/modules`) en `Accounts` (`/accounts`).
  - Rechts: oranje/bruine tekstlinks `Leesinstellingen` (`/leesinstellingen`) en `Uitloggen` (logt uit via `signOut`).
- **Hoofdinhoud**: gecentreerd op `#fff9f5` achtergrond, links uitgelijnde kop `Welkom <name>` (groot en vet).
- **Statuskaarten**: 3 witte kaarten naast elkaar op desktop, onder elkaar op smal scherm.
  - Bovenin per kaart een rond icoon links naast de gestapelde tekst `Casussen` (vet) en de status (`Gepubliceerd` / `Concept` / `Gearchiveerd`, secundair):
    - `Gepubliceerd`: groene cirkel met wit vinkje.
    - `Concept`: blauwe cirkelrand met witte vulling.
    - `Gearchiveerd`: effen grijze cirkel.
  - Daaronder het getal (groot, vet) met een horizontale lijn eronder.
  - Onderaan een volle-breedte effen oranje/bruine pill-knop `Ga naar modules`.
- **Recent Gewijzigd**: brede witte kaart onder de statuskaarten.
  - Kop `Recent Gewijzigd`.
  - Per rij links de vette titel met direct ernaast het grijze type-label (`Casus` of `Theorie`), daaronder de grijze datum (`Vandaag`, `Gisteren`, `dd-mm-yyyy` of `Datum onbekend`), en rechts een effen oranje/bruine knop `Bekijk Casus` of `Bekijk Theorie`. Onder elke rij een horizontale scheidingslijn.

## Implementation details

- `src/services/dashboardService.ts`:
  - Definieer DTO-types voor `CmsCaseDto` en `CmsTheoryDto` volgens de CMS API Swagger (plus optionele velden `status` / `publish_status` / `updated_at` / `changed_at` voor toekomstige backend-uitbreiding).
  - `getDashboard(token?: string): Promise<DashboardResponse>` roept `GET /api/cms/cases` en `GET /api/cms/theories` parallel aan via `Promise.all` en `apiRequest`.
  - Filter casussen op `type === 'CASE'` (of ontbrekend `type`), bereken `counts` (`published`, `draft`, `archived`), en bouw `recentItems` op uit casussen (`type: 'casus'`) en theorie (`type: 'theorie'`) met `changedAt: string | null`.
- `src/screens/DashboardScreen.tsx`:
  - Render altijd de administratie-header met `Modules`, `Accounts`, `Leesinstellingen` en `Uitloggen`.
  - Gebruik `useAuth` voor de naam (`Welkom <name>` of `Welkom`) en `signOut`.
  - Gebruik één loading-state voor de dashboardinhoud (statuskaarten + recente items) en één error-state met knop `Retry` die exact dezelfde CMS-requests opnieuw uitvoert.
  - Statuskaarten in vaste volgorde: `Gepubliceerd`, `Concept`, `Gearchiveerd` met iconen, gestapelde tekst, onderstreept getal (ook bij `0`), en knop `Ga naar modules` naar `/modules?status=<gepubliceerd|concept|gearchiveerd>`.
  - Sorteer `recentItems` met geldige `changedAt` aflopend (items zonder datum komen daarna) en toon maximaal 5 rijen. Formatteer naar `Vandaag`, `Gisteren`, `dd-mm-yyyy`, of `Datum onbekend`.
  - Knoppen `Bekijk Casus` (`/modules/casus/<id>`) en `Bekijk Theorie` (`/modules/theorie/<id>`) zijn effen primaire knoppen van minstens 40 px hoog.
  - Lege lijst toont exact `"Er zijn nog geen wijzigingen."`.

## Implementation order

1. Werk `spec.md`, `plan.md` en `task.md` bij op basis van de echte CMS API en het ontwerp.
2. Werk `src/services/dashboardService.ts` bij naar `GET /api/cms/cases` en `GET /api/cms/theories`.
3. Werk `src/screens/DashboardScreen.tsx` en `src/styles/global.css` bij naar het volledige ontwerp inclusief header, status-iconen, lijnen en knoppen.
4. Werk `__tests__/DashboardScreen.test.tsx`, `__tests__/dashboardService.test.ts` en `e2e/admin-dashboard.spec.ts` bij.
5. Draai lint, typecheck en tests.

## Out of scope

- Login, rolcontrole, redirect na login en accountbeheer.
- Backend-aanpassingen voor casus-publicatiestatus en wijzigingsdatums.
- De achterliggende `/modules`, casus-, theorie-, accounts- en leesinstellingenschermen.
- Wijzigen, publiceren of archiveren van casussen.
- Tellingen voor theorie, eindtoets of accounts.
- Charts, datumbereik, filters, meldingen, certificaten en meerdere ziekenhuizen.
