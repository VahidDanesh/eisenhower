# Batch G report — fixes 0–3 + 4.2 (installable app)

Branch: `batch/4.2-4.6` (latest code commit: `935b71d`, +192 / -59 lines across 21 files excl. lockfile & supervision docs).
Scope updated per `supervision/REVIEW.md`: **only fixes 0–3 and 4.2** (4.3–4.6 cancelled). Did not start Batch H.

## Summary of changes
- **Fix 0 (`faf423d`) — Deployable API bundle**
  - Replaced unbundled `apps/api/api/index.ts` with `apps/api/src/entry.ts` + `apps/api/build.mjs` (esbuild `0.28.2`, devDep). Chose **esbuild** over Vercel's Hono preset because `@app/shared` exports raw `./src/index.ts` and `build.mjs` bundles `@app/shared` cleanly into one ESM file (`apps/api/api/index.mjs`, gitignored & eslint-ignored) while marking real `dependencies` external.
  - Added `apps/api/vercel.json` (`buildCommand: "pnpm build"`, `outputDirectory: "public"`, rewrite `/(.*)` -> `/api`) and `apps/api/public/robots.txt` (`Disallow: /`).
  - Added `apps/api/smoke.mjs` (`pnpm --filter @app/api smoke`): runs the built bundle locally with `node` and verifies `GET /v1/health` -> 200 and `GET /openapi.json` -> 200.
  - Added `VITE_API_URL: ${{ secrets.VITE_API_URL }}` to both `.github/workflows/firebase-hosting-merge.yml` and `.github/workflows/firebase-hosting-pull-request.yml`.
  - Added `esbuild: false` under `allowBuilds` in `pnpm-workspace.yaml` (no `minimumReleaseAgeExclude`).
- **Fix 1 (`4b60a14`) — Calendar dark mode**
  - In `apps/web/src/features/calendar/calendar-page.tsx`, derived `isDark` from `useTheme()` + `useEntitlement('darkMode')` + `prefers-color-scheme: dark`, added `darkColors` to `CALENDARS`, passed `isDark` to `useCalendarApp`, and synced via `calendar?.setTheme(isDark ? 'dark' : 'light')` in `useEffect`.
- **Fix 2 (`4b60a14`) — Slow first load**
  - Deduplicated `onSnapshot(entitlements/{uid})` into a single ref-counted module-level listener writing to TanStack Query (`apps/web/src/features/billing/use-entitlements.ts`), eliminating 4x duplicate listeners from `layout.tsx` + `ThemeProvider`.
  - Updated `apps/web/src/lib/firestore-query.ts` (`isLoading = !m.hasSnapshot && !m.error && q.data === undefined`) and `matrix-page.tsx` (`if (isLoading && tasks.length === 0)`) so cached data renders without blocking.
  - **Before / after timing:** earlier preview ~9 s "Loading…" on full reload; on `batch-g` preview, guest sign-in to visible 4 quadrants took **~1.20 s**, and full reload with `"Smoke test"` visible took **~0.52 s** (no "Loading…" stall).
- **Fix 3 (`4b60a14`) — Small lean items**
  - Replaced one-off `getDoc` + `useEffect` + `fetchedTitle` state in `apps/web/src/features/focus/focus-page.tsx` with TanStack `useQuery`.
  - Removed unused `date-fns` from `apps/web/package.json`.
  - Ignored generated `apps/api/api/index.mjs` and added Node globals for `apps/api/*.mjs` in `eslint.config.js`.
- **Step 4.2 (`935b71d`) — Installable app (PWA)**
  - Added `vite-plugin-pwa@2.0.0` (devDep, exact pin) in `apps/web/vite.config.ts` with `registerType: 'autoUpdate'`, Waymark manifest (`name`/`short_name`: `Waymark`, `display: 'standalone'`, `theme_color: '#186A73'`, `favicon.svg` icon), and `navigateFallbackDenylist: [/^\/__/]` (no Firestore/Auth runtime caching).
  - Added conditional **Install app** button in `apps/web/src/features/settings/settings-page.tsx` shown only on `beforeinstallprompt`.
  - `web-vitals` (briefly added before scope change) was removed before committing; no 4.3–4.6 code exists.

## Verification
- `pnpm -r typecheck`: pass (shared, web, api).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` temporarily moved away** (restored after): pass — shared 18/18, api 2/2, web 69/69 (89 total).
- `pnpm build`: pass — generated `dist/manifest.webmanifest`, `dist/sw.js`, `dist/workbox-9c191d2f.js`, `dist/registerSW.js`.
- `pnpm --filter @app/api smoke`: `smoke ok: /v1/health 200, /openapi.json 200`.
- `firebase deploy --only firestore:rules --dry-run --project eisenhower-planning`: `Dry run complete!`.
- `pnpm test:rules` (Java 21): 14/14 passed.
- Preview channel: `https://eisenhower-planning--batch-g-zjnrwbqt.web.app` (verified with browser subagent + `curl.exe` confirming `/sw.js` HTTP 200 `text/javascript` and `/manifest.webmanifest` HTTP 200 JSON; zero console errors or HTTP 4xx/5xx).
  - Screenshot: `supervision/screens/batch-g-desktop.png` (1440×900).
- **Not tested live:** Calendar dark mode on preview requires a President-plan account (verified in code/typecheck/build only).

## Needs the human / supervisor
- **Vercel temporary override:** once this PR merges to `main` and `waymark-api` redeploys with `apps/api/vercel.json`, you can clear the temporary Vercel project Build & Output override (`mkdir -p public && printf ... > public/robots.txt`).
- **Deploy & test `waymark-api`:** verify `/docs`, curl `/v1/health`, and `/mcp` on `https://waymark-api.vercel.app`.
- **Confirm `VITE_API_URL` secret** is set in GitHub Actions so the live Firebase Hosting deploy sees the API.
- **No rules/index deploy needed** for Batch G (`firestore.rules` and `firestore.indexes.json` unchanged).
