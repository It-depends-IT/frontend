# Plan: Spec 24 Theorie bekijken

## Doel

Een ingelogde verpleegkundige klikt op `/menu` op "Theorie bekijken", kiest een module van de eigen afdeling, zoekt of bladert door de gepubliceerde theorie-onderdelen en leest een onderdeel met knoppen voor vorige en volgende. Directe links naar `/modules/:moduleId/theories/:theoryId`, bijvoorbeeld vanuit het CMS, openen direct het leesscherm.

## Aanpak per laag

### 1. API-laag (`src/services/coursesService.ts`)

- Voeg `CourseItemStatus` en `CourseTheory` toe met dezelfde velden als de live API (`uuid`, `module_uuid`, `name`, `description`, `estimated_study_time`, `sort_index`, `status`, `created_at`, `updated_at`).
- Laat `listModules()` veilig `[]` teruggeven als de server `null` stuurt.
- Voeg `listModuleTheories(moduleId)` toe op `GET /api/courses/modules/{moduleId}/theory` met `apiRequest` (cookie-auth via `credentials: 'include'`). Als het antwoord `null` is, geeft de functie `[]` terug.
- Voeg `getModuleTheory(moduleId, theoryId)` toe op `GET /api/courses/modules/{moduleId}/theory/{theoryId}` met `apiRequest`.
- Foutmeldingen lopen via het bestaande `mapCoursesError`.

### 2. Logica (`src/utils/theory.ts`)

- Zet de pure hulplogica bij elkaar:
  - `THEORIES_PER_PAGE = 6`
  - `sortTheories` om op `sort_index` te sorteren zonder mutatie van de invoer
  - `toDisplayTheoryItem` voor veilige titel-fallback (`Naamloze theorie`), platte tekst voor kaartbeschrijving en zoekveld (via `richTextToPlainText`) en optionele studietijd (alleen positieve getallen)
  - `filterTheories` voor zoeken op titel en platte tekst
  - `formatTheoryCountLabel` voor `1 van 1 onderwerp` en `X van Y onderwerpen`
  - `getTheoryNeighbors` om `Vorige`, `Volgende` en de positie (`Onderdeel X van Y`) te bepalen

### 3. Herbruikbare modulekiezer (`src/components/LearnerModulePicker.tsx`)

- Bouw een gedeeld component voor `/theorie` dat Spec 25 (`Eindtoets`) straks direct kan hergebruiken.
- Props: `headerTitle`, `heading`, `getModulePath`, plus optioneel `backPath`, `backLabel` en `testIdPrefix`.
- Gebruikt `AppHeader` (`variant="nurse"`), knop `← Terug naar menu`, `menu-card` en de decoratieve illustraties (`aria-hidden="true"`).
- Laadt alleen echte modules via `listModules()`, zonder nep-modules of vaste fallback-data.
- Toont rustige statussen voor laden (`role="status"`), fout (`role="alert"` met `Opnieuw proberen`) en lege lijst (`Er zijn nog geen modules beschikbaar voor jouw afdeling.`).
- Negeert verouderde responses bij snel opnieuw laden of verlaten van het scherm.

### 4. Schermen en routing

- `src/screens/TheoryModulesScreen.tsx`: gebruikt `LearnerModulePicker` met titel `Theorie`, kop `Kies een module voor theorie` en doorklik naar `/modules/:moduleId/theories`.
- `src/screens/TheoryOverviewScreen.tsx`:
  - Laadt `getModule(moduleId)` en `listModuleTheories(moduleId)` parallel.
  - Toont `AppHeader` (`title={moduleTitle || 'Theorie'}`), `← Terug naar modules`, kop `Theorie bekijken` en korte uitlegtekst.
  - Bevat een laadstatus, een foutmelding met `Opnieuw proberen` en `Terug naar modules`, een lege staat als de module geen theorie heeft, een zoekveld met teller en een grid met 6 kaarten per pagina en paginering.
  - Elke kaart toont de badge `Theorie`, titel, optionele beschrijving (afgekapt op 3 regels), optionele `Geschatte tijd: <N> min` en de knop `Lees theorie`.
  - Als een zoekopdracht niets oplevert verschijnt `Geen theorie gevonden voor deze zoekopdracht.` met `Zoekopdracht wissen`.
