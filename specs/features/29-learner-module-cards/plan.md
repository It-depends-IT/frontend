# Plan: Spec 25 Modulekaarten voor /modules en /theorie

## Doel

Op `/modules` en `/theorie` staan nu nog losse knoppen in een smal middenblok, en `/modules` vult de lijst zelf aan met nep-modules `Module 3` tot en met `Module 8`. Beide schermen krijgen hetzelfde kaartoverzicht als het casus- en theorie-overzicht (`overview-page`, `overview-grid`, `overview-card`), met een oranje primaire actieknop onderaan elke kaart. De vaste placeholder-modules verdwijnen helemaal uit `ModulesScreen.tsx`.

## Aanpak per bestand

### 1. `src/utils/theory.ts`

- Exporteer de bestaande helper `toReadablePlainText` zodat `src/utils/modules.ts` dezelfde omzetting van HTML naar platte tekst kan hergebruiken.
- Aan het gedrag van de functies in `theory.ts` verandert niets.

### 2. `src/utils/modules.ts`

- Voeg de pure hulplogica voor modulekaarten toe:
  - `MODULES_PER_PAGE = 6`
  - `DisplayModuleItem` met `id`, `title`, `descriptionPreview`, `estimatedStudyTime` en `certificateEnabled`
  - `toDisplayModuleItem(item, index)`: gebruikt de getrimde titel of valt terug op `Module ${index + 1}`, zet `description` om met `toReadablePlainText`, houdt alleen positieve eindige studietijden over met `normalizeEstimatedStudyTime` en zet `certificate_enabled` om naar een boolean
  - `filterModules(items, searchQuery)`: filtert zonder hoofdlettergevoeligheid op titel en platte beschrijving
  - `formatModuleCountLabel(visibleCount, totalCount)`: geeft `1 van 1 module` of `X van Y modules` terug
- `CourseModule` heeft geen `sort_index`-veld, dus de volgorde uit de API blijft staan. Omdat `toDisplayModuleItem` voor het filteren en pagineren draait, houdt een naamloze module op pagina 2 of tijdens het zoeken gewoon hetzelfde nummer.

### 3. `src/components/LearnerModulePicker.tsx`

- Bouw de component om van `menu-page` en `menu-card` naar `overview-page` en `overview-main`, gelijk aan `ModuleOverviewScreen` en `TheoryOverviewScreen`.
- Haal de decoratieve illustraties weg.
- Voeg de optionele props `subtitle`, `actionLabel` (standaard `Bekijk module`) en `actionTestIdPrefix` (standaard `${testIdPrefix}-button`) toe. Zo werken bestaande selectors op `/modules` en `/theorie` door en kan Spec 26 (`/eindtoets`) de component meteen hergebruiken.
- Kopblok:
  - `AppHeader` met `variant="nurse"`, `title={headerTitle}`, `onHelpClick` en `onSettingsClick` naar `/instellingen`
  - terugknop `data-testid="back-to-menu-button"` (`← Terug naar menu`) naar `backPath`
  - `overview-heading` met `<h1>` (`data-testid={`${testIdPrefix}-heading`}`) en optionele `overview-subtitle`
- Statussen:
  - laden (`role="status"`, `data-testid={`${testIdPrefix}-loading`}`)
  - fout (`role="alert"`, `data-testid={`${testIdPrefix}-error`}` met knop `Opnieuw proberen` via `data-testid={`${testIdPrefix}-retry-button`}`)
  - leeg (`data-testid={`${testIdPrefix}-empty`}`) met `Er zijn nog geen modules beschikbaar voor jouw afdeling.`
