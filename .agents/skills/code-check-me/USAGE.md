# code-check-me: how to use it

## What it does

1. Explains one file or function into a short markdown note in `docs/code-notes/`.
2. Checks your own-words explanation against what the code actually does.
3. Saves your explanation and the check result right below the code explanation in that same `.md` file.

`docs/code-notes/` is gitignored, so your study notes stay local and never pollute commits. It never changes your source code.

## Two ways to start

### Option 1: Learn first (recommended for AI-made code)

Send just the target:

```
/code-check-me @src/utils/validation.ts
```

1. The AI writes a short, plain explanation to `docs/code-notes/src-utils-validation.md`.
2. Read the note, then close it (so you don't copy sentences).
3. Reply in chat with your explanation in your own words.
4. The AI grades you and saves your explanation + check result into the same `.md` file.

### Option 2: Explain right away

Send the target on line 1 and your explanation below it:

```
/code-check-me @src/utils/validation.ts
This checks the login form before sending it to the API.
If the email has no @ or the password is empty, it returns Dutch error text...
```

The AI grades you right away and writes both the code explanation and your explanation into `docs/code-notes/src-utils-validation.md`.

- Empty line 1 = uses your current `git diff` and picks the riskiest change.
- Use Shift+Enter for a new line if Enter sends your message.

## The steps

| Step | You | code-check-me |
|---|---|---|
| 1 | Send `/code-check-me @file` | Writes `## Code explanation` to `docs/code-notes/<file>.md` |
| 2 | Read the note, then close it | Waits |
| 3 | Reply in chat in your own words | Grades your explanation and updates the `.md` note |
| 4 | Fix any points marked Partly, Missed, or Wrong (up to 2 retries) | Grades only the fixed points and updates the `.md` note |
| 5 | Optional: change one small thing by hand | Not used |

No mode switching. No manual `NOTES.md` editing.

## 5 rules

1. One file or function at a time. Stop after each one.
2. Close the `.md` note before writing your reply. Use your own words — copied sentences count as `Partly`.
3. Use a real example: "when the email is empty, it returns..." instead of "it handles validation".
4. If you are not sure, guess. A wrong guess gets corrected.
5. The next day, try Option 2 on the same file without reading your note first.

## How to read the result

Line 1 is the verdict:

- **Understood**: purpose and main flow are correct.
- **Mostly**: right direction, but a key detail is vague or missing.
- **Not yet**: purpose or main flow is missing or wrong.

Each point gets a mark:

- **Got it**: correct and specific.
- **Partly**: right direction, vague, or copied from the doc.
- **Missed**: not mentioned.
- **Wrong**: the code does not do that.

## If you are stuck

- Send a guess. Even one sentence works.
- You have 2 retries. After that, the final corrections are saved to your `.md` note and it stops.
- If the AI seems wrong, check the code yourself. AI can make mistakes too.
