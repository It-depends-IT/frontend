---
name: spec-plan
description: >-
  Turns an implementable spec into colocated plan.md and task.md. Asks only
  about implementation gaps (files, APIs, order, how). Does not implement.
  Use when the user says "plan", @-mentions this skill, or asks to generate
  a plan from a spec.
argument-hint: "path to a spec, e.g. specs/features/<id>/spec.md"
disable-model-invocation: true
---

# Spec plan

Turn an implementable spec into a colocated `plan.md` and `task.md`.

Do not implement the spec. Do not edit the spec.

If anything is unclear, ask instead of guessing.

Keep the plan and tasks concise without losing essential details.

## Communication

- Reply in the language I write in.
- Start each reply with one sentence: what you are doing and what you need from me.
- End with one line: **Next step:** what happens after I answer.

### How to ask a question (important)

Write every question in this shape:

1. **Number and title** in plain words, e.g. `1. Wat moet er gebeuren als je op een rij klikt?`
2. **Why you ask**, one short sentence: what this decides in the app.
3. **Options**, each on its own line, as `A`, `B`, `C` (max 3, or 4 if really needed). For each option write in plain words **what the user will see or what will happen** and, if useful, a tiny concrete example. Never use an option label alone.
4. **Recommended:** name one option and give one short reason.
5. Always offer the last option: `? Ik snap dit niet, leg het simpeler uit` (in my language). If I pick it, explain again with a different, more concrete example. Do not repeat the same wording.

Rules:
- One decision per question. Never combine two questions in one.
- No jargon. If a technical word is unavoidable, explain it in half a sentence the first time.
- Be literal and concrete. No "it depends", "maybe", idioms or hints. Say exactly what you mean.
- Prefer an example from the app ("in het Modules-overzicht zie je dan ...") over abstract descriptions.
- I can answer with just a letter. Accept "ok" as the recommended option.
- If I answer something unexpected, check back in one short sentence what you understood before continuing.

## When invoked

1. Identify the spec (`@` mention, path, or `specs/features/<id>/spec.md`). If none is clear, ask which spec to plan.
2. Read the spec, `AGENTS.md` (including any design principles it lists, such as **ADHD & autism design principles**), and the code/conventions it depends on.
3. If **Requirements** or **Out of scope** are still too vague to implement without product/scope guessing, stop. Tell the user to run **spec-grill-me** first. Do not write `plan.md` or `task.md`.
4. If `plan.md` or `task.md` already exists in that folder, ask before overwriting.
5. Split remaining gaps into: already decided by the spec/repo, vs implementation choices that would force guessing.

## Question rounds

Ask **3–6 questions per round** (prefer 3–4), then wait. Prefer the AskQuestion tool when options are few; otherwise ask conversationally. Either way, follow **How to ask a question**, so every option has a plain-words explanation.

Ask only **implementation** decisions: files, APIs, types, order, how. Do not re-grill product/scope. Do not ask:

- What the spec already states
- What the repo already decides (fold those facts into the plan)
- Pure trivia the implementer can choose without changing the outcome

After each round of answers:

1. Write or update `plan.md` and `task.md`.
2. Summarize what you added or tightened (a few bullets).
3. Start another round if remaining gaps would still force an implementer to guess.

Stop when both files are specific enough to implement without guessing, or when the user says stop.

## Design lens (ADHD & autism)

If `AGENTS.md` has a section **ADHD & autism design principles** (or similar audience/accessibility principles), apply this lens. If it has none, skip this whole section and do not add an ADHD/autism check.

Carry the spec's `ADHD/autism check` and the matching `AGENTS.md` principles into the plan:

- In **Technical context**, list which principles apply to this spec.
- In implementation details, pin the choices that affect them: where focus goes after an action, whether anything auto-navigates, whether anything animates, what the empty/error text says (literal wording in the UI language from `AGENTS.md`), minimum click-target size.
- Prefer the approach with fewer steps, fewer choices, and less visual movement when two approaches are otherwise equal.

## Code structure & React/TypeScript best practices (AGENTS.md)

Follow React & TypeScript best practices and `AGENTS.md` conventions when designing the plan so clean code is built in from the start:

- **Reuse first, without over-abstracting:** Before planning new API calls, DTO types, error/status mappers, UI components, or CSS classes, check existing modules (`src/services/`, `src/utils/`, `src/components/`, `src/context/`, `src/styles/global.css`) and reuse or extract shared helpers where behavior truly overlaps. Keep things simple and avoid speculative abstractions or future-proofing for hypothetical specs.
- **Keep layers separate:** Place each concern in its proper layer — UI/interaction in `src/screens/` and `src/components/`, shared React state in `src/context/`, API calls & storage in `src/services/` (no pure parsers or URL/domain transforms mixed into HTTP calls), pure logic/validation/mappers in `src/utils/`, styling/tokens in `src/styles/global.css` and `src/theme/tokens.ts` (avoid unnecessary wrapper `<div>`/`<section>` elements).
- **Focused components & pure helpers:** Split components (soft check: > ~150 lines) or complex logic functions (soft check: > ~30–40 lines) when they mix unrelated jobs, prefer focused prop/parameter types, and keep pure helpers (filtering, sorting, mapping, permission checks) free of hidden side effects like reading `localStorage` inside loops.
- **React & TypeScript hygiene:** Plan race-safe async data loading (cancellation flag or `AbortController` in `useEffect`), derive computed values instead of duplicating them in `useState`, and narrow/validate API data cleanly without unsafe type assertions (`as`).
- **Stay consistent:** Match sibling modules on parameter order, DTO shapes, error handling, RBAC helper patterns, and naming. If a spec relies on temporary client-side fallbacks or shared status rules, keep them in one shared place so screens stay in sync.

## Writing plan.md

Match recent plans in `specs/features/` (specificity and heading style):

- Title, link to `./spec.md`, one-line summary of what will be done
- **Technical context** — stack, existing files reused, API contracts, constraints (facts), applicable ADHD/autism principles
- **Target structure** — files to add/change/delete
- **Implementation details** — enough "how" to build (types, class maps, export shape, exact paths). Use short code sketches when they pin a choice.
- **Implementation order** — numbered steps
- **Out of scope** — from the spec, plus anything implied by the repo

Prefer bullets over prose. Do not add rationale or alternatives unless the user asked.

## Writing task.md

Always write `task.md` in the same folder. Match recent task files in `specs/features/`:

- Source links: `./plan.md` and `./spec.md`
- Hard constraints at the top as plain lines (not checkboxes)
- Grouped checkbox sections (feature areas, dedicated **Tests** tasks in `__tests__/`, then a **Verify** section)
- Each item is a concrete, checkable action an implementer can mark done
- Leave checkboxes unchecked
- Repeat hard constraints that prevent wrong work (e.g. "do not mount X on a page")
- Include test tasks covering pure utils/services, RBAC & route guards (e.g. `general_admin`, `company_admin`, granular permissions, read-only, nurse redirects), loading/empty/403/404/error retry states, and shared test state cleanup (`localStorage` / mocks)
- In **Verify**, add one checkable item per applicable ADHD/autism rule from the spec (e.g. "Switching views does not shift the page layout", "No new animation or sound", "All new labels are literal and in the UI language", "Click targets are at least 40px")
- In **Verify**, include the repo verification commands from `AGENTS.md` (`pnpm run lint`, `pnpm run typecheck`, `pnpm test`, `pnpm run build`) and a check that new/changed code follows React & TypeScript best practices and `AGENTS.md` conventions

Derive tasks from the plan. Do not invent work that is not in the spec or plan.
