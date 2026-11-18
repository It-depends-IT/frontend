# Onboarding New Nurses — Kraamafdeling Oefenen (Frontend)

Web-first e-learning application built with **Expo (React Native Web)** and **TypeScript** for onboarding new nurses at the **UMCG Maternity Ward (Kraamafdeling)**.

## Team & Links

- **Frontend team (ADD):** Selim Rencber (`selimrencber`), Lucas Cheung (`Kuhloud`)
- **Backend repository:** [`It-depends-IT/nurse-training-app`](https://github.com/It-depends-IT/nurse-training-app)
- **Planning board:** [Frontend Board](https://github.com/orgs/It-depends-IT/projects/1)
- **Design (Figma):** [Onboarding new nurses](https://www.figma.com/design/Hb4zhEhUJ3x7NQa9gLC1Se/Onboarding-new-nurses)

## Run locally in 5 minutes

**Prerequisites:** Node.js 24 (`node -v`), Git (`git --version`).

```bash
git clone https://github.com/It-depends-IT/frontend.git
cd frontend
npm ci
npm run web
```

### Useful scripts

| Command | Purpose |
|---|---|
| `npm run web` | Start Expo Web in your browser |
| `npm run lint` | Run ESLint (`eslint-config-expo`) |
| `npm run typecheck` | Run TypeScript compiler (`tsc --noEmit`) |
| `npm test -- --ci` | Run Jest & React Native Testing Library tests |
| `npm run build:web` | Export static web bundle into `dist/` |

## Repository structure

```text
frontend/
├── App.tsx                       # App entry point
├── docs/                         # API contract (Data Design), design & compliance docs
│   └── design/                   # Figma references and design notes
├── src/
│   ├── screens/                  # Screen components
│   ├── components/               # Reusable UI components
│   ├── services/                 # API client and auth/storage services
│   ├── theme/                    # Design tokens (colors, typography, spacing)
│   └── utils/                    # Pure helpers and validation
├── assets/                       # App icons and downloaded design images
│   └── images/
├── __tests__/                    # Unit and component tests
└── .github/
    ├── workflows/ci.yml          # Automated lint, typecheck & test pipeline
    └── pull_request_template.md  # PR checklist
```

## Branching workflow

- Never push directly to `main`.
- Use one GitHub issue per branch: `feature/<issue>-<name>` or `bugfix/<issue>-<name>`.
