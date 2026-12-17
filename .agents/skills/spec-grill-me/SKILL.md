---
name: spec-grill-me
description: >-
  Creates or clarifies a feature spec by asking the user batches of questions,
  then writing detailed requirements into the spec file. Use when the user says
  "grill me", @-mentions this skill, or explicitly asks to create or clarify a
  spec.
argument-hint: "path to a spec (e.g. specs/features/<id>/spec.md) or a new feature idea"
disable-model-invocation: true
---

# Spec grill-me

Create a new feature spec or turn a draft spec into an implementable spec by questioning the user, then writing or updating that spec file in place.

Do not implement the spec. Do not create `plan.md` or `task.md`.

If anything is unclear, please ask me instead of guessing.

You may add additional details to the spec if needed but try to keep it concise without losing essential details.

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

1. Identify the target spec (`@` mention, path like `specs/features/<id>/spec.md`, or a new feature idea):
   - If a spec file exists, read it and update it in place.
   - If no spec file exists yet and the user gave a feature idea, check `specs/features/` for the next available number (e.g. `24-<slug>/spec.md`). If the request covers multiple distinct domains (e.g. Accounts and Companies), ask in round 1 whether to split into separate feature specs or combine them before creating files.
   - If neither a spec nor a feature idea is clear, ask which spec or feature to grill.
2. Read `AGENTS.md` (including any design principles it lists, such as **ADHD & autism design principles**), `specs/product.md`, and the existing code, routes, navigation, and sibling specs it depends on.
3. Check domain & technical boundaries up front so you do not guess:
   - **API contract:** inspect existing `src/services/` DTOs and any available backend OpenAPI spec; flag missing endpoints or fields explicitly.
   - **RBAC & multi-tenancy:** identify role/permission boundaries (`general_admin`, `company_admin`, granular `permissions`, nurse vs. CMS access).
   - **Privacy & product rules:** respect rules in `specs/product.md` (e.g. supervisors see progress status only, never nurse answers).
   - **UI & navigation consistency:** check existing CMS patterns (`AppHeader` links, grouped lists, stretched-link rows, dialogs) so new views align with existing screens.
4. Split content into: already decided, implied by the repo, and would force an implementer to guess.

## Question rounds

Ask **3–6 questions per round** (prefer 3–4), then wait for answers. Prefer the AskQuestion tool when options are few; otherwise ask conversationally. Either way, follow **How to ask a question**, so every option has a plain-words explanation.

Ask only decisions that change **scope, files, API, UX, constraints, or acceptance**. Do not ask:

- What the spec already states
- What the repo already decides (fold those facts into the spec)
- Pure implementation trivia (library internals, exact class strings unless the spec cares)

After each round of answers:

1. Update the spec **in place**.
2. Summarize what you added or tightened (a few bullets).
3. Start another round if remaining gaps would still force guessing.

Stop when **Requirements** and **Out of scope** are specific enough to implement without guessing, or when the user says stop.

## Design lens (ADHD & autism)

If `AGENTS.md` has a section **ADHD & autism design principles** (or similar audience/accessibility principles), apply this lens. If it has none, skip this whole section and do not add an ADHD/autism check.

For any spec that changes UI or behavior, check it against those principles and ask only where the spec leaves a real gap. Typical gaps:

- What is the smallest first action, and what is prefilled or defaulted?
- What does the user see when empty, behind, or overwhelmed (no guilt wording)?
- Does anything happen automatically or unexpectedly (auto-navigation, auto-moving data, popups, sound, animation)?
- Can every destructive action be undone or confirmed? Is data ever lost silently?
- Is the wording literal and concrete (no idioms, no vague labels)?
- Does the layout stay still when the user acts (no jumping, no reflow)?

## Writing the spec

Keep an existing draft's headings and fill them in, or use the repo's standard structure from `specs/features/` for new specs:

- **Goal** — concise statement of what this spec delivers
- **Context** — current state, existing code/routes, API contracts, and permission rules (facts, not wishes)
- **Constraints** — layout, UX, accessibility, architecture, and dependency constraints
- **Requirements** — detailed, implementable rules (use subsections)
- **Acceptance Criteria** — concrete, checkable `- [ ]` items covering core flows, RBAC, loading/empty/error states, responsive/target checks, and tests
- **Out of Scope** — explicit exclusions

For UI specs, when the design lens applies, add a `### ADHD/autism check` subsection under **Requirements**: 3–6 concrete, checkable rules specific to this spec (not a copy of the generic principles).

Preserve extra headings the draft already has. Keep the user's title. Fix incomplete sentences and typos while updating.

Fold in matching `AGENTS.md` / codebase conventions. If the spec would contradict them, ask before choosing a side.

Match the specificity and heading style of recent feature specs in `specs/features/` (e.g. `specs/features/19-cms-module-list-view/spec.md`, `specs/features/22-module-and-case-crud/spec.md`) — covering routes, APIs, permissions, behaviors, acceptance criteria, and exclusions.

Keep the spec concise. Prefer bullets over prose. Do not add rationale, alternatives considered, or implementation steps unless the user asked for them.
