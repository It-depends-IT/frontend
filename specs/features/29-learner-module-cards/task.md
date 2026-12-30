# Taken: Spec 25 Modulekaarten voor /modules en /theorie

- [x] `src/utils/theory.ts` bijwerken door `toReadablePlainText` te exporteren voor hergebruik
- [x] `src/utils/modules.ts` aanmaken met `MODULES_PER_PAGE`, `DisplayModuleItem`, `toDisplayModuleItem`, `filterModules` en `formatModuleCountLabel`
- [x] `src/components/LearnerModulePicker.tsx` ombouwen naar het `overview-grid` kaartoverzicht met badge, optioneel `Met certificaat`, beschrijving, studietijd, zoekveld, teller, paginering, lege staat, foutafhandeling en oranje primaire actieknop
- [x] `src/screens/ModulesScreen.tsx` opschonen (`DRAFT_MODULES` en `TARGET_MODULE_COUNT` weg) en via `LearnerModulePicker` renderen
- [x] `src/screens/TheoryModulesScreen.tsx` bijwerken met `subtitle` en `actionLabel="Bekijk theorie"`
- [x] `__tests__/modules.test.ts` aanmaken voor de pure module-helpers
- [x] `__tests__/LearnerModulePicker.test.tsx` bijwerken voor kaarten, zoeken, wissen, paginering, staten en hergebruik
- [x] `__tests__/ModulesScreen.test.tsx` bijwerken voor echte modulekaarten zonder placeholders, zoeken, foutafhandeling en navigatie
- [x] `e2e/login-and-tasks.spec.ts` bijwerken voor `modules-card-mod-kraam` en `module-button-mod-kraam`
- [x] Controleren dat nieuwe en aangepaste codebestanden geen comments bevatten
- [x] In PowerShell draaien: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`
