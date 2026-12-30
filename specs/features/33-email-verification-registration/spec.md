# Registratie en e-mailverificatie

## Goal

Align `/register` with the live backend registration flow (no password during sign-up, verification email sent instead), add `/verify-email` so new users verify their email address and choose their password (`POST /api/auth/email/verify`), and allow resending a lost verification email (`POST /api/auth/email/resend`).

## Context

- The live backend updated `/api/auth/register` (`RegisterRequest` with `additionalProperties: false`):
  - `POST /api/auth/register`
    - Required header: `X-Turnstile-Token` (plus `Origin`).
    - Body: `{ email: string, name_first?: string | null, name_last?: string | null }`. No `password` field is accepted anymore.
    - Responses: `201 Created`, `409 Conflict` (address already registered, even before verification), `422 Unprocessable Entity` (unknown company email domain or invalid fields).
    - Creates the user and emails a verification token linking to `<origin>/verify-email?token=<token>`.
  - `POST /api/auth/email/verify`
    - Required header: `X-Turnstile-Token`.
    - Body (`additionalProperties: false`): `{ token: string (1-255), password: string (8-128), password_confirmation: string (8-128) }`.
    - Responses: `204 No Content`, `401 Unauthorized` (invalid/expired token), `403 Forbidden` (inactive account), `422 Unprocessable Entity` (validation or password mismatch).
    - Verifies the email, sets the password, and grants the company's default roles so the user can log in.
  - `POST /api/auth/email/resend`
    - Required header: `X-Turnstile-Token` (plus `Origin`).
    - Body (`additionalProperties: false`): `{ email: string }`.
    - Response: always `204 No Content` (rate limited to 1 email per minute; token valid for 24 hours; links to `<origin>/verify-email?token=<token>`).
- Currently `src/screens/RegisterScreen.tsx` and `src/services/authService.ts` still send `password` to `/api/auth/register` and immediately try to call `login(...)` via `registerAndLogin`, which fails against the live backend.
- Spec 28 (`28-password-recovery`) adds `validateNewPasswordFields` in `src/utils/validation.ts`, which `/verify-email` can reuse directly.

## Constraints

- Route URL for email verification must be `/verify-email` reading `?token=` from the query string, matching the backend email link.
- Send only the exact fields accepted by the OpenAPI schemas (`additionalProperties: false`).
- All three endpoints require `X-Turnstile-Token` via `TurnstileField`.
- Never auto-log in after `POST /api/auth/register` (no password exists yet) and never auto-redirect after `POST /api/auth/email/verify` succeeds.
- Keep `POST /api/auth/email/resend` confirmation non-enumerating.
- All user-facing copy must be in plain, literal Dutch with no guilt wording.
- Responsive across desktop (>= 900px), mobile (< 900px), and 200%/400% zoom with zero horizontal overflow.
- All clickable controls must be at least 40px tall.
- Zero code comments (`//` or `/* */`) in new or modified code files.
- No new packages.

## Requirements

### API layer (`src/services/authService.ts` and `src/context/AuthContext.tsx`)

- Update `RegisterPayload` to `{ email: string; name_first?: string; name_last?: string }` (remove `password`).
- Update `register(payload, turnstileToken)` to send only `{ email, name_first?, name_last? }` to `POST /api/auth/register`.
- Remove obsolete `registerAndLogin` (and remove or simplify `registerAccount` in `AuthContext` so `RegisterScreen` calls `register` cleanly without attempting immediate login).
- Add `VerifyEmailPayload` (`{ token: string; password: string; password_confirmation: string }`).
- Add `verifyEmail(payload: VerifyEmailPayload, turnstileToken: string): Promise<void>` calling `POST /api/auth/email/verify`.
- Add `resendVerificationEmail(email: string, turnstileToken: string): Promise<void>` calling `POST /api/auth/email/resend` with `{ email: email.trim() }`.
- Extend `AuthErrorContext` with `'verifyEmail' | 'resendVerification'` and update `mapAuthError`:
  - `verifyEmail` + `401`: `Deze bevestigingslink is ongeldig of verlopen. Vraag een nieuwe bevestigingsmail aan.`
  - `verifyEmail` + `403`: `Dit account is inactief. Neem contact op met je leidinggevende of beheerder.`
  - `verifyEmail` + `422`: `Controleer je gekozen wachtwoord en bevestiging.`
  - `register` + `409`: keep `Er bestaat al een account met dit e-mailadres.` (and let the user easily resend verification if they have not verified yet).

### Validation (`src/utils/validation.ts`)

