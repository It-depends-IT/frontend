# Takenlijst: Eindtoets voor verpleegkundigen (Spec 26)

- [x] 1. Werk `src/services/coursesService.ts` bij voor `MULTIPLE_ANSWER`, `CourseAsset.url`, `CourseQuestion.image` en `option_uuids` in `submitQuestionAnswer`.
- [x] 2. Maak `src/utils/exams.ts` met pure hulpfuncties voor filteren, sorteren, zoeken, tellen en labels van eindtoetsen.
- [x] 3. Maak `src/utils/practiceRunner.ts` met gedeelde teksten, vraagtypelabels, feedbacklogica en veilige asset-URL resolutie voor `CASE` en `TEST`.
- [x] 4. Splits de vraagstap en modals uit `src/screens/CasePracticeScreen.tsx` naar `src/components/PracticeQuestionStep.tsx` en `src/components/PracticeModals.tsx` zonder bestaande `data-testid` attributen te wijzigen.
- [x] 5. Werk `src/screens/CasePracticeScreen.tsx` bij met `routeMode?: 'case' | 'exam'`, automatische `TEST`-herkenning, `MULTIPLE_ANSWER` ondersteuning, `question.image` / `option.image`, lege-achtergrond-overslag, rustige `FAILED`/`COMPLETED` teksten en directe `resetCase` bij `Opnieuw maken`.
- [x] 6. Maak `src/screens/FinalExamModulesScreen.tsx` door `LearnerModulePicker` te hergebruiken voor `/eindtoets`.
- [x] 7. Maak `src/screens/FinalExamOverviewScreen.tsx` voor `/modules/:moduleId/eindtoets` met parallel laden, `TEST`-filter, hervatbanner, voortgangsfilters, zoekbalk, paginering en rustige lege/foutstatussen.
- [x] 8. Werk `src/screens/HomeScreen.tsx` en `src/App.tsx` bij zodat `menu-exam-button` naar `/eindtoets` gaat en de drie beveiligde eindtoetsroutes actief zijn.
- [x] 9. Voeg de benodigde responsieve CSS-regels toe aan `src/styles/global.css` voor vraagafbeeldingen, multi-select checkboxes en 320px/640px zoomveiligheid.
- [x] 10. Werk `__tests__/HomeScreen.test.tsx`, `__tests__/coursesService.test.ts` en `__tests__/CasePracticeScreen.test.tsx` bij en voeg unit- en componenttests toe (`exams.test.ts`, `AppFinalExamRoutes.test.tsx`, `FinalExamModulesScreen.test.tsx`, `FinalExamOverviewScreen.test.tsx`).
- [x] 11. Controleer dat nieuwe en gewijzigde codebestanden geen comments (`//` of `/* */`) bevatten en dat documentatie en UI-teksten schoon Nederlands zonder schuldtaal zijn.
- [x] 12. Draai `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` in `C:\UMCG\frontend` en los eventuele fouten of warnings op.
