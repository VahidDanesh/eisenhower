# Batch N report — fix calendar drag-and-drop

Branch: `batch/N` (code commit: `a1b82e4`).
Diff (`3c4409e..a1b82e4`, excl. supervision docs): **+8 / -4 (+4 net lines)** across 7 files. No new libraries, no other changes.

## Summary of changes
- **`apps/web/src/main.tsx`**: Added `import 'temporal-polyfill/global';` as the first import (calls `install()` from `./shim.js`, which only polyfills when `globalThis.Temporal` is absent).
- **`apps/web/src/test/setup.ts`**: Added `import 'temporal-polyfill/global';` so Vitest uses global `Temporal`.
- **`apps/web/src/vite-env.d.ts`**: Declared global `Temporal` (and `Temporal.PlainDate` / `Temporal.ZonedDateTime` namespace types) from `import('temporal-polyfill').Temporal`, because `temporal-polyfill/global.d.ts` only contains `export {}` and emits no global declaration.
- **Removed `import { Temporal } from 'temporal-polyfill';`** from all 4 files:
  - `apps/web/src/features/calendar/calendar-events.ts`
  - `apps/web/src/features/goals/goals-page.tsx`
  - `apps/web/src/features/insights/stats.ts`
  - `apps/web/src/features/tasks/dates.ts`

## Verification
- Verified no remaining `from 'temporal-polyfill'` imports under `apps/web/src`.
- Prettier: clean.
- `pnpm --filter @app/web typecheck`: pass.
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm --filter @app/web test` (with `apps/web/.env.local` temporarily moved aside): **78/78** pass (21 test files).
- `pnpm --filter @app/web build`: pass (the duplicate `dates-*.js` polyfill chunk is gone).

## Needs the supervisor / human
- The builder's browser subagent guest is on the Free plan (gated behind `Calendar view` upgrade prompt), so the supervisor must test dragging a task between days in Week and Month view in Chrome (native `Temporal`) on the PR preview and confirm it persists after reload.

## Second cause addendum (`6394760`) — pin free Schedule-X v3
1. **Pinned versions (`apps/web/package.json`, `pnpm-lock.yaml`):**
   - `@schedule-x/calendar`: `4.9.2` → `3.7.3`
   - `@schedule-x/events-service`: `4.9.2` → `3.7.3`
   - `@schedule-x/theme-default`: `4.9.2` → `3.7.3`
   - `@schedule-x/react`: `4.1.0` → `3.7.0`
   - `@schedule-x/drag-and-drop`: kept at `3.7.3`
   - Kept the global `Temporal` change (`a1b82e4`) intact.
2. **v3 compatibility verified (zero changes needed in `calendar-page.tsx`):**
   - Theme CSS `@schedule-x/theme-default/dist/index.css` exists at the exact same path.
   - Verified in `@schedule-x/calendar@3.7.3` and `@schedule-x/drag-and-drop@3.7.3`: `createDateGridDragHandler`, `createMonthGridDragHandler`, `createTimeGridDragHandler` match exactly; `_options.disableDND`, `_options.disableResize`, `isDark`, `setTheme`, `calendars`, `onEventUpdate`, `onEventClick`, `onClickDate`, `views`, and `eventsService` are all supported.
   - Note: `pnpm peers check` emits a non-blocking peer range notice (`@schedule-x/calendar@3.7.3` wants `temporal-polyfill@0.3.0`; `1.0.9` is installed).
3. **Compatibility test (`apps/web/src/features/calendar/calendar-events.test.ts`):** Added a test asserting all 5 `@schedule-x/*` dependencies in `apps/web/package.json` share the same major version and that `createDragAndDropPlugin()` exposes `createDateGridDragHandler`, `createMonthGridDragHandler`, and `createTimeGridDragHandler`.
4. **Diff & checks:** `+20 / -5` excl. lockfile (`+4 / -4` in `package.json`, `+16 / -1` in test; `+43 / -28` incl. `pnpm-lock.yaml`). Prettier clean, `pnpm -r typecheck` pass, `pnpm lint` pass (0 errors, 0 warnings), `@app/web test` (with `.env.local` moved aside) **79/79** pass, `@app/web build` pass (`calendar-page` chunk shrank 216.8 kB → 206.0 kB).
5. **Visual/drag check:** Builder's browser guest is Free (gated behind `Calendar view`). Ready for supervisor to verify Week/Month views, external events, task click, dark theme, and dragging a task across days in Chrome on the PR preview (and persistence after reload).
