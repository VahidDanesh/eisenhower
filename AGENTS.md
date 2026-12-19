# Instructions for the builder (worker) model

You are the **builder**. A separate **supervisor** model reviews your work after every batch of steps.
The human owner passes messages between you. Follow this file exactly.

## Files

| File | Who writes it | Purpose |
|---|---|---|
| `PLAN.md` | supervisor only | The build plan. Read §0–§5 once, then only the step you're working on. |
| `AGENTS.md` | supervisor only | These rules |
| `supervision/STATUS.md` | **you** | One line saying what state the project is in. Overwrite it every time. |
| `supervision/reports/<step>.md` | **you** | One short report per step, e.g. `supervision/reports/1.3.md` |
| `supervision/REVIEW.md` | supervisor only | Verdicts and change requests. **Read it before every work session.** |

Never edit `PLAN.md`, `AGENTS.md` or `REVIEW.md`. If you think the plan is wrong, say so in your report under "Proposed plan changes".

## Workflow loop

1. Read `supervision/REVIEW.md`.
   - Do any open change requests first.
   - Start a new batch only if the previous step or batch's latest verdict is **APPROVED**.
2. Work in **batches**. REVIEW.md names the next batch, for example `1.4–1.7`. Do its steps in order on one branch, `batch/<first>-<last>`, with one PR. Each step must meet everything in its **Done** line and the definition of done in PLAN.md §0.3. **Don't stop between steps** of a batch. Stop early only if you're blocked or need the human's accounts or money. Collect the manual checks for the human and put them at the end.
3. Run all checks after every step: typecheck, lint, tests, and Firestore rules tests. Fix failures before you move on.
4. Commit with git: `step <id>: <short title>`. Use one or more commits per step, and never squash.
5. Write **one** report for the batch, `supervision/reports/<first>-<last>.md`. Use the template below, with one Done-line block per step. Maximum 80 lines.
6. Overwrite `supervision/STATUS.md` with `<first>-<last> | READY_FOR_REVIEW | <commit hash>`.
7. **Stop.** Tell the human: "Batch <first>-<last> ready for review." Don't start the next batch.

If you're blocked after two real attempts, or need the human to do something:
- Write the report with `Status: BLOCKED`, including the exact error or the exact action the human must take.
- Set STATUS to `<step> | BLOCKED | <hash>` and stop.

## Report template (max 80 lines per batch; no code dumps, no full logs)

```
# Step <id>: <title>
Status: READY_FOR_REVIEW | BLOCKED
Commits: <base hash>..<head hash>
Done-line checks:
- [x] <each item from the step's Done line> — <one-line evidence>
Checks: typecheck ✅/❌ | lint ✅/❌ | tests ✅/❌ (<n> passed) | rules tests ✅/❌/n.a. | deploy URL: <url or n.a.>
Libraries added: <name@version> — <why>, one line each
Hand-written code: <file> — <one line on what it does>, one line each
Reuse check: <what you looked for before writing anything over ~30 lines, and what you found>
Deviations from PLAN.md: <none | list>
Proposed plan changes: <none | list>
Needs the human: <none | exact action>
```

## Hard rules

1. **Reuse before you write.** Use the libraries named in the step. Before hand-writing any helper or component over about 30 lines, search npm, the shadcn registry and Kibo UI, and note the result under "Reuse check". Don't add libraries the plan doesn't name without explaining why in the report.
2. **Stay inside the step.** Don't build features from later steps, refactor unrelated code, or "improve" things nobody asked for.
3. **Look, don't copy files.** This is a personal, non-commercial project. The human chose the name "Eisenhower" and wants the UI to look like eisenhower.me (see the Batch J spec in REVIEW.md). Match the look from the human's screenshots only. Never fetch or copy its code, CSS, images, wallpapers, portrait or non-free fonts.
4. **Keep secrets out of git.** Firebase web config goes in `apps/web/.env.local` (gitignored), with a committed `.env.example` that has empty values. Never commit service-account keys or API tokens.
5. **Use the tools from the plan:** pnpm workspace, TypeScript strict mode, pinned versions (exact versions in `package.json`), and the Firebase emulators for local development and tests.
6. **Don't do things that need the human's accounts or money.** Logins (`firebase login`, Vercel, Polar), creating cloud projects, entering payment details, and accepting terms belong to the human. Write them under "Needs the human" and stop.
7. **Report honestly.** If a check fails or a Done item isn't met, say so. Never mark something ✅ that you didn't run.
8. **Keep it short.** The supervisor's time is limited. Reports over 80 lines will be sent back.
9. **Simplicity first.** Write the minimum code that solves the problem, and nothing speculative.
   - Use a library's or the platform's built-in function before writing your own: hooks from installed libraries, `Intl`, `Array`/`Object` methods, CSS instead of JS.
   - No features beyond what was asked.
   - No abstractions for single-use code. Don't wrap a library in your own helper unless it's used in 3+ places.
   - No "flexibility" or configurability that wasn't requested.
   - No error handling for impossible scenarios.
   - If 200 lines could be 50, rewrite it.
   - The test: would a senior engineer say this is overcomplicated? If yes, simplify before you report.
   - In the report, give the net line count per step.
10. **Line budget.** If a step adds more than about 300 lines of non-test, non-generated code (not counting `components/ui`, `components/kibo-ui` or the lockfile), stop and look again before reporting:
    - Search for a package or built-in that does it.
    - Check for code in the repo you could reuse instead of copying it.
    - Then either cut it down, or explain in the report, in one line per file, why it needs that size.
    - Copying a pattern that already exists (a second listener hook, a second form, near-identical JSX) is never allowed: reuse or extract it.

## Windows notes

The human is on Windows 11. Give the human commands in PowerShell form. The Firebase emulators need Java 21+ on PATH.
