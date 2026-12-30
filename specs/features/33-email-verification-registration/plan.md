# Plan: Registratie en e-mailverificatie (Spec 29)

## Doel

Het registratiescherm (`/register`) laten aansluiten op de live backend (geen wachtwoord meer tijdens aanmelden, maar een bevestigingsmail met link), het scherm `/verify-email` toevoegen zodat nieuwe gebruikers hun e-mailadres bevestigen en een wachtwoord kiezen (`POST /api/auth/email/verify`), en opnieuw versturen van een bevestigingsmail (`POST /api/auth/email/resend`) aanbieden op zowel `/register` als `/verify-email`.

## Aanpak per onderdeel

### 1. API-laag (`src/services/authService.ts` en `src/context/AuthContext.tsx`)

- `RegisterPayload` aanpassen naar `{ email: string; name_first?: string; name_last?: string }` zonder `password`.
- `register(payload, turnstileToken)` alleen `{ email, name_first?, name_last? }` laten sturen naar `POST /api/auth/register` met verplichte header `X-Turnstile-Token`. Lege voor- en achternamen blijven weg.
- `registerAndLogin` verwijderen, omdat er bij registratie nog geen wachtwoord bestaat.
- `VerifyEmailPayload` toevoegen met `{ token: string; password: string; password_confirmation: string }`.
- `verifyEmail(payload, turnstileToken)` toevoegen voor `POST /api/auth/email/verify`.
- `resendVerificationEmail(email, turnstileToken)` toevoegen voor `POST /api/auth/email/resend` met `{ email: email.trim() }`.
- `AuthErrorContext` uitbreiden met `'verifyEmail' | 'resendVerification'`.
- `mapAuthError` uitbreiden:
  - `verifyEmail` met `401`: `Deze bevestigingslink is ongeldig of verlopen. Vraag een nieuwe bevestigingsmail aan.`
  - `verifyEmail` met `403`: bestaande melding `Dit account is inactief. Neem contact op met je leidinggevende of beheerder.`
  - `verifyEmail` met `422`: `Controleer je gekozen wachtwoord en bevestiging.`
  - `register` met `409`: bestaande melding `Er bestaat al een account met dit e-mailadres.` behouden.
- In `src/context/AuthContext.tsx`: `registerAccount` optioneel maken in `AuthContextValue` en vereenvoudigen zodat die alleen `register(payload, turnstileToken)` aanroept zonder automatisch in te loggen. Bestaande unit-test mocks in `__tests__/` blijven zo werken zonder typefouten.

### 2. Validatie (`src/utils/validation.ts`)

- `RegisterInputValues` en `RegisterFieldErrors` aanpassen zodat ze alleen `nameFirst`, `nameLast` en `email` bevatten.
- `validateRegisterFields` alleen nog naam-lengtes (maximaal 255) en werkmailadres laten controleren.
- Bestaande `validateNewPasswordFields` ongewijzigd hergebruiken in `VerifyEmailScreen`.

### 3. Registratiescherm (`src/screens/RegisterScreen.tsx`)

- Wachtwoordvelden en ongebruikte `onTwoFactorRequired`-prop verwijderen.
- Hero-punten bijwerken zodat duidelijk is dat je aanmeldt met je werkmailadres en je wachtwoord via de link in de e-mail kiest.
- Formulier roept `register` direct aan met alleen `{ email, name_first?, name_last? }` en een Turnstile-token.
- Na succes (`201`) de rustige bevestiging (`data-testid="register-success"`) tonen met het ingevulde e-mailadres, uitleg om inbox en ongewenste e-mail te controleren, een secundaire knop `Bevestigingsmail opnieuw versturen` (`data-testid="register-resend-button"`), een `<TurnstileField>` voor een nieuw token en de primaire knop `Naar inloggen` (`data-testid="login-link"`).
- Bij een `409`-fout of via de link `Geen bevestigingsmail ontvangen? Opnieuw versturen` (`data-testid="open-resend-link"`) kan de gebruiker overschakelen naar het resend-formulier met het e-mailadres al ingevuld. De bevestigingsmelding na handmatig opnieuw versturen verraadt niet of het e-mailadres bestaat.
- Geen automatische login of redirect.

