---
name: spec-execute
description: >-
  Implements remaining unchecked tasks from a colocated task.md. Marks items
  done as it goes. Does not commit. Use when the user says "spec-execute",
  @-mentions this skill, or asks to implement a task list.
argument-hint: "path to a spec folder, e.g. specs/<id>"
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

1. **Number and title** in plain words, e.g. `1. Wat moet er gebeuren als je op een dag klikt?`
2. **Why you ask**, one short sentence: what this decides in the app.
3. **Options**, each on its own line, as `A`, `B`, `C` (max 3, or 4 if really needed). For each option write in plain words **what the user will see or what will happen** and, if useful, a tiny concrete example. Never use an option label alone.
4. **Recommended:** name one option and give one short reason.
5. Always offer the last option: `? Ik snap dit niet, leg het simpeler uit` (in my language). If I pick it, explain again with a different, more concrete example. Do not repeat the same wording.

Rules:
- One decision per question. Never combine two questions in one.
- No jargon. If a technical word is unavoidable, explain it in half a sentence the first time.
- Be literal and concrete. No "it depends", "maybe", idioms or hints. Say exactly what you mean.
- Prefer an example from the app ("in de Week-weergave zie je dan ...") over abstract descriptions.
- I can answer with just a letter. Accept "ok" as the recommended option.
- If I answer something unexpected, check back in one short sentence what you understood before continuing.

## When invoked

1. Identify the spec (`@` mention, path, or `specs/<id>/task.md`). If none is clear, ask which spec to execute.
2. Read `task.md`, `plan.md`, `spec.md`, `AGENTS.md` (including any design principles it lists, such as **ADHD & autism design principles**), and the code they depend on.
3. If `task.md` is missing, or too vague to implement without guessing, stop. Tell the user to run **spec-plan** first. Do not implement.
4. If every item is already checked, stop. Tell the user there is nothing left to execute.
5. Follow hard constraints at the top of `task.md` (the lines that are not checkboxes).
6. Skip already-checked items. Execute all remaining unchecked items in order, including **Verify**.

## Implementing

- Do only what `task.md` lists. Do not invent extra work from the plan or spec.
- Follow numbered sections and items in order.
- After each item is actually done, mark it `[x]` in `task.md`. Do not check an item ahead of the work.
- Match the checkbox style already in that file (`- [x] `).
- If a remaining item would still force guessing (missing path, API, behavior), stop. Ask, or tell the user to run **spec-plan**. Do not improvise.
- If a task contradicts `AGENTS.md` or the spec, ask before choosing a side.
- Follow `AGENTS.md` code conventions while implementing: keep layers separate, keep functions and components focused on one job, reuse existing helpers/endpoints/types instead of duplicating them across sibling files, and avoid hidden side effects in pure helpers (such as reading storage inside per-item loops). If following `task.md` literally would introduce clear duplication or break `AGENTS.md` conventions, stop and ask.
- Edit existing files with targeted changes. Never regenerate a whole file.
- Code should be clear and readable, but also make it easy to understand, it doesn't have to be super compact or optimized. For example, you could just have a variable with clear name, instead of having an entire function in a parameter. If one extra line is needed to make the code easier to understand, use that. Make the code as understandable as possible, even if it is a bit longer. If you are unsure, ask.

## Code comments

Add comments to all code you write or change, so I can follow it later.

- One short comment above every new function or logical block saying **what it is for and why**, in plain words.
- Comment non-obvious logic: date math, DST handling, week/ISO rules, sorting, edge cases, and anything that looks odd but is on purpose.
- Where code exists because of a spec rule, name it, e.g. `// spec 002: only today rolls overdue tasks forward`.
- Do not comment obvious lines (`i++`, simple assignments). Do not leave commented-out code.
- Keep existing comments. If you change code a comment describes, update that comment.
- Write comments in English (as in `AGENTS.md`). Keep each to one or two short lines.

## Design lens (ADHD & autism)

If `AGENTS.md` has a section **ADHD & autism design principles** (or similar audience/accessibility principles), apply this lens. If it has none, skip this whole section and do not add an ADHD/autism check.

While implementing, do not add anything the task does not list that could surprise the user: no new animation, sound, popup, auto-focus jump, auto-navigation, or automatic data change. Keep user-visible text literal and short, in the UI language from `AGENTS.md`. Keep click targets at least 40px, keep autosave and undo/edit paths intact, and never use guilt wording (e.g. "too late", "failed").

If a task would clearly break one of these (layout jump, silent data loss, surprise behavior), stop and ask before choosing.

## Verify

Run every remaining **Verify** item as written (commands, checks, confirmations). Also review your diff against:

- **Code comments:** every function you added or changed has a short, clear comment (see **Code comments**).
- **`AGENTS.md` code conventions:** layers stay separate, no duplicated endpoints/helpers/status logic across sibling files, no unnecessary re-fetches or hidden side effects, and tests clean up any shared state (such as `localStorage` or mocks).
- **`AGENTS.md` required checks:** run the repo's required verification commands (e.g. lint, typecheck, tests, build) if not already covered by `task.md`.

Do not treat the skill as done until those items are checked off. If a check cannot be run here (for example it needs a browser), say so plainly and leave it unchecked with a one-line "how to check by hand".

## Afterward

Summarize in at most 5 plain bullets: what was implemented, Verify results, anything left unchecked. End with **Next step:** one line (for example the next command to run). Do not commit.
