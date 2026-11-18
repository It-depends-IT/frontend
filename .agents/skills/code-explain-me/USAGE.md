# code-check-me: how to use it

## What it does

You explain code in your own words. The AI tells you if you understood it.
It does not explain first. It does not change any code.

## How to start

Send one message:

```
/code-check-me @src/utils/rollover.ts
This runs when the user opens the Today view. It takes all tasks
that are not done and have a date before today. It changes their
date to today...
```

- Line 1: the file or function.
- The lines after: your explanation.
- Empty line 1 = it uses your current git diff and picks the riskiest change.

Use Shift+Enter for a new line if Enter sends your message.

## The steps

| Step | You | code-check-me |
|---|---|---|
| 1 | Open one file. Ask Copilot to explain it (Ask mode). | Not used |
| 2 | Write 3 lines in `NOTES.md`, in your own words. | Not used |
| 3 | Check one answer in the docs. | Not used |
| 4 | Send `/code-check-me @file` and your 3 lines. | Grades your lines |
| 5 | Fix the lines it marks Partly, Missed or Wrong. Send again. | Grades only the fixed lines |
| 6 | Change one thing by hand. | Not used |
| 7 | Commit. | Not used |

Steps 1 to 3 teach you. Step 4 checks you.

## 6 rules

1. One file at a time. Stop after each file.
2. Write your lines before you look at Copilot's answer again.
3. Use a real example: "when the user taps Friday, then..." and not "it handles the date".
4. If you are not sure, write a guess. A wrong guess gets corrected. Silence teaches nothing.
5. Do not copy Copilot's words. If you cannot say it differently, you do not understand it yet.
6. The next day, explain the same file again with no notes. This shows what you remember.

## How to read the result

Line 1 is the verdict.

- **Understood**: the purpose and the main flow are correct.
- **Mostly**: you have the direction, but a key detail is vague or missing.
- **Not yet**: the purpose or the main flow is missing or wrong.

Each point has a mark:

- **Got it**: correct and specific.
- **Partly**: right direction, vague.
- **Missed**: you did not mention it.
- **Wrong**: the code does not do that.

## If you are stuck

- You may send a guess. Even one sentence works.
- You have 2 retries. After that it shows the corrections and stops.
- If the AI seems wrong, check the code or the docs yourself. The AI can make mistakes too.

## Tokens (rough)

About 3,000 to 5,000 per run on one function. A diff costs more.
A new chat for each file keeps the cost low.
