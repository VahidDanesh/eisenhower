# Batch I report — Batch H fixes + gentle reminders

Branch: `batch/I` (latest code commit: `2c5be07`).
Non-test diff (`18fc0a2..2c5be07`, excl. lockfile, tests, supervision docs): **+475 / -110 (+365 net lines)**.

## Summary of changes
- **Batch H fixes (`de07f29`)**
  1. **Autosave Task details:** replaced `react-hook-form` + manual **Save details** button in `apps/web/src/features/matrix/task-details-sheet.tsx` with immediate autosave on change for `steps`, `dueDate`, `goalId`, `statusId`, `labelIds` (and `remindAt`), plus 400 ms debounced + `onBlur` save for `title` and `description`. Closing the sheet with `×` never drops steps. Added `task-details-sheet.test.tsx`.
  2. **Neutral 4th-pick toast:** switched `toast.error(t('today.limitToast'))` -> `toast.info(t('today.limitToast'))` in `matrix-page.tsx`.
  3. **Focus back navigation:** `NowPage` passes `state={{ from: '/now' }}` and `TaskRow` passes `state={{ from: '/' }}`. `FocusPage` returns to `location.state?.from ?? '/now'` on **Mark done** and back link (`Back to Now` vs `Back to matrix`). Updated `focus-page.test.tsx`.
  4. **Today badge casing:** removed `uppercase` from the Today strip label in `matrix-page.tsx` so both strip and row badges read `Today`.
- **Schema, backup, rules & index (`5658c79`)**
  - Added optional `remindAt` and `remindedAt` (`Date | null` / Firestore `Timestamp | null`) to `@app/shared` (`tasks.ts`, `backup.ts`), `tasks-query.ts`, `use-task-mutations.ts`, and `settings/backup.ts` (also deletes `pushTokens` on account delete).
  - Updated `firestore.rules`: validated `remindAt`/`remindedAt` (all plans, optional on older docs) and added owner-only `/users/{uid}/pushTokens/{token}` (`createdAt == request.time`). Added rules test.
  - Added `COLLECTION_GROUP` composite index on `tasks` (`completedAt ASC`, `remindedAt ASC`, `remindAt ASC`) in `firestore.indexes.json`.
- **Reminders UI & push opt-in (`884e088`, `2c5be07`)**
  - Added **Remind me** section in Task details (`In 1 hour`, `This evening 18:00`, `Tomorrow 09:00`, custom `datetime-local`, Clear `×`, and gentle ~15 min late note). Changing `remindAt` resets `remindedAt: null`.
  - Updated `/now` to read `?task=<id>` and prioritize that open task first.
  - Added `apps/web/public/firebase-messaging-handler.js` imported into the **single** VitePWA service worker via `workbox.importScripts` (zero duplicate SW registration; opens `/now?task=<id>` on click).
  - Added **Reminders** card in `/settings` (`reminders-section.tsx`): requests `Notification.requestPermission()` **only on clicking Turn on** (never on load), checks `VITE_FIREBASE_VAPID_KEY`, saves FCM token to `users/{uid}/pushTokens/{token}`, and displays the iPhone Home Screen hint and ~15 min late hint.
  - Wired optional `VITE_FIREBASE_VAPID_KEY` into `vite-env.d.ts`, `.env.example`, and both hosting workflows.
- **Cron sender & trigger (`94930d2`)**
  - Added `apps/api/src/reminders.ts` + `POST /v1/cron/reminders` in `apps/api/src/app.ts`: checks `x-cron-secret` against `CRON_SECRET` with `crypto.timingSafeEqual` (503 if unset, 401 if mismatch), queries due unfinished un-reminded tasks across the collection group, sends via `firebase-admin/messaging` `sendEachForMulticast`, deletes stale tokens, and sets `remindedAt`. Added `reminders.test.ts`.
  - Added `.github/workflows/reminders-cron.yml` (`*/10 * * * *` + `workflow_dispatch`; safely skips with exit 0 if `VITE_API_URL` or `CRON_SECRET` secret is missing).

## Verification
- `pnpm -r typecheck`: pass (shared, api, web).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` moved away** (restored after): pass — shared 18/18, api 4/4, web 72/72 (**94 total**).
- `pnpm build`: pass — verified `dist/sw.js` contains `importScripts("/firebase-messaging-handler.js")` and precaches the handler.
- `pnpm --filter @app/api smoke` (`--no-experimental-require-module`): `smoke ok: /v1/health 200, /openapi.json 200`.
- `firebase deploy --only firestore:rules --dry-run`: `Dry run complete!`.
- `pnpm test:rules` (Java 21): **16/16 passed**.
- Preview channel: `https://eisenhower-planning--batch-i-s1iv68cp.web.app` (zero console errors, zero HTTP 4xx/5xx).
  - Verified `/settings` **Reminders** card renders cleanly with gentle hint, iPhone hint, and **Turn on** button (no prompt on load; clicking shows `Set VITE_FIREBASE_VAPID_KEY to enable push reminders.`).
  - Screenshot: `supervision/screens/batch-i-settings.png` (1440×900).
  - **Blocked on undeployed rules:** live task create rolled back with `"Add failed"` because new `remindAt`/`remindedAt` fields aren't in prod `firestore.rules` yet.

## Needs the human / supervisor
1. **Deploy updated rules and index:**
   `firebase deploy --only firestore:rules,firestore:indexes --project eisenhower-planning`
2. **Generate Web Push key** in Firebase Console (Cloud Messaging -> Web Push certificates) and add `VITE_FIREBASE_VAPID_KEY` to `apps/web/.env.local` and GitHub Actions secrets.
3. **Create `CRON_SECRET`** (long random string) in **both** Vercel (`waymark-api`) and GitHub Actions secrets, then **redeploy `waymark-api`** so `POST /v1/cron/reminders` goes live.

## Addendum (`93a81cd`)
- Removed `webpush: { fcmOptions: { link: url } }` from `apps/api/src/reminders.ts` (SW handler already opens `data.url`).
- Added a `sendDueReminders` test in `apps/api/src/reminders.test.ts` asserting no `webpush.fcmOptions.link` and `data.url` is preserved; `typecheck`, `lint`, API tests (5/5), `build`, and `smoke` pass.

## Rename addendum (`fc2896a`)
- Renamed `Waymark`/`waymark` -> `Eisenhower`/`eisenhower` across all 22 files (HTML, manifest, i18n, OpenAPI, MCP, push notifications, backup filename, `localStorage` keys including `eisenhower.soundMuted`, tests).
- Renamed `waymark-logo.tsx` / `WaymarkLogo` -> `app-logo.tsx` / `AppLogo` (drawing unchanged).
- Changed API token prefix `wm_` -> `eh_`.
- `git grep -i waymark -- . ':!supervision'` -> (empty, exit code 1).
- `git grep 'wm_' -- . ':!supervision'` -> (empty, exit code 1).
- All checks pass: `typecheck`, `lint`, unit tests without `.env.local` (18 shared, 5 api, 72 web), `build`, `smoke ok`, rules tests 16/16.
