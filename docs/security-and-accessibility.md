# Security & Accessibility Compliance Report

**Project:** UMCG Kraamafdeling Oefenen (Frontend)  
**Repository:** `It-depends-IT/frontend` (React 19, Vite 6, TypeScript, Nginx container)  
**Backend:** `It-depends-IT/nurse-training-app` (Go microservices: `auth`, `courses`, `cms`)  
**Standards:** OWASP MASVS v2.1, OWASP Top 10 (2021) Secure Coding Practices, NIST Post-Quantum Cryptography (FIPS 203/204), WCAG 2.2 AA

---

## 1. Threat Model & Context

- **Users:** New maternity-ward nurses (`ONBOARDING` / `VERIFIED`) and clinical educators/administrators (`company_admin`, `general_admin`).
- **Environment:** Frequently accessed on **shared hospital workstations** and tablets. Session isolation and clean sign-out are therefore high-priority controls.
- **Data sensitivity:** Fictional training cases, quiz progress, user account metadata (name, work email, role, TOTP status). **No real patient data (PII/EPD)** is stored or transmitted.
- **Credential-reuse risk:** Hospital employees log in with work email addresses and may reuse passwords across UMCG systems. Password compromise is mitigated by Argon2id hashing with per-user salts, strict CSP/XSS defenses, `__Host-session` HttpOnly cookies, TOTP 2FA with offline QR code provisioning, passwordless **WebAuthn Passkeys**, and remote **Session Management** (`/instellingen` -> `/api/auth/sessions`), with **UMCG SSO (OIDC/SAML)** recommended for full production rollout.
- **Architecture:** Single-Page Application (SPA) served via unprivileged Nginx (`docker/nginx.conf`, port `8080`) behind Kubernetes TLS Ingress, communicating with Go API microservices over HTTPS (`/api/auth/*`, `/api/courses/*`, `/api/cms/*`).

---

## 2. OWASP MASVS v2 Compliance Matrix

Although the application is delivered as a web SPA rather than a native mobile binary, all seven OWASP MASVS v2 control groups have been evaluated and mapped to equivalent web security controls.

