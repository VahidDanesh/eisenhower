# Batch K report — calendar stacking context, Dark mode label, due-date month

Branch: `batch/K` (code commit: `a4294c4`).
Non-test diff (`main..a4294c4`, excl. tests & supervision docs): **3 files changed, +3 / -2 (+1 net line)**.

## Changes (`a4294c4`)
1. **Calendar header stacking context (fixes items 1 & 3):** added Tailwind `isolate` (`isolation: isolate`) to `.sx-react-calendar-wrapper` in `apps/web/src/features/calendar/calendar-page.tsx`. Keeps Schedule-X's sticky headers and internal z-indexes trapped inside the calendar box so top-bar Radix portals (`Completed` popover, Search/Filter) and the `TaskDetailsSheet` overlay/sheet paint cleanly above the calendar without raising any z-index numbers. Schedule-X's own event popups remain inside the isolated wrapper above its grid.
2. **Dark mode label (item 2):** updated `settings.themeDark` from `"Dark"` to `"Dark mode"` in `apps/web/src/i18n/en.json`.
3. **Due-date picker month (item 4):** passed `defaultMonth={task.dueDate ? plainDateToDate(task.dueDate) : undefined}` to `<Calendar>` in `apps/web/src/features/matrix/task-details-sheet.tsx` so opening Task details for a task due `2027-01-15` opens on January 2027. Added a unit test in `apps/web/src/features/matrix/task-details-sheet.test.tsx`.

## Verification
- `pnpm -r typecheck`: pass (shared, api, web).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` moved away** (restored after): pass — shared 18/18, api 5/5, web 75/75 (**98 total**).
- `pnpm --filter @app/web build`: pass.
- Preview channel: `https://eisenhower-planning--batch-k-4gttx9je.web.app` (zero console errors, zero HTTP 4xx/5xx).
  - Verified live: `/settings` Preferences row reads **"Dark mode"** with subtitle **"Use a low-light theme"**.
  - Screenshot: `supervision/screens/batch-k-settings.png`.
  - **Not captured live:** the two `/calendar` screenshots (Completed popover open over calendar, and Task details open over calendar) require a **President-plan** account because `/calendar` is gated behind `calendarView` and preview guests are on the Free plan. Please verify those two overlays directly on a President guest account (no rules/API/index deploys needed).
