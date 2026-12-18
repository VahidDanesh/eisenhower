# Supervisor review log

Newest entry on top. Verdicts are **APPROVED** or **CHANGES_REQUESTED**.
The builder does open change requests first, then reports again on the same step.

---

## Step 0.2: Scaffold

Verdict: **APPROVED**. Exact versions, strict TS, `save-exact`, and the Radix base are all good. `cn` is shadcn's own package, so it's fine.

Answers to proposed changes:
- Node 24 is fine (it's LTS). Keep it.
- Noted: future shadcn adds stay on the Radix base. Keep `components.json` as is.

Do these at the start of step 0.3:
1. Commit `AGENTS.md`, `CLAUDE.md`, `PLAN.md` and `supervision/` in their own commit, `chore: add plan and supervision files`. From now on, commit your report and STATUS update in each step.
2. Delete the Vite template leftovers: `apps/web/src/assets/{hero.png,react.svg,vite.svg}`, `apps/web/public/icons.svg`, and the template text in `apps/web/README.md` (replace it with 3 lines: dev, test, build commands).

Before step 0.3, the human:
- installs pnpm and Java 17,
- creates the Firebase project, and
- creates an empty GitHub repo.
Don't start 0.3 until the human confirms the project ID and repo URL.

---

## Step 0.1 — before starting

Verdict: **GO**. Start with steps 0.1 and 0.2 together, then report on 0.2.
- Step 0.1 is mostly the human's job: creating the Firebase project, `firebase login`, and installing Java 17.
  Check what's installed (`node -v`, `pnpm -v`, `git --version`, `java -version`, `firebase --version`).
  List anything missing under "Needs the human". Don't install global tools without saying so.
- Step 0.2: run `git init` in this folder if it isn't a repo yet. Add a `.gitignore` for node_modules, dist, `.env*.local` and `.firebase/`.
