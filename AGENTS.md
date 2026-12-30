This is a web-first **React 19 + Vite + TypeScript** application (**UMCG Kraamafdeling Oefenen**) for onboarding new nurses on the maternity ward at UMCG. Prioritize accessibility, responsive design (desktop and mobile browsers), clean TypeScript, and minimal dependencies.
## Commands
This project uses `pnpm` (Node 22 in CI).
```bash
pnpm install             # install dependencies
pnpm run dev             # start Vite dev server (http://localhost:5173)
pnpm run lint            # run ESLint
pnpm run typecheck       # run TypeScript typecheck (tsc --noEmit)
pnpm test                # run Vitest unit and component tests
pnpm run test:watch      # run Vitest in watch mode
pnpm run build           # build production bundle into dist/
pnpm run preview         # preview the production build locally
pnpm run test:e2e        # run Playwright E2E tests against dist/ (build first)
```
Run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` before declaring a task done.
## Project Structure
- `src/main.tsx` — entry point (`StrictMode`, `BrowserRouter`, global CSS)
- `src/App.tsx` — top-level route definitions and auth guards
- `src/screens/` — page/screen components
- `src/components/` — reusable UI components
- `src/context/` — React contexts (e.g. `AuthContext`)
- `src/services/` — API client (`apiClient.ts`) and domain API calls
- `src/theme/tokens.ts` — UMCG design tokens
- `src/styles/global.css` — CSS custom properties and application styles
- `src/utils/` — validation and shared utilities
- `src/assets/images/` — UMCG logo and illustrations
- `__tests__/` — Vitest + Testing Library tests + Unit Test (`*.test.ts(x)`)
- `e2e/` — Playwright end-to-end tests 
- `specs/` — product and feature specifications

## Navigation & Routing
- Use **React Router** (`react-router-dom` v7) for all navigation.
- Define routes and auth redirects in `src/App.tsx` and keep screen components in `src/screens/`.
- Import `Routes`, `Route`, `Navigate`, `Link`, `useNavigate`, and `useParams` from `react-router-dom`.

## API & Environment
- Send backend requests through `apiRequest` in `src/services/apiClient.ts`.
- Authentication uses the `__Host-session` HttpOnly cookie sent automatically via `credentials: 'include'` in `apiRequest` (session restored via `GET /api/auth/me`). Never store session tokens in `localStorage`/`sessionStorage` or send `Authorization: Bearer` headers.
- `VITE_API_URL` configures the API base URL (in dev, set `VITE_API_URL=/` with `BACKEND_URL` in `.env.local` so `vite.config.ts` proxies `/api` and rewrites `Origin` for backend cross-origin protection; empty/same-origin `/api/...` in production builds behind Nginx/HAProxy).
- Production builds are packaged via `Dockerfile` (Node 22 build stage + Nginx unprivileged runtime).
- Never build static/hardcoded client-side fallbacks or fake mock data for missing backend endpoints; always integrate live API endpoints and show honest Dutch empty or error states.

## Code, Styling & Testing Conventions
- **Separation of concerns.** Keep layers separate: UI and interaction in `src/screens/` and `src/components/`, shared state in `src/context/`, API calls and storage in `src/services/`, pure logic and validation in `src/utils/`, and styling/tokens in `src/styles/` and `src/theme/`. Do not put `fetch()` calls or complex validation directly inside UI components.
- **Single responsibility.** Keep each component, module, and function focused on one clear job. Split large components or functions rather than bundling unrelated behavior together.
- **Function & component size.** Split by responsibility and complexity rather than a rigid line count. Extract a helper or sub-component when code has deep nesting, handles multiple jobs, or can be reused or tested on its own. As a soft check (not a hard limit), review logic functions over ~30–40 lines and React components over ~150 lines, and avoid tiny one-off wrappers that hurt readability.
- **Reuse existing code & avoid duplication.** Before writing something new, check for existing components in `src/components/`, helpers in `src/utils/`, API functions in `src/services/`, and styles in `src/styles/global.css` and reuse them. Extract shared UI, logic, or types instead of copy-pasting across screens.
- **Avoid inefficient code.** Avoid redundant API calls, unnecessary React re-renders, and wasteful loops or computations. Keep performance clean without sacrificing readability.
- **Strict, readable TypeScript.** Respect `strict`, `noUnusedLocals`, and `noUnusedParameters` in `tsconfig.json`. Prefer clear, readable code over overly compact code.
- **No "Div-itis" or "Section-itis"** Use divs and sections where they fit. Don't overuse them.
- **UI language (Dutch) & code comments (English).** Write all user-facing copy (labels, headings, hints, validation messages, error messages) in **Dutch**, matching existing screens and `specs/product.md`. Write code comments in **English** — short, plain comments above new functions and non-obvious logic.
- **Styling & accessibility.** Use plain CSS in `src/styles/global.css` with CSS custom properties aligned to `src/theme/tokens.ts`. Support desktop and mobile browsers (900px desktop breakpoint) and WCAG 2.2 AA zoom/reflow up to 200% (`640px`) and 400% (`320px`) with zero horizontal overflow. Use semantic HTML, clear focus states, and appropriate ARIA attributes.
- **Minimal dependencies.** Prefer standard React, browser APIs, and existing libraries before adding new packages.
- **Testing.** Add or update Vitest + React Testing Library tests in `__tests__/` for logic, services, and components (wrap components that use React Router in `<MemoryRouter>`). Preserve existing `data-testid` attributes used by unit tests and Playwright specs in `e2e/`.

## ADHD & autism design principles
- **Small first step.** Show one clear first action. Prefill and default where possible.
- **No surprises.** No new animation, sound, popup, auto-focus jump, auto-navigation, or automatic data change unless the spec asks for it.
- **Still layout.** The layout does not jump or reflow when the user acts.
- **Big targets.** Click and tap targets are at least 40px.
- **Literal text.** Labels and messages are short, concrete and literal. No idioms, no vague words.
- **No guilt.** Never use words like "too late", "failed" or "you forgot". Empty and behind states are calm and neutral.
- **Safe data.** Autosave stays on. Every destructive action can be undone or must be confirmed. Never lose data silently.