# Plan: Eindtoets voor verpleegkundigen (Spec 26)

## Doel

Een ingelogde verpleegkundige klikt op "Eindtoets" in `/menu`, kiest een module op `/eindtoets`, bekijkt de gepubliceerde eindtoetsen van die module op `/modules/:moduleId/eindtoets` en maakt een eindtoets stap voor stap via live endpoints uit `/api/courses`. Daarbij worden `MULTIPLE_ANSWER` vragen (met checkboxes en `option_uuids`) en afbeeldingen op zowel vragen als antwoordopties (`url ?? path`) ondersteund.

## Architectuur en keuzes

### 1. API-laag (`src/services/coursesService.ts`)

- Breid `QuestionType` uit met `'MULTIPLE_ANSWER'`.
- Maak `path` en `url` beide optioneel op `CourseAsset` zodat live `Asset` objecten met `url` en oudere objecten met `path` werken.
- Voeg optioneel `image?: CourseAsset | null` toe op `CourseQuestion`.
- Laat `submitQuestionAnswer` zowel een enkele `optionUuid` (`string`) als een lijst (`string[]`) accepteren: bij een string sturen we `{ option_uuid }`, bij een array sturen we `{ option_uuids }`. Zo blijven bestaande aanroepen en tests intact.
- Alle requests blijven via `apiRequest` met `credentials: 'include'` lopen, zonder Bearer tokens en zonder fallback data.

### 2. Gedeelde hulplogica voor eindtoetsen en runner

- Nieuwe pure helper `src/utils/exams.ts` voor `/modules/:moduleId/eindtoets`:
  - `EXAMS_PER_PAGE = 6`
  - Sorteren op `sort_index` en omzetten naar kaartdata met hergebruik van `normalizeEstimatedStudyTime` en `toReadablePlainText` uit `src/utils/theory.ts`.
  - Voortgangsfilters: `Alle`, `Nog niet gestart`, `Gestart` (inclusief `DOING`, `EXTENDED` en `FAILED` zodat de aantallen altijd kloppen) en `Behaald` (`COMPLETED`).
  - Zoekfunctie op titel en platte beschrijving.
  - Tellerlabel (`X van Y eindtoets` / `X van Y eindtoetsen`), statuslabels, actielabels (`Start eindtoets`, `Hervatten`, `Opnieuw maken`, `Bekijk resultaat`) en hervatbanner alleen voor `DOING` of `EXTENDED`.
- Nieuwe pure helper `src/utils/practiceRunner.ts` voor de gedeelde casus- en eindtoetsrunner:
  - Vraagtypelabels (`MULTIPLE_ANSWER` krijgt `Kies alle juiste antwoorden`).
  - Veilige asset-URL resolutie via `sanitizeAssetUrl(asset?.url ?? asset?.path)`.
  - Controle op aanwezige achtergrondtekst via `isRichTextEmpty` uit `src/utils/richText.ts`.
  - Teksten voor zowel `CASE` als `TEST` zonder schuldtaal bij een fout antwoord (alleen rustige woorden zoals `Nog niet behaald`, `Opnieuw proberen` en `Eindtoets behaald`).
  - Feedbackteksten en knopteksten voor beide modi, waarbij bestaand `CASE`-gedrag gelijk blijft.

### 3. Routes en menu

- In `src/screens/HomeScreen.tsx` navigeert `data-testid="menu-exam-button"` naar `/eindtoets`.
- In `src/App.tsx` worden drie beveiligde routes toegevoegd met exact dezelfde login- en 2FA-redirect als `/modules` en `/theorie`:
  - `/eindtoets` -> `FinalExamModulesScreen`
  - `/modules/:moduleId/eindtoets` -> `FinalExamOverviewScreen`
  - `/modules/:moduleId/eindtoets/:caseId` -> `CasePracticeScreen` met `routeMode="exam"`
- De bestaande route `/modules/:moduleId/cases/:caseId` blijft `CasePracticeScreen` gebruiken (standaard `routeMode="case"`). Zodra `caseData.type === 'TEST'` binnenkomt schakelt de runner automatisch naar de eindtoetsteksten en stuurt `Naar overzicht` naar `/modules/:moduleId/eindtoets`.

### 4. Schermen en componenten

- `src/screens/FinalExamModulesScreen.tsx`: dunne wrapper rond `LearnerModulePicker` (Spec 25 kaartlayout) met de voorgeschreven teksten en doelroute `/modules/:moduleId/eindtoets`.
- `src/screens/FinalExamOverviewScreen.tsx`:
  - `AppHeader` (`variant="nurse"`, titel = moduletitel of `Eindtoets`), teruglink `← Terug naar modules` naar `/eindtoets`.
  - Parallel laden van `getModule` en `listModuleCases` met stale-request beveiliging via `requestIdRef`.
  - Filteren op `item.type === 'TEST'` in `sort_index`-volgorde.
  - Eenvoudige laad-, fout- en lege statussen met `role="status"` en `role="alert"`.
  - Hervatbanner (`Verder met: <title>` + `Hervatten`) alleen wanneer een eindtoets `DOING` of `EXTENDED` is.
  - Voortgangsfilters met aantallen, teller, zoekveld (`type="search"`, placeholder `Zoek op eindtoets…`), kaartgrid (`overview-grid`, 6 per pagina) en paginering.
