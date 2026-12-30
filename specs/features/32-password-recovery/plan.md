# Plan: Wachtwoord vergeten en resetten (Spec 28)

## Doel

De bestaande modal "Wachtwoord vergeten?" koppelen aan de live backend (`POST /api/auth/password/forgot`) en een nieuw scherm toevoegen op `/reset-password` (`POST /api/auth/password/reset`). Zo kunnen gebruikers zelf een herstellink aanvragen en een nieuw wachtwoord instellen.

## Aanpak per onderdeel

### 1. API-laag (`src/services/authService.ts`)

- Type `ResetPasswordPayload` toevoegen met exact de velden `token`, `password` en `password_confirmation`.
- Functie `requestPasswordReset(email, turnstileToken)` toevoegen die `POST /api/auth/password/forgot` aanroept met `{ email: email.trim() }` en header `X-Turnstile-Token`.
- Functie `resetPassword(payload, turnstileToken)` toevoegen die `POST /api/auth/password/reset` aanroept met `{ token: payload.token.trim(), password: payload.password, password_confirmation: payload.password_confirmation }` en header `X-Turnstile-Token`.
- `AuthErrorContext` uitbreiden met `'forgotPassword' | 'resetPassword'`.
- `mapAuthError` aanvullen:
  - Bij `resetPassword` en `401`: `Deze herstellink is ongeldig of verlopen. Vraag een nieuwe herstellink aan.`
  - Bij `resetPassword` en `422`: `Controleer je nieuwe wachtwoord en bevestiging.`
  - Bestaande meldingen voor `TurnstileError`, `0`, `400`, `503`, `403`, `401`, `409`, `422` en de standaardmelding blijven zoals ze zijn.

### 2. Gedeelde wachtwoordvalidatie (`src/utils/validation.ts`)

- Type `PasswordFieldsErrors` en functie `validateNewPasswordFields(password, passwordConfirm)` toevoegen zodat Spec 29 die later kan hergebruiken.
- Controles met vaste Nederlandse meldingen:
  - leeg wachtwoord: `Kies een wachtwoord.`
  - korter dan 8 tekens: `Wachtwoord moet minimaal 8 tekens lang zijn.`
  - langer dan 128 tekens: `Wachtwoord mag maximaal 128 tekens lang zijn.`
  - lege bevestiging: `Herhaal je wachtwoord.`
  - ongelijke bevestiging: `De wachtwoorden komen niet overeen.`
- `validateRegisterFields` deze helper laten gebruiken zodat registratie en wachtwoordreset dezelfde regels delen.

### 3. Modal wachtwoord vergeten (`src/components/ForgotPasswordModal.tsx`)

- `<TurnstileField ref={turnstileRef} />` in het formulier plaatsen wanneer de modal open is.
- Bij verzenden na clientvalidatie:
  - Verzenden vergrendelen (`isSubmitting`), oude foutmelding wissen, Turnstile-token opvragen en `requestPasswordReset(trimmed, turnstileToken)` aanroepen.
  - Alleen bij een geslaagde aanroep `data-testid="forgot-success"` tonen met: `Herstelaanvraag verwerkt. Als er een account bestaat met dit e-mailadres, ontvang je een e-mail. Controleer ook je ongewenste e-mail.`
  - Bij een fout `data-testid="forgot-error"` met `role="alert"` tonen via `mapAuthError(err, 'forgotPassword')` en geen succesmelding laten zien.
- Sluiten via backdrop, Escape of `Terug naar inloggen` blokkeren tijdens het verzenden en de knop visueel uitschakelen.
- Bij sluiten alle invoer en meldingen weer leegmaken.
- Bestaande `data-testid` attributen (`forgot-password-modal`, `forgot-email-input`, `forgot-submit-button`, `forgot-success`, `forgot-close-link`) blijven gelijk.

### 4. Scherm nieuw wachtwoord (`src/screens/ResetPasswordScreen.tsx` en `src/App.tsx`)

- Publieke route `/reset-password` toevoegen in `src/App.tsx`: ingelogde gebruikers gaan met `replace` naar `defaultRoute`, verder wordt `<ResetPasswordScreen />` getoond.
- `/register` en `AuthContext` blijven met rust gelaten (Spec 29).
- Scherm opbouwen met `AuthSplitLayout` en dezelfde rustige hero-tekst als `LoginScreen`.
- Queryparameter `token` lezen via `useSearchParams` en trimmen.
- Drie duidelijke toestanden:
  - Zonder token (`data-testid="reset-token-missing"`): rustige uitleg dat de herstellink niet compleet of geldig is, met een primaire link `Naar inloggen` (`/login`, `data-testid="reset-login-link"`).
  - Formulier met token: kop `Nieuw wachtwoord instellen`, subtitel `Kies een nieuw wachtwoord van minimaal 8 tekens.`, velden `Nieuw wachtwoord` (`reset-password-input`) en `Wachtwoord bevestigen` (`reset-password-confirm-input`) met `secureTextEntry` en `autoComplete="new-password"`, `<TurnstileField ref={turnstileRef} />`, optionele foutmelding (`reset-error`, `role="alert"`), knop `Wachtwoord opslaan` (`reset-submit-button`) en link `Terug naar inloggen` (`reset-login-link`).
  - Succes (`data-testid="reset-success"`): wachtwoordvelden in state leegmaken, rustige melding `Je wachtwoord is gewijzigd. Je kunt nu inloggen met je nieuwe wachtwoord.` (`role="status"`) en primaire link `Naar inloggen` (`/login`, `data-testid="reset-login-link"`). Geen automatische redirect.

### 5. Styling (`src/styles/global.css`)

- Minimale hoogte van `.field-toggle` verhogen van `36px` naar `40px` zodat alle knoppen op het reset-scherm minimaal 40px hoog zijn.
- Klasse `.auth-action-link` toevoegen om onderstreping weg te halen bij primaire navigatielinks (`<Link className="primary-button auth-action-link">`).
- `.link-button:disabled` toevoegen zodat de uitgeschakelde sluitknop in `ForgotPasswordModal` tijdens verzenden rustig en duidelijk oogt.

## Testplan

- `__tests__/authService.test.ts`: tests voor `requestPasswordReset` (payload met alleen `{ email }` en `turnstileToken`), `resetPassword` (payload met alleen `{ token, password, password_confirmation }` en `turnstileToken`) en `mapAuthError` voor `forgotPassword` en `resetPassword` (`401`, `422`, Turnstile-fouten).
- `__tests__/validation.test.ts`: tests voor `validateNewPasswordFields` (leeg, te kort, te lang, lege bevestiging, ongelijk, geldig).
- `__tests__/ForgotPasswordModal.test.tsx`: bestaande tests aanpassen op mock Turnstile en `requestPasswordReset`, plus extra checks voor foutafhandeling (`forgot-error`, geen `forgot-success`), Turnstile-fout en niet kunnen sluiten tijdens verzenden.
- `__tests__/ResetPasswordScreen.test.tsx`: nieuw testbestand voor ontbrekende token, lege of spaties-only token, clientvalidatie, succesvol resetten zonder automatische redirect, `401` verlopen/ongeldige link, `422`, Turnstile-fout en route-redirect in `App` voor ingelogde gebruikers.
- Aan het eind controleren met `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`.
