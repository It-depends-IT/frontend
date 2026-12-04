# UMCG Kraamafdeling Oefenen — Frontend

Web-first React + Vite + TypeScript application for onboarding new nurses at UMCG.

## Getting Started

1. Install dependencies (uses `pnpm` 12):
   ```sh
   pnpm install
   ```
2. Optional: copy `.env.example` to `.env` to override `VITE_API_URL` (defaults to `http://localhost:5030` for the local mock API in development). Production builds without `VITE_API_URL`, such as the Docker image, send requests to `/api/...` on the host that serves the app; in the deployment, HAProxy routes those to the backend of that environment.
3. Start the development server:
   ```sh
   pnpm run dev
   ```

## Scripts

- `pnpm run dev` — start Vite dev server (`http://localhost:5173`)
- `pnpm run build` — build production bundle into `dist/`
- `pnpm run preview` — preview the production build locally
- `pnpm run lint` — run ESLint
- `pnpm run typecheck` — run TypeScript compiler check
- `pnpm test` — run Vitest unit and component tests
- `pnpm run test:e2e` — run Playwright E2E tests against `dist/`

## Project Structure

- `src/components/` — reusable UI components (`AuthSplitLayout`, `FormField`, `PrimaryButton`, `ForgotPasswordModal`)
- `src/screens/` — route screens (`LoginScreen`, `RegisterScreen`, `TwoFactorScreen`, `HomeScreen`)
- `src/context/` — React contexts (`AuthContext`)
- `src/services/` — API client, auth endpoints, and session token storage
- `src/theme/` — UMCG design tokens
- `src/styles/` — global and layout CSS
- `src/utils/` — form validation rules
- `src/assets/images/` — UMCG logo and illustrations
- `__tests__/` — Vitest + Testing Library test suites
- `e2e/` — Playwright end-to-end specs
