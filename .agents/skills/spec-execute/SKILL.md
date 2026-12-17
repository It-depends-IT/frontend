---
name: spec-execute
description: >-
  Implements remaining unchecked tasks from a colocated task.md. Marks items
  done as it goes. Does not commit. Use when the user says "spec-execute",
  @-mentions this skill, or asks to implement a task list.
argument-hint: "path to a spec folder, e.g. specs/features/<id>"
disable-model-invocation: true
---

# Spec execute

Implement remaining unchecked tasks from a spec's `task.md`.

Do not rewrite the spec, plan, or tasks. Only mark checkboxes in `task.md`.
Do not commit unless the user separately asks.

If anything is unclear, ask instead of guessing.

## Communication

- Reply in the language I write in.
- While working, keep updates to one short line per finished group of tasks.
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

1. Identify the spec (`@` mention, path, or `specs/features/<id>/task.md`). If none is clear, ask which spec to execute.
2. Read `task.md`, `plan.md`, `spec.md`, `AGENTS.md` (including any design principles it lists, such as **ADHD & autism design principles**), and the code they depend on.
3. If `task.md` is missing, or too vague to implement without guessing, stop. Tell the user to run **spec-plan** first. Do not implement.
4. If every item is already checked, stop. Tell the user there is nothing left to execute.
5. Follow hard constraints at the top of `task.md` (the lines that are not checkboxes).
6. Skip already-checked items. Execute all remaining unchecked items in order, including **Verify**.

## Implementing

- Do only what `task.md` lists. Do not invent extra features or change planned behavior, though small local extractions (a private hook, sub-component, or shared helper) to avoid duplication or oversized files are allowed.
- Follow numbered sections and items in order.
- After each item is actually done, mark it `[x]` in `task.md`. Do not check an item ahead of the work.
- Match the checkbox style already in that file (`- [x] `).
- If a remaining item would still force guessing (missing path, API, behavior), stop. Ask, or tell the user to run **spec-plan**. Do not improvise.
- If a task contradicts `AGENTS.md` or the spec, ask before choosing a side.
- Follow React & TypeScript best practices and `AGENTS.md` conventions while implementing:
  - Keep layers separate (`screens`/`components`, `context`, `services`, `utils`, `styles`/`theme`), reuse existing helpers/endpoints/components/CSS instead of duplicating them, and leave out unused exports, dead branches, or speculative code.
  - Keep components and functions focused on one job, flatten deep nesting with early returns, use focused prop/parameter types, and keep pure helpers free of hidden side effects (such as reading `localStorage` inside loops).
  - Keep React state/effects and types clean: guard async `useEffect` fetches against unmount/stale-response races, derive values instead of duplicating them in `useState`, avoid unsafe type casts (`as`), and avoid unnecessary wrapper `<div>`/`<section>` elements.
  - If following `task.md` literally would introduce clear duplication or break `AGENTS.md` conventions, stop and ask.
- Edit existing files with targeted changes. Never regenerate a whole file.
- Code should be clear and readable, not overly compact or clever. For example, use a clearly named intermediate variable instead of cramming an entire function call into a parameter. If one extra line makes the code easier to understand, use it. If you are unsure, ask.

## Code comments

Add concise comments to the code you write or change so it is easy to follow later (matching `AGENTS.md`):

- One short comment above every new function and non-obvious logical block saying **what it is for and why**, in plain words.
- Comment non-obvious logic: permission/RBAC checks, status mapping, sorting, fallback rules, edge cases, and anything that looks odd but is on purpose.
- Where code exists because of a spec rule, name it, e.g. `// spec 22: editing a published case creates a new concept copy`.
- Do not comment obvious lines (`i++`, simple assignments, self-explanatory JSX). Do not leave commented-out code.
- Keep existing comments. If you change code a comment describes, update that comment.
- Write comments in English (as in `AGENTS.md`). Keep each to one or two short lines.

## Design lens (ADHD & autism)

If `AGENTS.md` has a section **ADHD & autism design principles** (or similar audience/accessibility principles), apply this lens. If it has none, skip this whole section and do not add an ADHD/autism check.

While implementing, do not add anything the task does not list that could surprise the user: no new animation, sound, popup, auto-focus jump, auto-navigation, or automatic data change. Keep user-visible text literal and short, in the UI language from `AGENTS.md`. Keep click targets at least 40px, keep autosave and undo/edit paths intact, and never use guilt wording (e.g. "too late", "failed").

If a task would clearly break one of these (layout jump, silent data loss, surprise behavior), stop and ask before choosing.

## Verify

Run every remaining **Verify** item as written (commands, checks, confirmations). Also review your diff against:

- **Code comments:** every new function and non-obvious logic block has a short, clear comment (see **Code comments**).
- **React/TypeScript & `AGENTS.md` self-review** (run per spec if executing multiple specs):
  - Check line counts of new/changed components (~150 lines soft check) and logic functions (~30–40 lines) and split if a file mixes unrelated jobs.
  - Check for duplicated helpers/effects, dead branches, `eslint-disable` comments, stale comments, unsafe type casts, and unused CSS/exports.
  - Check for unnecessary or eager API calls (e.g. fetching inactive tabs on mount) and layout shifts during async loading.
  - Confirm layers stay separate, async `useEffect` fetches are race-safe, pure helpers have no hidden side effects, and tests cover RBAC/403/404/empty/error states while cleaning up shared state (`localStorage`, mocks).
- **`AGENTS.md` required checks:** run `pnpm run lint`, `pnpm run typecheck`, `pnpm test`, and `pnpm run build` if not already covered by `task.md`.

Do not treat the skill as done until those items are checked off. If a check cannot be run here (for example it needs a browser), say so plainly and leave it unchecked with a one-line "how to check by hand".

## Afterward

Summarize in at most 5 plain bullets: what was implemented, Verify results, anything left unchecked. End with **Next step:** one line (for example the next command to run). Do not commit.
