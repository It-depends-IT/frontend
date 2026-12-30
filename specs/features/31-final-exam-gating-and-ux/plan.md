# Plan: Eindtoets voorwaarden en toetsweergave (Spec 27)

## Doel

De eindtoets gedraagt zich als een echte modulaire eindtoets. Een verpleegkundige kan de eindtoets pas starten nadat alle gepubliceerde oefencasussen (`type === 'CASE'`) van die module zijn afgerond. Wanneer een module precies 1 eindtoets heeft, toont het overzicht een rustig scherm zonder zoekbalk, filters, paginering of losse hervatbanner. Directe links naar een vergrendelde eindtoets worden netjes geblokkeerd zonder toetsvragen op te halen. CMS-beheerders mogen een eindtoets altijd voorvertonen met een rustige melding. Tussentijdse juiste antwoorden in een eindtoets geven een korte bevestiging, terwijl foute antwoorden nog steeds de uitleg van de backend tonen.

## Architectuur en keuzes

### 1. Voorwaardenlogica (`src/utils/exams.ts`)

- Voeg het type `PracticeCasePrerequisite` en de pure functie `getPracticeCasePrerequisite(allModuleCases, canPreviewAsCms)` toe.
- Tel alleen items met `type === 'CASE'` mee als oefencasus. Een oefencasus telt als afgerond bij `progress.status === 'COMPLETED'`.
- Geef `totalPracticeCount`, `completedPracticeCount`, `remainingPracticeCount`, `allPracticeCompleted`, `isUnlocked` en `isCmsBypass` terug.
- Als een module 0 gepubliceerde oefencasussen heeft, is `allPracticeCompleted` waar en wordt de eindtoets nooit geblokkeerd.
- Als `canPreviewAsCms` waar is en oefencasussen nog niet afgerond zijn, is `isUnlocked` waar en `isCmsBypass` waar.
- Alle voortgang komt direct uit live `listModuleCases(moduleId)` antwoorden, zonder tijdelijke of verzonnen voortgang.

### 2. Overzicht eindtoetsen (`src/screens/FinalExamOverviewScreen.tsx`)

- Bewaar de volledige lijst `fetchedCases` uit `listModuleCases(moduleId)` in state en leid zowel `exams` (`type === 'TEST'`, gesorteerd) als `prerequisite` (`getPracticeCasePrerequisite(allCases, hasCmsAccess(user))`) met `useMemo` af.
- Toon de rustige voortgangskaart (`data-testid="exam-prerequisite-card"`) zodra er minimaal 1 eindtoets en minimaal 1 oefencasus is:
  - Koptekst `Oefencasussen: X van Y afgerond` met statuslabel `Voldaan` of `Nog N te gaan`.
  - Als vergrendeld (`!isUnlocked`): korte neutrale uitleg en primaire knop `Verder met oefencasussen` (`data-testid="exam-go-to-cases-button"`) naar `/modules/${moduleId}`.
  - Als `isCmsBypass`: neutrale tekst `Beheerdervoorvertoning: verpleegkundigen moeten eerst alle oefencasussen afronden (X van Y afgerond).`.
  - Als `allPracticeCompleted`: rustige bevestiging `Alle oefencasussen zijn afgerond. Je kunt de eindtoets maken.`.
- Toon bij `moduleData.certificate_enabled === true` en minimaal 1 eindtoets de certificaatnotitie (`data-testid="exam-certificate-note"`).
- Bij precies 1 eindtoets (`displayExams.length === 1`):
  - Verberg filters, teller, zoekbalk, paginering en de losse hervatbanner.
  - Toon de voortgangskaart en 1 eindtoetskaart in een smalle, rustige enkele kolom (`.exam-single-grid`).
- Bij meerdere eindtoetsen (`displayExams.length > 1`):
  - Toon de voortgangskaart boven de bestaande catalogus.
  - Verberg de losse hervatbanner zolang `!isUnlocked`.
  - Behoud filters, zoekbalk, grid en paginering.
- Op elke eindtoetskaart (hergebruikt via een lokale helperfunctie `renderExamCard`):
  - Toon status `Vergrendeld` en schakel de actieknop uit met label `Eindtoets vergrendeld` wanneer `!isUnlocked`.
  - Toon de bestaande status en actielabels wanneer `isUnlocked`.
- Bestaande `data-testid` attributen en de lege/foutstatussen blijven ongewijzigd.

### 3. Directe route-controle (`src/screens/CasePracticeScreen.tsx`)

