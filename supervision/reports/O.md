# Batch O report — calendar layout, stacked Board, and UI review fixes (1–14)

Branch: `batch/O` (code commit: `0f3f391`).
Non-test diff (`d3a7a36..0f3f391`, excl. tests & supervision docs): **+193 / -92 (+101 net lines)** across 17 files (budget ~150 lines). No new libraries.

## Item-by-item verification (local emulators, President guest, 9 tasks + 3 statuses + 2 labels)

| # | Item | Net lines | Widths / themes | Status | Screenshots (`supervision/reports/O-shots/`) |
|---|---|---|---|---|---|
| 1 | Calendar fills wrapper (unlayered `.eisenhower-calendar` rules, `min-h: 640px`, weeks `>= 90px`) | +18 (`index.css`), +2/-2 (`calendar-page.tsx`) | 1440 light/dark | **PASS** (640 px tall, all 5 weeks 90 px) | `before-1-2-calendar-month.png`, `after-1-2-calendar-month.png` |
| 2 | Date picker unclipped in Month, Week, List (`overflow: visible` on `.sx__calendar`, scroll on `.sx__view-container`) | included in #1 | 1440 & 375, Month/Week/List | **PASS** (full 383 px popup visible; at 375 px left edge sits ~12.7 px outside left border, all dates visible) | `before-1-2-calendar-month.png`, `after-1-2-calendar-month.png`, `after-2-calendar-picker-375.png` |
| 3 | Calendar picker opens on selected date's month | 0 | 1440 | **No built-in option** — Schedule-X v3 only updates `datePickerDate` on input typing / popup nav, not `<` / `>` header arrows. Left unchanged per spec. | — |
| 4 | Board stacked below `md`, single-line collapse on phones (`min-h-0`) | +10/-6 (`board-page.tsx`) | 375, 768, 1440, light/dark | **PASS** (stacked full width with 0 sideways scroll at 375; collapsed `No status (4)` = 34 px; side-by-side `md+`) | `before-4-board-375.png`, `after-4-board-375.png`, `after-4-board-collapsed-375.png` |
| 5a | Filter opens on first click from any page (`/?open=filter` / `toggle-filter`, `location.key` StrictMode guard) | +18/-22 (`matrix-page.tsx`, `layout.tsx`) | 1280 & 375 | **PASS** (opened from `/board` on first click; unit test added) | — |
| 5b | Search opens over current page (`CommandPalette` + `ShortcutsDialog` moved to `AppLayout`) | included in #5a | 1280 & 375 | **PASS** (opens over `/board`, URL stays `/board`) | — |
| 5c | Search & Filter reachable at every width (icon-only below breakpoint) | included in #5a | 375, 1280, 1440 | **PASS** (both visible as 40×40 px icons at 375 px) | `after-6-13-matrix-375.png` |
| 6 | Tap targets >= 40×40 px below `md`, header fits 375 px | +8 (`layout.tsx`, `completed-popover.tsx`, `app-logo.tsx`) | 375 | **PASS** (all header & nav buttons 40×40 px; Settings ends at x=363 <= 375) | `before-6-13-matrix-375.png`, `after-6-13-matrix-375.png` |
| 7 | Long task titles truncate cleanly (fix Radix `ScrollArea` `display: table` + `min-w-0`) | +3/-2 (`kanban/index.tsx`), +1 (`task-row.tsx`) | 1440 & 375, all 4 quadrants + Inbox | **PASS** (badge & `⋮` menu stay visible inside row; 0 overflow) | `before-7-11-matrix-1440.png`, `after-7-11-matrix-1440.png`, `after-6-13-matrix-375.png` |
| 8 | Dark mode switch reflects effective theme (`isDarkEffective`) | +4 (`theme-context.ts`), +9/-3 (`settings-page.tsx`) | 1440 | **PASS** (`aria-checked` tracks effective theme; unit test added) | — |
| 9 | Calendar List view shows `"All day"` instead of `"12:00 AM / 12:00 AM"` | +6 (`calendar-events.ts`), +8 (`index.css`) | 1440 & 375 | **PASS** (no built-in v3 option; used `additionalClasses: ['sx-all-day']` + CSS `::after`) | `after-9-calendar-list.png` |
| 10 | Calendar defaults to Month from `md` up, keeps mobile default below `md` | +7 (`calendar-page.tsx`) | 1440, 768, 375 | **PASS** (Month at 1440 & 768; Schedule-X default List at 375) | `after-1-2-calendar-month.png`, `after-2-calendar-picker-375.png` |
| 11 | Quadrant contrast >= 3:1 titles, >= 4.5:1 subtitles & count badges (both themes) | +18 (`index.css`), +8/-8 (`quadrants.ts`), +1/-3 (`quadrant-card.tsx`), +4/-4 (`calendar-page.tsx`) | 1440 & 375, light/dark | **PASS** — Light headers: Do first 6.06:1, Schedule 5.11:1, Delegate 8.08:1, Don't do 5.92:1; Dark: 5.26 / 4.85 / 6.26 / 6.83:1; Badges on white: 8.31–9.07:1 | `before-7-11-matrix-1440.png`, `after-7-11-matrix-1440.png`, `after-11-matrix-dark-1440.png` |
| 12a | Inbox dates use `formatPlainDate` (`Dec 29`) | +3/-2 (`inbox-panel.tsx`) | 1440 | **PASS** (`Buy wrapping paper` shows `Dec 29`) | `after-12a-inbox.png` |
| 12b | Task details picker starts on Monday (`weekStartsOn={1}`) | +1 (`task-details-sheet.tsx`) | 1440 | **PASS** (`Mo Tu We Th Fr Sa Su`) | — |
| 12c | Status select shows `"No status"` | +1/-1 (`en.json`) | 1440 | **PASS** | — |
| 13 | Phone Matrix quadrant tabs: active filled + ringed, inactive muted | +5/-5 (`matrix-page.tsx`) | 375 | **PASS** | `before-6-13-matrix-375.png`, `after-6-13-matrix-375.png` |
| 14 | Skip autofocus in Task details when `(pointer: coarse)` | +8 (`task-details-sheet.tsx`) | 1440 fine pointer | **PASS (desktop verified)**; `onOpenAutoFocus` guards `(pointer: coarse)` — browser worker cannot emulate coarse pointer | — |

## Verification
- Prettier clean, `pnpm --filter @app/web typecheck` pass, `pnpm lint` pass (0 errors, 0 warnings).
- `pnpm --filter @app/web test` (with `apps/web/.env.local` moved aside): **81/81** pass (21 test files, incl. new unit tests for 5a and 8).
- `pnpm --filter @app/web build`: pass.
- Note: only console error during local emulator testing was the expected localhost CORS preflight block to `https://eisenhower-api.vercel.app/v1/calendar/external` on `/calendar`.
