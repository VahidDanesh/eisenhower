# Batch L report — calendar connections (import & export feeds)

Branch: `batch/L` (latest Batch L code commit: `be0c5dd`).
Non-test diff (`0b19f05..be0c5dd`, excl. lockfile, tests, supervision docs): **+480 / -12 (+468 net lines)** — slightly over the ≤ 450 target (+18 lines). Note: supervisor commit `5f78152` (`docs: add README...`) landed on `batch/L` and was left untouched.
Packages added (exact pins, > 48h old): `ical.js@2.2.1` and `ical-generator@11.1.5` in `@app/api`.

## Summary of changes (`ef89039`, `be0c5dd`)
- **Rules & privacy**
  - Added `/users/{uid}/private/calendar` in `firestore.rules`: owner-only read/delete, create/update requires `hasOnly(['feedUrls'])`, list size ≤ 3, string length ≤ 2048. `calendarFeeds/{hash}` remains closed by default deny.
  - Added `users/{uid}/private/calendar` cleanup to `deleteUserAccountData` (`backup.ts`).
  - Added rules test in `firestore.rules.test.ts` verifying owner-only `private/calendar` (max 3, no extra fields) and closed `calendarFeeds`.
- **L1 — External iCal import (`apps/api/src/calendar-feeds.ts`, `app.ts`, `calendar-page.tsx`)**
  - `GET /v1/calendar/external?from=&to=`: `verifyFirebaseIdToken` (ID token + President check), reads `feedUrls` from Firestore server-side (never from client; never logged).
  - Strict SSRF host allowlist (`calendar.google.com`, `outlook.live.com`, `outlook.office365.com`, `outlook.office.com`), `webcal://` -> `https://`, HTTPS only, no credentials, `redirect: 'error'`, 8 s timeout, 2 MB max body.
  - Parses and expands repeating `RRULE` events with **`ical.js`** within a 120-day max range; returns `{ events, failed }` with `Cache-Control: private, max-age=300`.
  - Web renders external events in a muted-gray Schedule-X `external` calendar (`staleTime: 5 min`), read-only (`disableDND`, `disableResize`), clicking shows a title + time dialog (never `TaskDetailsSheet`). Feed failures display one calm muted line (`Couldn't load your other calendar`), never an error toast.
- **L2 — Task ICS export (`apps/api/src/calendar-feeds.ts`, `app.ts`, `calendar-connections-section.tsx`)**
  - `POST /v1/calendar/feed-link`: `verifyFirebaseIdToken` + President check; reuses existing `generateApiToken` and `hashApiToken`, rotates any previous link for `uid`, writes `calendarFeeds/{hash} = { uid, createdAt }`, returns full URL.
  - `GET /v1/calendar/feed/:token.ics`: public secret-token endpoint, hashes token, re-checks `isPresidentUser(uid)` (404 otherwise), builds ICS with **`ical-generator`** for unfinished tasks with `dueDate` (`UID: <taskId>@eisenhower`, `SUMMARY`, all-day `start`, `URL: https://eisenhower-planning.web.app/now?task=<id>`), `Content-Type: text/calendar; charset=utf-8`, `Cache-Control: max-age=900`.
- **Settings → Advanced (`calendar-connections-section.tsx`)**
  - Flat rows matching Batch J's Settings style inside `<Gate feature="calendarView">`: **"Your other calendars"** (paste up to 3 links, Google/Outlook hint, remove `×`, displays hostname only) and **"Add your tasks to your calendar app"** (`Create link` / `Reset link`, Copy button, `"Google may take a few hours to show changes."`).

## Verification
- `pnpm -r typecheck`: pass (shared, api, web).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` moved away** (restored after): pass — shared 18/18, api 8/8 (incl. SSRF allowlist, `RRULE` expansion, completed task omission), web 75/75 (**101 total**).
- `pnpm build`: pass.
- `pnpm --filter @app/api smoke` (`--no-experimental-require-module`): `smoke ok: /v1/health 200, /openapi.json 200`.
- `firebase deploy --only firestore:rules --dry-run`: `Dry run complete!`.
- `pnpm test:rules` (Java 21): **17/17 passed**.
- Preview channel: `https://eisenhower-planning--batch-l-ky199b7q.web.app` (zero console errors, zero HTTP 4xx/5xx).
  - Screenshot: `supervision/screens/batch-l-settings-advanced.png` (1440×900; Free guest shows the `Calendar view` President gate).

## Needs the supervisor / human
1. **Deploy updated `firestore.rules`:** `firebase deploy --only firestore:rules --project eisenhower-planning`
2. **Redeploy `eisenhower-api` on Vercel** and test live with a real Google/Outlook iCal link and the exported `.ics` feed link.

## Review fixes addendum (`c1287f8`)
1. **Plan check (already enforced):** `verifyFirebaseIdToken` (`apps/api/src/tokens.ts:53-68`) already calls `isPresidentUser(decoded.uid)` and returns `{ ok: false, status: 403, error: 'President plan required for API tokens' }`. Both `GET /v1/calendar/external` and `POST /v1/calendar/feed-link` return `c.json({ error: auth.error }, auth.status)`, so non-President users already receive `403`. No duplicate DB read added.
2. **Moved recurring events (`RECURRENCE-ID`):** `parseIcsEvents` now collects `ev.isRecurrenceException()` overrides first, attaches them with `parent.relateException(ex)` (keeping any orphan override), skips attached overrides in the main loop, and reads start/end/title from `ev.getOccurrenceDetails(next)`. Unit test verifies a moved Dec 2 occurrence appears once at `2026-12-02T14:00:00.000Z` with title `Standup (moved)`.
3. **Iteration cap:** Added `MAX_ITERATIONS = 5000` alongside `MAX_OCCURRENCES = 500` in the recurrence loop. Unit test with a daily rule starting `2000-01-01` terminates cleanly with 0 results in Dec 2026.
4. **Preview CORS:** Exported `isAllowedCorsOrigin(origin, configured)` in `apps/api/src/app.ts` allowing `ALLOWED_ORIGIN` plus exact `/^https:\/\/eisenhower-planning--[a-z0-9-]+\.web\.app$/`. Unit test verifies prod + preview are allowed and `https://evil.web.app` and `https://eisenhower-planning--x.web.app.evil.com` are rejected. (Unset `ALLOWED_ORIGIN` rejects non-preview origins.)
5. **Checks:** `prettier` clean, `pnpm --filter @app/api typecheck` pass, `pnpm lint` pass, `pnpm --filter @app/api test` 11/11 pass, `pnpm --filter @app/api build` pass, `pnpm --filter @app/api smoke` (`--no-experimental-require-module`) → `smoke ok: /v1/health 200, /openapi.json 200`.

