# Takenlijst: Wachtwoord vergeten en resetten (Spec 28)

- [x] 1. Voeg `ResetPasswordPayload`, `requestPasswordReset`, `resetPassword`, uitgebreide `AuthErrorContext` en foutmeldingen voor `forgotPassword` en `resetPassword` toe in `src/services/authService.ts`.
- [x] 2. Voeg `PasswordFieldsErrors` en `validateNewPasswordFields` toe in `src/utils/validation.ts` en hergebruik die in `validateRegisterFields`.
- [x] 3. Sluit `src/components/ForgotPasswordModal.tsx` aan op `TurnstileField` en `requestPasswordReset`, met `forgot-error`, `forgot-success` alleen bij succes en sluitblokkade tijdens verzenden.
- [x] 4. Maak `src/screens/ResetPasswordScreen.tsx` met toestanden voor ontbrekende token, formulier en succes zonder automatische redirect.
- [x] 5. Voeg de publieke route `/reset-password` toe in `src/App.tsx` met redirect naar `defaultRoute` voor ingelogde gebruikers, zonder `/register` of `AuthContext` aan te passen.
- [x] 6. Werk `src/styles/global.css` bij voor `.field-toggle` (40px), `.auth-action-link` en `.link-button:disabled`.
- [x] 7. Werk `__tests__/authService.test.ts`, `__tests__/validation.test.ts` en `__tests__/ForgotPasswordModal.test.tsx` bij en maak `__tests__/ResetPasswordScreen.test.tsx`.
- [x] 8. Controleer dat nieuwe en gewijzigde code geen comments bevat en dat `plan.md` en `task.md` gewone Nederlandse taal gebruiken.
- [x] 9. Draai `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings.
