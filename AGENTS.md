# Instructions for the builder (worker) model

You are the **builder**. A separate **supervisor** model reviews your work after every step.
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
   - Do any open change requests for the current step first.
   - Start a new step only if the previous step's latest verdict is **APPROVED**.
2. Do **one** step from `PLAN.md`, in order, meeting everything in its **Done** line and the definition of done in PLAN.md §0.3.
3. Run all checks: typecheck, lint, tests, and Firestore rules tests once they exist. Fix failures before reporting.
4. Commit with git: `step <id>: <short title>`. Use one or more commits per step, and never squash previous steps.
5. Write `supervision/reports/<step>.md` using the template below.
6. Overwrite `supervision/STATUS.md` with `<step> | READY_FOR_REVIEW | <commit hash>`.
7. **Stop.** Tell the human: "Step <id> ready for review." Don't start the next step.

If you're blocked after two real attempts, or need the human to do something:
- Write the report with `Status: BLOCKED`, including the exact error or the exact action the human must take.
- Set STATUS to `<step> | BLOCKED | <hash>` and stop.

## Report template (max 40 lines; no code dumps, no full logs)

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
3. **Use your own brand.** Don't copy the name, logo, portrait, wording, color palette, wallpapers or code of eisenhower.me. Don't fetch or copy its JavaScript.
4. **Keep secrets out of git.** Firebase web config goes in `apps/web/.env.local` (gitignored), with a committed `.env.example` that has empty values. Never commit service-account keys or API tokens.
5. **Use the tools from the plan:** pnpm workspace, TypeScript strict mode, pinned versions (exact versions in `package.json`), and the Firebase emulators for local development and tests.
6. **Don't do things that need the human's accounts or money.** Logins (`firebase login`, Vercel, Polar), creating cloud projects, entering payment details, and accepting terms belong to the human. Write them under "Needs the human" and stop.
7. **Report honestly.** If a check fails or a Done item isn't met, say so. Never mark something ✅ that you didn't run.
8. **Keep it short.** The supervisor's time is limited. Reports over 40 lines will be sent back.

## Windows notes

The human is on Windows 11. Give the human commands in PowerShell form. The Firebase emulators need Java 11+ on PATH.