- `src/screens/TheoryReaderScreen.tsx`:
  - Laadt `getModuleTheory(moduleId, theoryId)`, `getModule(moduleId)` en `listModuleTheories(moduleId)` parallel met `Promise.allSettled`. Als de lijst-call of module-call faalt maar het detail wel lukt, blijft de theorie gewoon leesbaar.
  - Toont `AppHeader` (`title={theoryName || 'Theorie'}`), `← Terug naar overzicht`, eyebrow `THEORIE` (met moduletitel als die bekend is), `<h1>` en optionele studietijd.
  - Rendert de tekst via `RichTextContent` binnen `case-surface-card`, of `Er is nog geen tekst toegevoegd aan dit onderdeel.` als de tekst leeg is.
  - Onderbalk (`case-footer`) met `Vorige theorie` (uitgeschakeld op het eerste item of als de buren niet bekend zijn), `Onderdeel X van Y` in het midden (als de lijst bekend is en het item erin staat) en rechts `Volgende theorie` of `Naar overzicht`.
- `src/screens/HomeScreen.tsx`: laat `menu-theory-button` navigeren naar `/theorie`.
- `src/App.tsx`: voeg de drie beveiligde routes toe (`/theorie`, `/modules/:moduleId/theories`, `/modules/:moduleId/theories/:theoryId`) met dezelfde login- en 2FA-redirect als `/modules`.

### 5. Styling (`src/styles/global.css`)

- Hergebruik de bestaande tokens en classes (`menu-page`, `menu-card`, `overview-page`, `overview-grid`, `overview-card`, `case-main`, `case-surface-card`, `case-footer`).
- Voeg alleen kleine aanvullingen toe voor:
  - flexibele hoogte en tekstafbraak op knoppen in de herbruikbare modulekiezer en illustraties die op 320px niet buiten beeld lopen
  - afkappen van kaartbeschrijving op 3 regels en `overflow-wrap: anywhere` voor lange woorden en links
  - rustige leesbreedte, minder kaartpadding op smalle schermen en nette verticale stapeling van de onderbalk op mobiel en 400% zoom
- Alle knoppen, links, zoekveld en paginering blijven minimaal 40px hoog.

### 6. Tests en controle

- Werk `__tests__/HomeScreen.test.tsx` bij voor navigatie naar `/theorie`.
- Breid `__tests__/coursesService.test.ts` uit voor `listModules` (met `null`), `listModuleTheories` (normaal en `null`) en `getModuleTheory`.
- Voeg nieuwe tests toe in `__tests__/`:
  - `theory.test.ts` voor sorteren, filteren, tellers en buren
  - `LearnerModulePicker.test.tsx` voor laden, modules tonen, lege staat, fout en opnieuw proberen, en terugnavigatie
  - `TheoryOverviewScreen.test.tsx` voor module/theorie laden, zoeken, lege zoekresultaat + wissen, paginering (6 per pagina), module zonder theorie, foutstatus en doorklik
  - `TheoryReaderScreen.test.tsx` voor rich-text rendering en sanitization, lege tekst, vorige/volgende en `Naar overzicht`, fallback wanneer `listModuleTheories` faalt, foutstatus en directe route vanuit het CMS
- Voeg route-guard tests toe of test in een kleine `AppTheoryRoutes.test.tsx` dat `/theorie`, `/modules/:moduleId/theories` en `/modules/:moduleId/theories/:theoryId` zonder sessie naar `/login` en met open 2FA naar `/login/2fa` gaan.
- Controleer op het eind met `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`.