- Update `RegisterInputValues`, `RegisterFieldErrors`, and `validateRegisterFields` to validate `nameFirst`, `nameLast`, and `email` only (no password fields on `/register`).
- Reuse `validateNewPasswordFields` from Spec 28 on `/verify-email`.

### Registration screen (`src/screens/RegisterScreen.tsx`)

- Remove the password and password-confirm inputs from `/register` and update the hero bullets so they explain that you register with your work email and set your password via the verification link in your inbox.
- On submit: validate `nameFirst`, `nameLast`, `email`, get a Turnstile token, and call `register(...)`.
- On success (`201`): show a calm confirmation view (`data-testid="register-success"`) explaining that a verification email has been sent to the entered address (`Controleer je inbox en ongewenste e-mail om je account te bevestigen en je wachtwoord in te stellen.`), with:
  - a secondary button `Bevestigingsmail opnieuw versturen` (`data-testid="register-resend-button"`) that calls `resendVerificationEmail(email, turnstileToken)` and shows a calm status message (`Bevestigingsmail opnieuw verstuurd. Controleer je inbox en ongewenste e-mail.`).
  - a primary button `Naar inloggen` navigating to `/login`.
- Also offer a calm toggle or link on `/register` (e.g. `Geen bevestigingsmail ontvangen? Opnieuw versturen`) or in the `409` flow so someone who already registered without verifying can resend the verification email without getting stuck.

### Verify email screen (`src/screens/VerifyEmailScreen.tsx` and `src/App.tsx`)

- Add public route `/verify-email` in `src/App.tsx` (if `user` is already logged in, redirect to `defaultRoute`).
- Render inside `AuthSplitLayout` matching `LoginScreen` and `ResetPasswordScreen`.
- Read `token` from `?token=` (`useSearchParams`).
- Missing or empty token state (`data-testid="verify-token-missing"`):
  - Show a calm message explaining that the verification link is incomplete or invalid, with an inline resend form (email input + `TurnstileField` + `Bevestigingsmail opnieuw versturen`) and a `Naar inloggen` link.
- Form state when `token` is present:
  - Heading `Account bevestigen` and subtitle (`Kies een wachtwoord van minimaal 8 tekens om je account te activeren.`).
  - `Wachtwoord` (`FormField`, `secureTextEntry`, `autoComplete="new-password"`, `data-testid="verify-password-input"`).
  - `Wachtwoord bevestigen` (`FormField`, `secureTextEntry`, `autoComplete="new-password"`, `data-testid="verify-password-confirm-input"`).
  - `<TurnstileField ref={turnstileRef} />`.
  - Error alert (`data-testid="verify-error"`, `role="alert"`).
  - Primary button `Account activeren` (`data-testid="verify-submit-button"`).
  - Link `Terug naar inloggen` (`/login`).
- Success state (`data-testid="verify-success"`):
  - Calm confirmation (`Je account is bevestigd en je wachtwoord is ingesteld. Je kunt nu inloggen.`) and primary button `Naar inloggen` (`/login`).

### ADHD/autism check

- Registration is now even simpler: just name and work email, then follow the email link to choose a password.
- No surprise auto-login or auto-redirect.
- Clear path if the verification email was lost or expired (resend button, no guilt wording).
- All inputs, buttons, and links are at least 40px tall with zero horizontal overflow at 320px/640px zoom.

## Acceptance Criteria

- [ ] `/register` collects first name, last name, and work email (no password fields), sends `{ email, name_first?, name_last? }` with `X-Turnstile-Token` to `POST /api/auth/register`, and shows the confirmation view with resend and login options.
- [ ] Resending a verification email calls `POST /api/auth/email/resend` with `{ email }` and `X-Turnstile-Token` and shows non-enumerating confirmation.
- [ ] Visiting `/verify-email?token=...` validates the new password locally, calls `POST /api/auth/email/verify` with `{ token, password, password_confirmation }` and `X-Turnstile-Token`, handles `401`/`403`/`422` errors, and shows the calm success state with `Naar inloggen`.
- [ ] Visiting `/verify-email` without `?token=` shows the calm missing-token state with the resend option and login link.
- [ ] Unit, component, and E2E tests (`__tests__/RegisterScreen.test.tsx`, `__tests__/validation.test.ts`, `__tests__/authService.test.ts`, `__tests__/AuthContext.test.tsx`, new `VerifyEmailScreen.test.tsx`, and any affected test in `e2e/`) are updated and pass.
- [ ] `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` pass with zero errors or warnings.

## Out of Scope

- Password reset flow (covered in Spec 28).
- Changing login or 2FA flows.
- Backend email template or rate-limit changes.