## Follow-up fix addendum (`9c7930f`)
1. **Safe Schedule-X IDs:** Extracted `mapExternalEvents` into `apps/web/src/features/calendar/calendar-events.ts`. Each imported event now uses `ext_${index}` (`EXTERNAL_EVENT_PREFIX = 'ext_'`) with a `Map<string, ExternalEventDto>` for click lookup instead of raw UIDs.
2. **Failure guard:** `mapExternalEvents` skips malformed events and sets `failed: true` without throwing. `CalendarView` wraps `eventsService.set([...taskEvents, ...mappedExt.events])` in `try/catch`, falls back to `taskEvents` if rendering external events fails, and records `failedExtData` via `queueMicrotask` so the existing muted `"Couldn't load your other calendar"` line appears instead of crashing the page.
3. **Nit:** Changed `verifyFirebaseIdToken` 403 message in `apps/api/src/tokens.ts` to `'President plan required'`.
4. **Tests & checks:** Added 2 tests in `calendar-events.test.ts` (Google UID with `@`, `.`, `:` passes through real `createCalendar` + `eventsService.set` without throwing; malformed event is skipped and flagged). Prettier, `pnpm -r typecheck`, `pnpm lint`, `pnpm -r test` (with `.env.local` moved away: shared 18/18, api 11/11, web 77/77 = 106), `pnpm build`, and `@app/api smoke` all pass.

## Follow-up 2 fix addendum (`d1f97fb`)
1. **All-day exclusive `DTEND` fix:** In `mapExternalEvents` (`apps/web/src/features/calendar/calendar-events.ts`), for `ev.allDay` events where `Temporal.PlainDate.compare(end, start) > 0`, we now subtract one day (`end = end.subtract({ days: 1 })`) so Schedule-X renders inclusive dates (one-day holidays have `start === end`, never before `start`; multi-day events shrink by the exclusive trailing day).
2. **Test:** Added unit test in `apps/web/src/features/calendar/calendar-events.test.ts` covering exclusive one-day (`2026-12-25`..`2026-12-26` → `2026-12-25`..`2026-12-25`), already-inclusive (`2026-12-25`..`2026-12-25`), and multi-day (`2026-12-24`..`2026-12-26` → `2026-12-24`..`2026-12-25`).
3. **Checks & preview:** Prettier clean, `@app/web typecheck` pass, `pnpm lint` pass, `@app/web test` (with `.env.local` moved away) **78/78** pass, `@app/web build` pass; PR #17 CI on `d1f97fb` passed `check` (1m33s), `build_and_preview` (58s), and `Deploy Preview` (23s).
4. **Screenshot note:** The builder's browser subagent guest session is on the Free plan and hits the `Calendar view` President gate (`Requires President plan.`), with zero console errors or HTTP 4xx/5xx responses on `/calendar`. Because the builder cannot bypass the plan gate to set up a President guest or attach the holidays feed, no live holidays-week screenshot could be captured here — ready for the supervisor to verify the single-day holiday span in their existing President guest session on the preview.

## Follow-up 3 fix addendum (`6497894`)
1. **Server-side inclusive all-day end:** Moved the conversion into `parseIcsEvents` (`apps/api/src/calendar-feeds.ts`). When `s.isDate && e.compare(s) > 0`, it clones `e` and calls `end.adjust(-1, 0, 0, 0)` (clamped to never precede `s`). Removed the client-side subtraction from `apps/web/src/features/calendar/calendar-events.ts` so the logic lives in one place (likely bypassed live due to `instanceof Temporal.PlainDate` mismatch across bundled `temporal-polyfill` references).
2. **API test:** Added test in `apps/api/src/calendar-feeds.test.ts` verifying one-day (`2026-12-24`..`2026-12-25` → `2026-12-24`..`2026-12-24`), year-boundary (`2026-12-31`..`2027-01-01` → `2026-12-31`..`2026-12-31`), two-day (`2026-12-20`..`2026-12-22` → `2026-12-20`..`2026-12-21`), and zero-span (`2026-12-25`..`2026-12-25`). Removed duplicate client-side subtraction test.
3. **Checks:** Prettier clean, `pnpm -r typecheck` pass, `pnpm lint` pass, `pnpm -r test` (with `.env.local` moved away) **107/107** pass (`shared` 18/18, `api` 12/12, `web` 77/77), `pnpm build` pass, `@app/api smoke` → `smoke ok: /v1/health 200, /openapi.json 200`.
4. **Live check pending API redeploy:** `eisenhower-api` must be redeployed before the preview DOM can reflect the server-side `end` value (and the builder's browser guest session is Free). Ready for the supervisor to redeploy `eisenhower-api` and confirm `.sx__date-grid-event` width is `100%`.