- Reset zoekterm en paginanummer als de lijst opnieuw wordt geladen via `useEffect`, en houd `requestIdRef` aan om oude responses te negeren.
- Overzicht met modules:
  - werkbalk (`overview-toolbar`) met teller (`data-testid={`${testIdPrefix}-count`}`) en zoekveld (`type="search"`, `aria-label="Zoek op module"`, `placeholder="Zoek op module…"`, `data-testid={`${testIdPrefix}-search-input`}`)
  - kaartgrid (`overview-grid`, 6 kaarten per pagina)
  - per module een `<article className="overview-card">` met `data-testid={`${testIdPrefix}-card-${moduleItem.id}`}`:
    - bovenregel (`overview-card-meta`) met badge `Module` (`overview-badge overview-badge--default`) en rechts `Met certificaat` (`overview-card-status`) alleen als `certificateEnabled` waar is
    - titel `<h2 className="overview-card-title theory-card-title">`
    - optionele beschrijving (`overview-card-description theory-card-description`, afgekapt op 3 regels)
    - optionele `Geschatte tijd: <N> min` (`overview-card-time`)
    - knop over de volle breedte (`overview-card-action overview-card-action--primary`) met `actionLabel` en `data-testid={`${resolvedActionTestIdPrefix}-${moduleItem.id}`}`
  - als een zoekopdracht niets oplevert: `Geen modules gevonden voor deze zoekopdracht.` met knop `Zoekopdracht wissen` (`data-testid={`${testIdPrefix}-clear-search-button`}`)
  - bij meer dan 6 overeenkomende modules: paginering (`overview-pagination`) met `Vorige`, paginanummers en `Volgende`

### 4. `src/screens/ModulesScreen.tsx` en `src/screens/TheoryModulesScreen.tsx`

- Verwijder `DRAFT_MODULES`, `TARGET_MODULE_COUNT` en de oude lijstweergave helemaal uit `ModulesScreen.tsx`.
- Laat `ModulesScreen.tsx` alleen `LearnerModulePicker` renderen met `headerTitle="Modules"`, `heading="Kies een module"`, `subtitle="Kies een module om te oefenen met casussen in je eigen tempo."`, `actionLabel="Bekijk casussen"`, `getModulePath={(moduleId) => `/modules/${moduleId}`}`, `testIdPrefix="modules"` en `actionTestIdPrefix="module-button"`.
- Werk `TheoryModulesScreen.tsx` bij met `subtitle="Kies een module om de theorie in je eigen tempo te lezen."` en `actionLabel="Bekijk theorie"`.

### 5. Styling

- Alle gebruikte classes (`overview-page`, `overview-main`, `overview-heading`, `overview-subtitle`, `overview-toolbar`, `overview-count`, `overview-search`, `overview-search-input`, `overview-grid`, `overview-card`, `overview-card-meta`, `overview-badge`, `overview-badge--default`, `overview-card-status`, `overview-card-title`, `theory-card-title`, `overview-card-description`, `theory-card-description`, `overview-card-time`, `overview-card-action`, `overview-card-action--primary`, `overview-empty`, `overview-filter-button`, `overview-pagination`, `overview-page-button`) bestaan al in `src/styles/global.css`.
- De bestaande breakpoints (3 kolommen op desktop, 2 tot 960px, 1 vanaf 640px) en tekstafbraak (`overflow-wrap: anywhere`) vangen 640px en 320px op zonder horizontale scroll. Alle knoppen, zoekveld en paginering zijn minimaal 40px hoog. `src/styles/global.css` hoeft dus niet te worden aangepast.

### 6. Tests

- Maak `__tests__/modules.test.ts` voor `toDisplayModuleItem`, `filterModules` en `formatModuleCountLabel`.
- Werk `__tests__/LearnerModulePicker.test.tsx` bij voor kaartvelden (badge, optioneel `Met certificaat`, beschrijving, studietijd, titel-fallback), zoeken en wissen, paginering (6 per pagina en stabiele fallback-nummers), lege staat, fout en opnieuw proberen, terugnavigatie en hergebruik op `/eindtoets`.
- Werk `__tests__/ModulesScreen.test.tsx` bij zodat gecontroleerd wordt dat alleen echte modules als kaarten verschijnen (geen `Module 3` tot en met `Module 8`), dat zoeken werkt, dat fout en opnieuw proberen werken en dat de knop naar `/modules/:moduleId` navigeert.
- Werk `e2e/login-and-tasks.spec.ts` bij zodat de check op `/modules` controleert dat `modules-card-mod-kraam` de tekst `Inwerken kraamafdeling` bevat en daarna op `module-button-mod-kraam` klikt.

### 7. Controle

- Controleer dat nieuwe en aangepaste codebestanden geen `//` of `/* */` comments bevatten.
- Draai in PowerShell: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`. Alles moet zonder errors en zonder warnings slagen.
- Niet committen en niet pushen.
