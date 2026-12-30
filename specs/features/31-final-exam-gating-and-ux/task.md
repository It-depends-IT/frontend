# Takenlijst: Eindtoets voorwaarden en toetsweergave (Spec 27)

- [x] 1. Voeg `PracticeCasePrerequisite` en `getPracticeCasePrerequisite` toe aan `src/utils/exams.ts`.
- [x] 2. Pas `getFeedbackContent` in `src/utils/practiceRunner.ts` aan zodat een juist tussentijds eindtoetsantwoord altijd `Antwoord goedgekeurd` toont zonder lange backend-uitleg, terwijl `failed`, `completed` en alle `CASE`-feedback intact blijven.
- [x] 3. Werk `src/screens/FinalExamOverviewScreen.tsx` bij met live voorwaardenkaart, certificaatnotitie, rustige 1-eindtoets weergave, vergrendelde multi-exam weergave en CMS-beheerder melding.
- [x] 4. Werk `src/screens/CasePracticeScreen.tsx` bij met directe route-controle via `listModuleCases(moduleId)`, vergrendeld-staat zonder `startCase` of `getCurrentQuestion`, en CMS-beheerder voorvertoning-banner.
- [x] 5. Voeg de benodigde CSS-regels en disabled-state toe in `src/styles/global.css` met ondersteuning voor 320px/640px zoom en knoppen van minimaal 40px.
- [x] 6. Werk `__tests__/exams.test.ts`, `__tests__/FinalExamOverviewScreen.test.tsx` en `__tests__/CasePracticeScreen.test.tsx` bij en voeg tests toe voor alle acceptatiecriteria.
- [x] 7. Controleer dat er geen comments in nieuwe of aangepaste codebestanden staan en geen schuldtaal of ongewenste leestekens in teksten voorkomen.
- [x] 8. Draai `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` in `C:\UMCG\frontend` zonder errors en zonder warnings.