| MASVS Control Group | Status | Implemented Controls & Evidence | Remaining Risks / Recommendations |
| --- | --- | --- | --- |
| **MASVS-STORAGE** | Compliant | **Zero client-side session tokens.** Authentication uses backend-issued **`__Host-session`** cookies (`HttpOnly; Secure; SameSite=Strict; Path=/`, no `Domain`; backend ADR-013), inaccessible to JavaScript (`document.cookie`, `localStorage`, `sessionStorage`). `apiRequest()` sends `credentials: 'include'` (`src/services/apiClient.ts`). Non-sensitive UI state (`umcg_last_opened_case_*`) is explicitly wiped on `signOut()` and invalid-session recovery (`src/context/AuthContext.tsx`, `clearCourseClientState()` in `src/services/coursesService.ts`). No passwords, TOTP secrets, or patient PII are persisted client-side. | Periodically audit CMS draft `sessionStorage` caches to ensure only non-sensitive editing drafts are stored locally. |
| **MASVS-CRYPTO** | Compliant | No custom or client-side cryptography. Backend (`nurse-training-app`) uses **Argon2id** (`m=64 MiB`, `t=3`, `p=4`, 16-byte `crypto/rand` salt, 32-byte key) with `subtle.ConstantTimeCompare` (`backend/shared/util/password.go`), **JWT HS256** inside `__Host-session` with >= 32-byte secret and strict algorithm pinning (`backend/shared/authtoken/authtoken.go`), and **SHA-256** hashed random tokens (`backend/shared/util/token.go`). | Enable hybrid Post-Quantum TLS (`X25519MLKEM768`) at the Kubernetes Ingress/HAProxy layer (see Section 4). |
| **MASVS-AUTH** | Compliant | Email/password login + **TOTP 2FA** (`TwoFactorScreen.tsx`, `SettingsScreen.tsx` with offline QR code via `qrcode`, 5-minute challenge token TTL) + **WebAuthn Passkeys** (`src/utils/webauthn.ts`) + **Active Session Management** (`/instellingen`, remote session revocation) + Cloudflare Turnstile bot protection (`src/services/turnstile.ts`). Session transport uses **`__Host-session` (`HttpOnly; Secure; SameSite=Strict; Path=/`)** with server-side session revocation (`POST /api/auth/logout`) and Go `http.NewCrossOriginProtection()` CSRF protection (`Sec-Fetch-Site` + `Origin` vs `Host`). RBAC route guards in `src/App.tsx` and `src/services/authService.ts` (`hasCmsAccess`), backed by server-side authorization checks in Go microservices. | Add idle session timeout warning for unattended shared UMCG ward workstations. |
| **MASVS-NETWORK** | Compliant | Production builds enforce same-origin HTTPS requests and reject insecure `http://` `VITE_API_URL` overrides (`getApiBaseUrl()` in `src/services/apiClient.ts`). Dynamic asset URLs reject `http:` in production (`src/utils/urlSecurity.ts`). Request timeout enforced via `AbortController` (`15s`). | Verify HSTS (`Strict-Transport-Security: max-age=31536000; includeSubDomains`) is emitted by the production TLS Ingress controller. |
| **MASVS-PLATFORM** | Compliant | Strict HTTP security headers in `docker/nginx.conf`: `Content-Security-Policy` (whitelisting `'self'`, `challenges.cloudflare.com`, Google Fonts; `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` disabling camera/mic/geolocation/payment. Zero `innerHTML` or `eval` usage; WYSIWYG HTML rendered via `RichTextContent.tsx` is strictly sanitized through `sanitizeRichTextHtml()` (`src/utils/richText.ts`, DOMParser allowlist stripping scripts/styles/iframes/event handlers and enforcing `http:/https:` links with `rel="noopener noreferrer"`). | Consider removing `'unsafe-inline'` from `style-src` if inline styles are replaced by static CSS classes or CSP nonces. |
| **MASVS-CODE** | Compliant | Strict TypeScript (`tsc --noEmit`), ESLint (`eslint`), Vite production bundling, automated Vitest unit tests + Playwright E2E tests in GitHub Actions CI. Client-side input validation (`src/utils/validation.ts`) + URL protocol sanitization (`src/utils/urlSecurity.ts` used in `src/screens/CasePracticeScreen.tsx`). `pnpm audit --prod` reports **0 known vulnerabilities**. | Regularly update `devDependencies` (currently 9 dev-only advisories in test/lint tooling; never shipped in production `dist/`). |
| **MASVS-RESILIENCE** | N/A (Web SPA) | Native mobile anti-tampering, root/jailbreak detection, and binary obfuscation do not apply to browser SPAs. Server-side validation, Turnstile anti-automation, and `server_tokens off` in Nginx reduce automated abuse and fingerprinting. | Ensure backend rate-limiting is active on `/api/auth/login`, `/api/auth/register`, and `/api/auth/password-reset`. |

---

## 3. OWASP Top 10 (2021) Secure Coding Practices

| OWASP Category | Frontend & System Controls | Verification / Files |
| --- | --- | --- |
| **A01: Broken Access Control** | Route-level RBAC guards (`requireCms` checks `hasCmsAccess(user)`, nurses redirect to `/menu`). All authoritative access checks occur server-side via the `__Host-session` HttpOnly cookie on Go microservices, paired with Go `http.NewCrossOriginProtection()` against CSRF. Logout revokes the server session, clears `__Host-session`, and wipes local course state to prevent cross-user leakage on shared PCs. | `src/App.tsx`, `src/services/authService.ts`, `src/context/AuthContext.tsx` |
| **A02: Cryptographic Failures** | No plaintext credentials or session tokens stored client-side; no insecure client-side crypto. Production `apiClient` refuses `http://` API endpoints and requires `credentials: 'include'` for `Secure` `__Host-session` cookies; backend enforces Argon2id, 256-bit HS256 JWTs, and SHA-256 token hashing. | `src/services/apiClient.ts`, backend `password.go` & `authtoken.go` |
| **A03: Injection (incl. XSS)** | React JSX auto-escaping everywhere; WYSIWYG rich-text fields (`RichTextContent.tsx`) pass through strict DOMParser allowlist sanitization (`sanitizeRichTextHtml()` in `src/utils/richText.ts`, dropping `<script>`, `<style>`, `<iframe>`, `<object>`, event attributes, and `javascript:` links). API-supplied image URLs are validated by `sanitizeAssetUrl()` (`src/utils/urlSecurity.ts`). Strict CSP in `docker/nginx.conf` provides defense-in-depth. | `src/utils/richText.ts`, `src/utils/urlSecurity.ts`, `src/screens/CasePracticeScreen.tsx`, `docker/nginx.conf` |
| **A04: Insecure Design** | Explicit separation of nurse practice routes vs. admin CMS routes. Two-factor challenge tokens are ephemeral (in-memory React state only, 5-minute TTL). Practice completion explicitly states clinical reflection disclaimer ("Afgerond is niet hetzelfde als bekwaam"). | `src/context/AuthContext.tsx`, `src/screens/CasePracticeScreen.tsx` |
| **A05: Security Misconfiguration** | Nginx disables version disclosure (`server_tokens off`) and sends `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` on all responses with `always`. `.env.local` is gitignored; no secrets are hardcoded in `src/`. | `docker/nginx.conf`, `.gitignore` |
| **A06: Vulnerable & Outdated Components** | Production runtime dependencies (`react`, `react-dom`, `react-router-dom`, `qrcode`, `@tiptap/*`, `@xyflow/react`, `@dagrejs/dagre`) audited via `pnpm audit --prod`: **0 vulnerabilities**. Lockfile (`pnpm-lock.yaml`) pins exact versions. | `package.json`, `pnpm-lock.yaml` |
| **A07: Identification & Authentication Failures** | Support for `__Host-session` HttpOnly cookies (`SameSite=Strict`), TOTP 2FA (`SettingsScreen.tsx`, `TwoFactorScreen.tsx`), WebAuthn Passkeys (`src/utils/webauthn.ts`), remote active-session revocation, Cloudflare Turnstile anti-bot verification, password strength validation (`src/utils/validation.ts`), generic Dutch auth error messages avoiding account enumeration where supported, and server-side session invalidation on logout. | `src/screens/LoginScreen.tsx`, `src/screens/TwoFactorScreen.tsx`, `src/screens/SettingsScreen.tsx`, `src/utils/validation.ts` |
| **A08: Software & Data Integrity Failures** | Deterministic builds via `pnpm-lock.yaml` and GitHub Actions CI (`lint`, `typecheck`, `test`, `build`). Strict JSON parsing (`parseJsonSafely` in `src/services/apiClient.ts`) without `eval`. | `.github/workflows/`, `src/services/apiClient.ts` |
| **A09: Security Logging & Monitoring Failures** | Client avoids logging JWT tokens, passwords, or Turnstile tokens to `console`. RFC 9457 Problem Details errors are mapped to safe Dutch UI messages without exposing stack traces. Server-side structured logging handles auth events. | `src/services/apiClient.ts`, `src/services/coursesService.ts` |
| **A10: Server-Side Request Forgery (SSRF)** | Frontend only issues requests to `getApiBaseUrl()` + fixed relative `/api/...` paths and never forwards arbitrary user-supplied URLs to backend fetch endpoints. Dynamic image URLs are protocol-restricted via `sanitizeAssetUrl()`. | `src/services/apiClient.ts`, `src/utils/urlSecurity.ts` |

---

## 4. Post-Quantum Cryptography (PQC) Assessment

### Application-Layer Cryptography: Post-Quantum Resilient (~128-bit PQ Security)

Cryptographically relevant quantum computers threaten asymmetric primitives based on integer factorization or discrete logarithms (RSA, ECDSA, ECDH) via **Shor's algorithm**, while symmetric/hash primitives only lose roughly half their bit strength via **Grover's algorithm**.

Verified primitives in `It-depends-IT/nurse-training-app`:

| Primitive | Usage | Parameters | Quantum Resistance |
| --- | --- | --- | --- |
| **Argon2id** | Password hashing (`password.go`) | `m=64 MiB`, `t=3`, `p=4`, 16B salt, 32B (256-bit) output | **Resilient.** Memory-hard KDF; not broken by Shor's algorithm. |
| **HMAC-SHA256 (`HS256`)** | JWT signing (`authtoken.go`) | >= 32-byte (256-bit) secret, strict method allowlist | **Resilient.** Symmetric MAC with ~128-bit post-quantum security margin under Grover's algorithm. |
| **SHA-256** | One-time verification/reset token hashing (`token.go`) | 256-bit digest of `crypto/rand` tokens | **Resilient.** ~128-bit pre-image resistance under Grover's algorithm. |

### Transport & Authentication Gaps: Not Yet Fully Quantum-Proof

1. **TLS Handshake & Certificates (Infrastructure):** Standard TLS 1.3 with classical `X25519` / `ECDHE` key exchange is vulnerable to *Harvest Now, Decrypt Later* attacks. **Action:** Configure the Kubernetes Ingress / HAProxy / TLS terminator (OpenSSL 3.5+ / Go 1.24+) to negotiate hybrid post-quantum key exchange **`X25519MLKEM768`** (NIST FIPS 203) and migrate to post-quantum certificates (**ML-DSA**, NIST FIPS 204) once CA/browser support matures.
2. **WebAuthn / Passkeys:** Current FIDO2/WebAuthn passkeys (`src/utils/webauthn.ts`, `SettingsScreen.tsx`, `LoginScreen.tsx`) rely on classical `ES256` (ECDSA P-256). Track FIDO Alliance post-quantum signature algorithm extensions as browser and platform authenticators adopt them.

---

## 5. HTTP Security Headers (`docker/nginx.conf`)

| Header | Configured Value | Purpose |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';` | Mitigates XSS, data injection, and clickjacking while permitting Cloudflare Turnstile and Google Fonts. |
| `X-Content-Type-Options` | `nosniff` | Prevents MIME-type sniffing attacks. |
| `X-Frame-Options` | `DENY` | Legacy clickjacking protection alongside CSP `frame-ancestors 'none'`. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Prevents leaking internal module/case UUID paths to external origins. |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | Explicitly disables unused browser hardware/payment APIs. |
| `server_tokens` | `off` | Hides Nginx version information in headers and error pages. |

---

## 6. Dependency Audit Summary

Audited with `pnpm audit` on `feature/cases-overview`:

- **`pnpm audit --prod`:** **0 vulnerabilities** (production runtime dependencies `react`, `react-dom`, `react-router-dom` are clean).
- **`pnpm audit` (devDependencies included):** **9 vulnerabilities** (1 low, 3 moderate, 2 high, 3 critical), confined exclusively to local development/testing/linting packages (`vitest` / `tinypool`, `typescript-eslint` / `minimatch`, etc.). None of these packages are bundled into `dist/` or deployed in the Nginx Docker image.

---

## 7. WCAG 2.2 AA Accessibility Compliance Checklist

All core nurse and CMS screens have been audited and hardened against **WCAG 2.2 Level AA** criteria, with automated assertions in `__tests__/accessibility.test.tsx` and `__tests__/ForgotPasswordModal.test.tsx`.

### 7.1 Verified Color Contrast Ratios (SC 1.4.3 / SC 1.4.11)

| Token / Usage | Foreground | Background | Contrast Ratio | WCAG 2.2 AA (>= 4.5:1) |
| --- | --- | --- | :---: | :---: |
| Primary body text | `#2b2118` | `#fff9f5` | **15.09 : 1** | Pass |
| Secondary text | `#685a50` | `#fff9f5` | **6.35 : 1** | Pass |
| Placeholder / muted text *(hardened from `#a3968c`)* | `#75685f` | `#ffffff` | **5.38 : 1** | Pass |
| Brand primary text/links | `#b54708` | `#fff9f5` | **5.20 : 1** | Pass |
| Primary button label | `#ffffff` | `#b54708` | **5.43 : 1** | Pass |
| Error alert text | `#b42318` | `#fef3f2` | **6.05 : 1** | Pass |
| Success status text | `#067647` | `#ecfdf3` | **5.40 : 1** | Pass |

### 7.2 WCAG 2.2 AA Control Checklist

| Principle | Criterion | Status | Implementation & Evidence |
| --- | --- | :---: | --- |
| **Perceivable** | **1.1.1 Non-text Content** | Pass | Meaningful `alt="UMCG"` on logo, decorative illustrations marked `alt=""` and `aria-hidden="true"`, dynamic option images fall back to option text/letter. |
| **Perceivable** | **1.3.1 Info & Relationships** | Pass | Semantic landmarks (`<header>`, `<main id="main-content">`, `<nav aria-label="...">`, `<section aria-label="...">`), proper heading hierarchy (`h1` -> `h2` -> `h3`), and `<label htmlFor>` associations. |
| **Perceivable** | **1.4.3 Contrast (Minimum)** | Pass | All core text tokens verified >= 4.5:1 (`#a3968c` placeholder upgraded to `#75685f` = 5.38:1); enforced by unit tests in `__tests__/accessibility.test.tsx`. |
| **Perceivable** | **1.4.4 / 1.4.10 Resize & Reflow** | Pass | Responsive CSS Grid/Flexbox layouts adapt cleanly across desktop, tablet (`<= 960px`), and mobile (`<= 640px`) without horizontal scrolling. |
| **Operable** | **2.1.1 / 2.1.2 Keyboard & No Trap** | Pass | All interactive controls use native `<button>`, `<a>`, and `<input>` elements. Modals (`ForgotPasswordModal`, review-case modal, interrupt modal) implement `useFocusTrap` (`src/hooks/useFocusTrap.ts`) with `Tab`/`Shift+Tab` cycling, `Escape` dismissal, and focus restoration to the triggering control. |
| **Operable** | **2.4.1 Bypass Blocks** | Pass | Semantic `<header>`, `<nav>`, and `<main id="main-content">` landmarks across all nurse and CMS screens allow screen-reader landmark navigation directly to page content. |
| **Operable** | **2.4.7 Focus Visible** | Pass | High-contrast `:focus-visible` outline (`2px solid #17324d`, `outline-offset: 2px`) across buttons, links, inputs, and cards. |
| **Operable** | **2.5.8 Target Size (Minimum)** | Pass | Interactive inputs and buttons enforce `>= 44px–48px` height (`tokens.sizes.minTouchTarget = 48`), exceeding WCAG 2.2 AA (`24×24px`). |
| **Operable** | **2.3.3 Motion Preference** | Pass | `@media (prefers-reduced-motion: reduce)` in `src/styles/global.css` disables non-essential transitions and animations when requested by the OS. |
| **Understandable** | **3.1.1 Language of Page** | Pass | Dutch UI copy with `lang="nl"` in `index.html`. |
| **Understandable** | **3.3.1 / 3.3.3 Error Identification** | Pass | Inline field errors (`role="alert"`) and clear Dutch error/feedback banners (`role="status"` / `role="alert"`). |
| **Robust** | **4.1.2 / 4.1.3 Name, Role, Value & Status** | Pass | Explicit ARIA states (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `role="radiogroup"`, `role="radio"`, `aria-checked`, `aria-pressed`, `aria-current="page"`, `role="status"`, `role="alert"`). |
