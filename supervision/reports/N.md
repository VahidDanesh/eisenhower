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
