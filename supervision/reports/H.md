# Batch H report — H0a, H0b, H1–H5

Branch: `batch/H0-H5` (latest code commit: `9f7c269`).
Non-test diff (`afd983a..9f7c269`, excl. lockfile, tests, generated icons, supervision docs): **+533 / -22 (+511 net lines)** — under the **≤ 600** target.

## Summary of changes
- **H0a (`1606759`) — API `ERR_REQUIRE_ESM` on Vercel**
  - Reproduced locally with `NODE_OPTIONS=--no-experimental-require-module node apps/api/smoke.mjs` -> failed with `ERR_REQUIRE_ESM: require() of ES Module .../jose@6.3.1/... from .../jwks-rsa@4.1.0/src/utils.js`.
  - Fixed with **option (a)**: added `overrides: { 'jwks-rsa>jose': 5.10.0 }` in `pnpm-workspace.yaml` (`jose@5.10.0` ships CJS `./dist/node/cjs/index.js`).
  - Updated `apps/api/package.json` `smoke` script to `node --no-experimental-require-module smoke.mjs`.
  - Added a test in `apps/api/src/tokens.test.ts` exercising `jwks-rsa`'s `retrieveSigningKeys` with a generated RSA JWK -> SPKI PEM (the path `verifyIdToken` uses).
- **H0b (`fceb082`) — Proper app icons**
  - Generated PNG/ICO icons from `apps/web/public/favicon.svg` via `pnpm dlx @vite-pwa/assets-generator@2.0.0 --preset minimal-2023` (no new devDep): `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon.ico`.
  - Split `purpose: "any"` and `purpose: "maskable"` in `apps/web/vite.config.ts`.
  - Added `<meta name="theme-color" content="#186A73">`, `<link rel="icon" href="/favicon.ico" sizes="48x48">`, and `<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png">` in `apps/web/index.html`.
- **Schema, backup & rules (`b963e1d`, `f441f14`)**
  - Added `today: 'YYYY-MM-DD' | null` and `steps: { id, text, done }[]` (max 20, text 1–120 chars) to `@app/shared` (`tasks.ts`, `backup.ts`, re-exported from `index.ts`), `tasks-query.ts`, `use-task-mutations.ts`, and `settings/backup.ts` (export + import; old backups default to `null` / `[]`).
  - Updated `firestore.rules`: `today` allowed for all plans (validated date or null); `steps` gated behind General plan (`list.size() <= 20`). Both optional on existing docs so older tasks still update cleanly. Added rules test in `firestore.rules.test.ts`.
- **H1 (`5a35d32`, `9f7c269`) — Capture in 1 second**
  - Added `apps/web/src/features/inbox/quick-capture.tsx` rendered globally inside `AppLayout` when signed in.
  - Laptop hotkey **`c`** (`i` already opens the Matrix Inbox sheet, kept intact). Phone floating **`+`** button above the quadrant switcher (`bottom-36` on Matrix, `bottom-4` elsewhere).
  - Reuses `parseQuickAdd` and `createTask`; saves to top of Inbox (Free: Do first), shows `"Saved"` toast, clears input, keeps dialog open; `Esc` closes.
  - Added PWA manifest shortcut `"Capture"` -> `/?capture=1` (derived state, no `useEffect`).
- **H2 (`a30cc2d`) — Pick 3 for today**
  - Added `Today` / `Remove from today` item in task `⋮` menu, hotkey `t`, `Today` badge on picked rows, and top **Today strip** on Matrix (desktop & phone, hidden when empty).
  - 4th pick shows toast: `"You have 3 for today. Finish or unpick one."`. Uses local `todayDateKey()`; older picks simply don't count.
- **H3 (`bb744d8`) — `/now` screen**
  - Added `apps/web/src/features/now/now-page.tsx`, route `/now`, **first** nav item (`Now`), and manifest `start_url: '/now'`.
  - Picks first unfinished Today pick -> else top of Do first -> else top of Schedule. Shows title, interactive steps, **Start focus**, **Done** (plays soft `clear.wav` + undo toast), and **Not now** (in-memory skip for current visit). Empty state matches spec.
- **H4 (`bb744d8`, `a30cc2d`) — Break into small steps**
  - Added shared `apps/web/src/features/tasks/steps-list.tsx` used in Task details (Enter adds, checkbox toggles, `×` deletes; no reordering, no auto-complete) and `/now` (checkboxes only). Task rows show `done/total` badge (e.g. `2/5`).
- **H5 (`eefd788`) — Visual timer**
  - Wrapped Focus countdown digits in a CSS `conic-gradient` ring driven by `displaySeconds / plannedSec` (no library, no animation); count-up mode keeps digits only.

## Verification
- `pnpm -r typecheck`: pass (shared, api, web).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` moved away** (restored after): pass — shared 18/18, api 3/3, web 71/71 (92 total).
- `pnpm build`: pass — `dist/manifest.webmanifest` verified with `start_url: "/now"`, `shortcuts: [{"name":"Capture","url":"/?capture=1"}]`, and split `any`/`maskable` PNG icons.
- `pnpm --filter @app/api smoke` (`--no-experimental-require-module`): `smoke ok: /v1/health 200, /openapi.json 200`.
- `firebase deploy --only firestore:rules --dry-run`: `Dry run complete!`.
- `pnpm test:rules` (Java 21): **15/15 passed**.
- Preview channel: `https://eisenhower-planning--batch-h-c8ulduuv.web.app` (zero console errors, zero HTTP 4xx/5xx).
  - Verified live: `Now` is first nav item; `c` opens Quick capture, Enter shows `"Saved"` toast and keeps dialog open, `Esc` closes; `/now` empty state renders; 375×812 phone floating `+` sits cleanly above quadrant switcher (6px gap, no overlap).
  - Screenshot: `supervision/screens/batch-h-mobile.png` (375×812).
  - **Blocked on undeployed rules:** live task create returned `"Add failed"` because new `today`/`steps` fields aren't in the currently deployed prod `firestore.rules` yet. Once deployed, Today toggle, `/now` card, and focus countdown ring can be clicked live.

## Needs the human / supervisor
1. **Deploy updated `firestore.rules` (required before testing/using Batch H on prod):**
   `firebase deploy --only firestore:rules --project eisenhower-planning`
2. **Redeploy `waymark-api` on Vercel** to verify H0a fixes the `ERR_REQUIRE_ESM` 500 (`/v1/health`, `/docs`, `/mcp`).
3. **No new indexes or env vars** needed for Batch H.
