# Takenlijst: Registratie en e-mailverificatie (Spec 29)

- [x] 1. Werk `src/services/authService.ts` bij: verwijder `password` uit `RegisterPayload` en verwijder `registerAndLogin`, voeg `VerifyEmailPayload`, `verifyEmail`, `resendVerificationEmail` en foutmeldingen voor `verifyEmail` en `resendVerification` toe.
- [x] 2. Werk `src/context/AuthContext.tsx` bij: maak `registerAccount` optioneel en laat het alleen `register(payload, turnstileToken)` aanroepen zonder inloggen.
- [x] 3. Werk `src/utils/validation.ts` bij: haal wachtwoordvelden uit `RegisterInputValues`, `RegisterFieldErrors` en `validateRegisterFields`.
- [x] 4. Werk `src/screens/RegisterScreen.tsx` bij: verwijder wachtwoordvelden, pas hero-punten aan, roep `register` aan, toon succesweergave met `register-resend-button` en bied opnieuw versturen ook aan via een link en na een `409`-fout.
- [x] 5. Maak `src/screens/VerifyEmailScreen.tsx` met toestanden voor ontbrekende token (inclusief resend-formulier), wachtwoordformulier (met resend-optie bij `401`) en succesweergave zonder automatische redirect.
- [x] 6. Voeg de publieke route `/verify-email` toe in `src/App.tsx` met redirect naar `defaultRoute` voor ingelogde gebruikers.
- [x] 7. Werk `src/styles/global.css` bij met `.auth-secondary-button`, `flex-wrap` op `.footer-link-wrap` en mobiele stacking voor `.form-row`.
- [x] 8. Werk `__tests__/authService.test.ts`, `__tests__/AuthContext.test.tsx`, `__tests__/validation.test.ts` en `__tests__/RegisterScreen.test.tsx` bij en maak `__tests__/VerifyEmailScreen.test.tsx`.
- [x] 9. Controleer dat nieuwe en aangepaste code geen comments bevat en dat `plan.md` en `task.md` gewone Nederlandse taal gebruiken zonder em dashes, en dashes of emojis.
- [x] 10. Draai `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings.
