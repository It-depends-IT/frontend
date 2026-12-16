---
name: spec-cleanup
description: >-
  Temporary cleanup skill that audits and refactors ONLY the code created or
  modified by one or more feature specs in specs/features/, applying DRY, KISS,
  YAGNI, SOLID, Separation of Concerns, and AGENTS.md conventions without
  changing user-visible behavior. Use when the user invokes "spec-cleanup",
  @-mentions this skill, or asks to clean up code made by feature specs.
argument-hint: "path to a feature spec folder, e.g. specs/features/20-cms-case-list (or 'all')"
disable-model-invocation: true
---

# Spec cleanup (temporary)

Clean up and refactor **only** the code that a feature spec (or a chosen list of feature specs) created or changed.

> **Temporary skill:** This skill is meant for cleaning up already-implemented feature code. Delete `.agents/skills/spec-cleanup/` once cleanup is finished.

Do not change user-visible behavior, routes, API contracts, Dutch UI copy, `data-testid` attributes, or ADHD/autism UX rules.
Do not edit `spec.md`, `plan.md`, or `task.md`.
Do not commit unless the user separately asks.

If anything is unclear, or if a cleanup would change behavior, ask instead of guessing.

## Communication

- Reply in the language the user writes in.
- Keep progress updates short and plain (no unnecessary jargon).
- Start each reply with one sentence: what you are doing and what you need from the user (if anything).
- End with one line: **Next step:** what happens next.

### How to ask a question

When a decision needs user input (e.g. touching a file outside the feature scope, or fixing a behavior bug found during cleanup), use this shape:

1. **Number and title** in plain words.
2. **Why you ask**, one short sentence.
3. **Options**, each on its own line (`A`, `B`, `C`), written in plain words explaining what will happen.
4. **Recommended:** name one option and give one short reason.
5. Last option: `? Ik snap dit niet, leg het simpeler uit` (in the user's language).

## Scope lock (strict)

Only touch code produced by the target feature(s):

1. Identify the target feature spec(s) from the user's message (a path like `specs/features/20-cms-case-list`, a spec number like `20`, or `all` for every folder in `specs/features/`). If unclear, ask which feature(s) to clean.
2. If `all` is requested, process features **one at a time** (or in small logical batches) so diffs stay reviewable and tests stay green after each feature.
3. Determine the exact feature file list from:
   - The feature's `plan.md` (`## Target structure` — `Add:` and `Change:` entries).
   - The feature's `task.md` (explicit file paths and test files).
   - If a file was only *changed* by the feature (not created from scratch), clean **only the functions/blocks added or modified by that feature**, leaving unrelated code in that file untouched.
4. **Never refactor unrelated files** outside the feature list.
   - Exception: if removing duplication requires reusing an existing helper/type from a shared module (e.g. `src/services/apiClient.ts`, `src/services/moduleService.ts`) or moving a generic helper out of a feature file into a shared layer, **keep the external change strictly minimal** and confirm with the user first if it affects non-feature callers.

## Quality principles to apply

Read `AGENTS.md` first, then audit the feature's files against these principles:

- **DRY (Don't Repeat Yourself):**
  - Every rule, API endpoint call, DTO shape, status mapper, error mapper, and UI pattern should live in one place.
  - Replace duplicated endpoints, status resolution, error predicates, or copy-pasted JSX/logic with a shared helper or existing repo module.
- **KISS (Keep It Simple, Stupid):**
  - Choose the simplest, clearest implementation that solves the requirement.
  - Flatten deep nesting with early returns, use clear variable names, and avoid clever or overly compact code that is hard to read.
- **YAGNI (You Ain't Gonna Need It):**
  - Delete unused exports, dead branches, speculative options/parameters, redundant type assertions, and leftover scaffolding nothing calls.
  - Do **not** invent new abstractions, generic frameworks, or future-proofing for hypothetical specs.
- **SOLID (applied pragmatically to React + TypeScript):**
  - *Single Responsibility:* Each file, component, and function has one clear job. Split large components (soft check: > ~150 lines) or complex logic functions (soft check: > ~30–40 lines) when they mix unrelated responsibilities—without creating tiny pointless wrappers.
  - *Open/Closed & Interface Segregation:* Prefer focused props/parameter types (e.g. `Pick<...>`) and clean configuration parameters over copy-pasting or wrapping functions just to override one branch.
  - *Dependency Inversion / Pure boundaries:* Keep pure domain logic (mapping, filtering, sorting, status checks) free of hidden side effects like reading `localStorage` inside `.map()` loops; pass external state in as parameters instead.
- **Separation of Concerns (`AGENTS.md` layers):**
  - UI & interaction → `src/screens/`, `src/components/` (no raw `fetch()` or heavy validation logic).
  - Shared React state → `src/context/`.
  - API calls & storage → `src/services/` (keep pure parsers, URL query helpers, and domain transforms out of HTTP service files).
  - Pure logic, validation, mappers, storage helpers → `src/utils/`.
  - Styling & tokens → `src/styles/global.css`, `src/theme/tokens.ts` (avoid unnecessary wrapper `<div>`/`<section>` elements).
- **Correctness & test hygiene:**
  - Fix unsafe edge cases inside feature code (e.g. unguarded JSON parsing, repeated `localStorage` reads in loops, stale local state, leaky test state without `localStorage.clear()` / mock cleanup).
  - If you find an actual user-visible bug while cleaning, **stop and ask** before changing behavior.

## Workflow

### Step 1: Audit and propose cleanup plan

1. Read `AGENTS.md`, the feature's `spec.md`, `plan.md`, `task.md`, and all files in the feature's scope.
2. Check sibling modules only to detect duplication (e.g. existing helpers in `src/services/`, `src/utils/`, `src/components/`).
3. Summarize the planned cleanups in a concise bullet list grouped by principle (DRY, KISS, YAGNI, SOLID, Separation of Concerns), naming the exact feature files that will be edited or split.
4. Wait for a quick "go ahead" if the cleanup splits/moves files, touches a shared non-feature file, or involves a judgment call. If the cleanup is strictly local, low-risk, and unambiguous, you may proceed directly and report what you cleaned.

### Step 2: Refactor cleanly

1. Refactor in small, logical steps while keeping behavior identical.
2. Keep existing `data-testid` attributes, accessibility attributes, focus management, keyboard handling, and Dutch UI copy intact.
3. Maintain short, plain English comments above new or modified functions and non-obvious logic (matching `AGENTS.md`), and remove stale comments.
4. Update imports across callers affected by any extracted helper or renamed internal module.
5. Update or add unit tests in `__tests__/` for extracted helpers, edge cases, and proper test isolation (e.g. clearing `localStorage` and mocks).

### Step 3: Verify

Before declaring a feature cleanup done:

1. Check `git status` and `git diff --stat` to confirm **only** in-scope files (and any approved shared extractions) were modified.
2. Run all required `AGENTS.md` checks:
   - `pnpm run lint`
   - `pnpm run typecheck`
   - `pnpm test`
   - `pnpm run build`
3. Confirm no `data-testid` attributes or ADHD/autism design guarantees were broken.

## Afterward

Summarize in at most 6 plain bullets:
- Which feature(s) were cleaned and which files changed
- Key improvements made (grouped by DRY / KISS / YAGNI / SOLID / Separation of Concerns)
- Any behavior bugs or out-of-scope issues noticed but intentionally left untouched
- Verification results (`lint`, `typecheck`, `test`, `build`)

End with **Next step:** one line (e.g. the next feature folder to clean, or removing this temporary skill once all features are cleaned). Do not commit.