- Controleer tijdens `loadCase` ook `listModuleCases(moduleId)` wanneer `routeMode === 'exam'` of `fetchedCase.type === 'TEST'`.
  - Bij `routeMode === 'exam'` wordt `listModuleCases(moduleId)` direct parallel meegehaald.
  - Bij `routeMode === 'case'` wordt `listModuleCases(moduleId)` alleen opgehaald als `fetchedCase.type === 'TEST'`, zodat bestaande `CASE`-routes geen extra request doen.
- Bereken `prerequisite` met `getPracticeCasePrerequisite(moduleCases, hasCmsAccess(user))`.
- Wanneer `!prerequisite.isUnlocked`:
  - Roep `getCurrentQuestion`, `startCase` en `saveLastOpenedCaseId` niet aan.
  - Toon het rustige vergrendeld-paneel (`data-testid="exam-locked-state"`) met kop `Eindtoets nog vergrendeld`, voortgangstekst `Rond eerst alle oefencasussen van deze module af (X van Y afgerond) voordat je de eindtoets start.`, secundaire knop `Naar overzicht` (`/modules/${moduleId}/eindtoets`) en primaire knop `Naar oefencasussen` (`/modules/${moduleId}`).
- Wanneer `prerequisite.isCmsBypass` waar is:
  - Geef volledige toegang tot de voorvertoning en toon boven de actieve stap een rustige infobalk (`data-testid="exam-admin-preview-banner"`).
- Voeg voor de zekerheid ook in `handleStartOrRestart` en `handleResetCompletedExam` een guard toe zodat bij `!isUnlocked` geen request wordt verstuurd.
- Bestaand `CASE`-gedrag en bestaande `data-testid` attributen blijven intact.

### 4. Korte feedback bij eindtoetsvragen (`src/utils/practiceRunner.ts`)

- Laat alle feedback voor `CASE` onveranderd.
- Bij `isExam === true` in `getFeedbackContent`:
  - `feedback.outcome === 'next'`: geef altijd `title: 'Antwoord goedgekeurd'` en `html: 'Je antwoord is juist. Ga door naar de volgende vraag.'` terug, zonder lange uitleg uit de backend.
  - `feedback.outcome === 'completed'`: behoud `'Juist antwoord - eindtoets afgerond'` en de bestaande fallback (met backend uitleg als die aanwezig is).
  - `feedback.outcome === 'failed'`: behoud `'Nog niet behaald'` en toon `feedback.explanation` (of de rustige fallback).

### 5. Styling (`src/styles/global.css`)

- Voeg `:hover:not(:disabled)` en `:disabled` regels toe aan `.overview-card-action` zodat vergrendelde knoppen rustig en duidelijk uitgeschakeld zijn.
- Voeg minimale, toegankelijke styles toe voor `.overview-card-status--locked`, `.exam-prerequisite-*`, `.exam-single-grid`, `.exam-certificate-note` en `.exam-locked-*`.
- Gebruik bestaande kleurvariabelen, zorg dat alle klikbare knoppen minimaal 48px hoog blijven en voorkom horizontale overflow op 320px en 640px.

## Testplan

- `__tests__/exams.test.ts`:
  - Test `getPracticeCasePrerequisite` voor 0 oefencasussen, deels afgerond, alles afgerond, `DOING`/`FAILED`/`EXTENDED` als nog openstaand, en CMS-beheerder bypass (ook wanneer alles al afgerond is).
- `__tests__/FinalExamOverviewScreen.test.tsx`:
  - Werk de bestaande multi-exam test bij met een afgeronde `CASE` zodat filters, zoekbalk, paginering en hervatbanner in ontgrendelde staat getest blijven.
  - Voeg tests toe voor: vergrendelde multi-exam weergave, 1 eindtoets vergrendeld met certificaatnotitie, 1 eindtoets ontgrendeld zonder filters/zoekbalk/paginering/hervatbanner, 1 eindtoets met status `DOING` zonder losse hervatbanner, module met 0 oefencasussen (niet vergrendeld), en CMS-beheerder voorvertoning.
- `__tests__/CasePracticeScreen.test.tsx`:
  - Voeg `listModuleCases` mock toe voor bestaande `TEST`-tests.
  - Voeg tests toe voor directe blokkade via `/modules/:moduleId/eindtoets/:caseId` en via `/modules/:moduleId/cases/:caseId` voor een `TEST` (controleer dat `startCase` en `getCurrentQuestion` niet worden aangeroepen), CMS-beheerder voorvertoning met `exam-admin-preview-banner`, en korte bevestiging (`Antwoord goedgekeurd`) bij een juist tussentijds antwoord terwijl `Nog niet behaald` wel de uitleg van de backend toont.
- Controleer op nul comments in nieuwe en aangepaste codebestanden.
- Draai `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings.