### 4. E-mailverificatiescherm (`src/screens/VerifyEmailScreen.tsx` en `src/App.tsx`)

- Publieke route `/verify-email` toevoegen in `src/App.tsx`. Ingelogde gebruikers worden met `replace` doorgestuurd naar `defaultRoute`.
- Opgebouwd met `AuthSplitLayout` in dezelfde stijl als `LoginScreen` en `ResetPasswordScreen`.
- Queryparameter `token` lezen met `useSearchParams` en trimmen.
- Gedeelde lokale subcomponent voor het opnieuw versturen van de bevestigingsmail (e-mailveld, `TurnstileField`, foutmelding, neutrale succesmelding, knop `Bevestigingsmail opnieuw versturen` en link `Naar inloggen`).
- Drie toestanden:
  - Ontbrekende of lege token (`data-testid="verify-token-missing"`): rustige uitleg met direct het resend-formulier en de link `Naar inloggen`.
  - Formulier met token: kop `Account bevestigen`, subtitel `Kies een wachtwoord van minimaal 8 tekens om je account te activeren.`, velden `Wachtwoord` (`verify-password-input`) en `Wachtwoord bevestigen` (`verify-password-confirm-input`) met `secureTextEntry` en `autoComplete="new-password"`, `TurnstileField`, foutmelding (`verify-error`, `role="alert"`), knop `Account activeren` (`verify-submit-button`) en link `Terug naar inloggen`. Bij `401` (ongeldige of verlopen link) blijft `verify-error` zichtbaar en verschijnt een secundaire knop (`verify-open-resend-button`) om direct een nieuwe bevestigingsmail aan te vragen.
  - Succes (`data-testid="verify-success"`): wachtwoordvelden leegmaken in state, melding `Je account is bevestigd en je wachtwoord is ingesteld. Je kunt nu inloggen.` (`role="status"`) en primaire link `Naar inloggen` (`/login`). Geen automatische redirect.

### 5. Styling (`src/styles/global.css`)

- Klasse `.auth-secondary-button` toevoegen (minimaal 48px hoog, duidelijke focusring en disabled-stijl) in lijn met de bestaande secundaire knoppen.
- `.footer-link-wrap` laten teruglopen (`flex-wrap: wrap; text-align: center`) en `.form-row` onder 480px onder elkaar zetten, zodat teksten bij 320px en 400% zoom niet buiten beeld lopen.

## Testplan

- `__tests__/authService.test.ts`: `registerAndLogin`-tests vervangen door tests voor `register` zonder password (inclusief Turnstile-token), `verifyEmail`, `resendVerificationEmail` en `mapAuthError` voor `verifyEmail` (`401`, `403`, `422`) en `resendVerification`.
- `__tests__/AuthContext.test.tsx`: `registerAccount`-test aanpassen zodat hij controleert dat `authService.register` wordt aangeroepen en `user` `none` blijft.
- `__tests__/validation.test.ts`: `validateRegisterFields`-tests aanpassen naar alleen voornaam, achternaam en werkmailadres (zonder wachtwoordvelden).
- `__tests__/RegisterScreen.test.tsx`: bijwerken voor de flow zonder wachtwoord, succesweergave met opnieuw versturen en `Naar inloggen`, `409`- en `422`-fouten, en het losse resend-formulier.
- `__tests__/VerifyEmailScreen.test.tsx`: nieuw testbestand voor ontbrekende/lege token met resend-formulier, lokale wachtwoordvalidatie, succesvol activeren zonder automatische redirect, `401` met optie om opnieuw te versturen, `403`, `422`, Turnstile-fout en route-redirect voor ingelogde gebruikers.
- Afronden met `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build` zonder errors en zonder warnings.
