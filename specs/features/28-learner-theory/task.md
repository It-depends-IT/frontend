# Taken: Spec 24 Theorie bekijken

- [x] `src/services/coursesService.ts` uitbreiden met `CourseItemStatus`, `CourseTheory`, `null`-veilig `listModules()`, `listModuleTheories(moduleId)` en `getModuleTheory(moduleId, theoryId)`
- [x] `src/utils/theory.ts` aanmaken voor sorteren, weergave-omzetting, filteren, tellers en vorige/volgende logica
- [x] `src/components/LearnerModulePicker.tsx` aanmaken als herbruikbare modulekiezer zonder dummy-data
- [x] `src/screens/TheoryModulesScreen.tsx` aanmaken met `LearnerModulePicker`
- [x] `src/screens/TheoryOverviewScreen.tsx` aanmaken met parallel laden, zoekveld, 6 kaarten per pagina, paginering, lege staten en foutafhandeling
- [x] `src/screens/TheoryReaderScreen.tsx` aanmaken met `RichTextContent`, studietijd, fallback als de lijst-call faalt en vorige/volgende/overzicht onderbalk
- [x] `src/screens/HomeScreen.tsx` bijwerken zodat `menu-theory-button` naar `/theorie` navigeert
- [x] `src/App.tsx` bijwerken met de beveiligde routes `/theorie`, `/modules/:moduleId/theories` en `/modules/:moduleId/theories/:theoryId`
- [x] `src/styles/global.css` aanvullen met minimale classes voor de modulekiezer, kaartbeschrijving en het leesscherm (ook op 640px en 320px zonder horizontale scroll)
- [x] Bestaande tests bijwerken (`__tests__/HomeScreen.test.tsx`, `__tests__/coursesService.test.ts`)
- [x] Nieuwe tests toevoegen in `__tests__/` (`theory.test.ts`, `LearnerModulePicker.test.tsx`, `TheoryOverviewScreen.test.tsx`, `TheoryReaderScreen.test.tsx`, `AppTheoryRoutes.test.tsx`)
- [x] Controleren dat nieuwe en aangepaste code geen comments bevatten
- [x] Verificatie draaien in PowerShell: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test`, `pnpm.cmd run build`