- Gedeelde runner rond `src/screens/CasePracticeScreen.tsx`:
  - Extraheren van de vraagstap naar `src/components/PracticeQuestionStep.tsx` en de modals naar `src/components/PracticeModals.tsx` zodat de code overzichtelijk blijft en niets wordt gekopieerd.
  - Bestaande `data-testid` attributen blijven intact.
  - `saveLastOpenedCaseId` wordt alleen aangeroepen voor `CASE`-items zodat een geopende eindtoets de laatst geopende oefencasus niet overschrijft.
  - In `TEST`-modus wordt de achtergrondstap overgeslagen als `background_text` leeg is; de introknop (`Start eindtoets`) start de toets dan direct via `startCase`.
  - `MULTIPLE_ANSWER` gebruikt `role="group"` met `role="checkbox"` knoppen, `aria-checked`, een zichtbare instructie `Kies alle juiste antwoorden.` en een vaste checkbox-indicator zodat de layout niet verschuift.
  - `question.image` en `option.image` worden getoond via `sanitizeAssetUrl(image?.url ?? image?.path)`.
  - Bij `FAILED` in `TEST`-modus verschijnt een rustige melding `Nog niet behaald` (met eventuele backend-uitleg) plus `Naar overzicht` en `Opnieuw proberen` (`POST .../start`).
  - Bij `COMPLETED` in `TEST`-modus verschijnt `Eindtoets behaald`, een korte bevestiging, optioneel `Achtergrond teruglezen` (alleen bij aanwezige achtergrondtekst of begrippen), `Opnieuw maken` (roept direct `resetCase` en daarna `getCurrentQuestion` aan) en `Naar overzicht`.

### 5. Styling en toegankelijkheid (`src/styles/global.css`)

- Minimale uitbreidingen op bestaande `.case-*` classes voor:
  - `.case-question-image` (responsief, geen horizontale overflow bij 320px).
  - `.case-question-instruction`.
  - `.case-option-checkbox` en `.case-option-checkbox--checked` (vaste maat, geen layout shift).
  - `.case-completed-review-row` voor de optionele terugleesknop op de afrondstap.
  - `.case-option-image` met `max-width: min(280px, 100%)` en `height: auto`, plus `min-width: 0` op `.case-option-body` en `overflow-wrap: anywhere` op `.case-option-text` en `.case-question-title`.
- Alle klikbare doelen blijven minimaal 40px hoog (filterknoppen 40px, knoppen en zoekveld 48px, antwoordopties 64px).

## Testplan

- Bestaande tests bijwerken:
  - `__tests__/HomeScreen.test.tsx`: controleren dat klikken op `menu-exam-button` naar `/eindtoets` navigeert.
  - `__tests__/coursesService.test.ts`: controleren dat `submitQuestionAnswer` met een array `{ option_uuids: [...] }` verstuurt en dat `CourseAsset.url` en `CourseQuestion.image` types kloppen.
- Nieuwe tests toevoegen:
  - `__tests__/exams.test.ts`: unit tests voor sorteren, filters, aantallen, zoeken, tellerlabel en status/actielabels.
  - `__tests__/AppFinalExamRoutes.test.tsx`: auth- en 2FA-redirects voor `/eindtoets`, `/modules/:moduleId/eindtoets` en `/modules/:moduleId/eindtoets/:caseId`, plus `type === 'TEST'` op `/modules/:moduleId/cases/:caseId`.
  - `__tests__/FinalExamModulesScreen.test.tsx`: hergebruik van `LearnerModulePicker` met live modules en navigatie naar `/modules/:moduleId/eindtoets`.
  - `__tests__/FinalExamOverviewScreen.test.tsx`: filteren op `TEST`, voortgangsfilters, zoeken, paginering, hervatbanner, laad-, fout- en lege toestanden, en geen dummykaarten.
  - Uitbreiding van `__tests__/CasePracticeScreen.test.tsx`: `TEST`-modus op beide routes, overslaan van lege achtergrondstap, `MULTIPLE_ANSWER` multi-select met `option_uuids`, `question.image` en `option.image` via `url ?? path`, `FAILED` (`Nog niet behaald` + `Opnieuw proberen` via `startCase`), en `COMPLETED` (`Eindtoets behaald` + optionele `Achtergrond teruglezen` + `Opnieuw maken` via `resetCase`).
- Eindcontroles in PowerShell: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings.
