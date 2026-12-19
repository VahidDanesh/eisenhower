# Batch J report — classic Eisenhower UI restyle

Branch: `batch/J` (latest code commit: `142534b`).
Non-test diff (`main..142534b`, excl. lockfile, tests, supervision docs): **+726 / -362 (+364 net lines)** — under the **≤ 500** budget.
Fonts installed (free, bundled via `@fontsource`): **`@fontsource/arvo@5.3.1`** (slab serif headings) and **`@fontsource/work-sans@5.3.1`** (friendly sans body).
`supervision/reference/` is gitignored and never committed (`git ls-files supervision/reference` is empty).

## Summary of changes
- **J1 (`75afbae`) — Theme tokens & fonts**
  - Warm cream background (`#f6f2e9`), crisp white cards, warm walnut accent (`#81573b`), solid quadrant hues (green `#7fb42e`, blue `#3b87d6`, orange `#f3a327`, red `#c41e18`), darker tones under `.dark` (`#1b1814` ground, `#24201b` cards).
  - Headings set to `Arvo`, body set to `Work Sans`, thin 3px 4-color `.topbar-stripe` under header. Updated `index.html`/`vite.config.ts` `theme-color` and `insights-page.tsx` chart colors to match.
- **J2 (`7a7f9a3`) — Top bar**
  - Left: bold slab-serif `EISENHOWER` (`app-logo.tsx`, CSS `uppercase`).
  - Center: pill segmented control with **Now** first · Matrix · Board · Goals · Calendar (locked views keep lock icons).
  - Right: pill buttons for **Search** · **Filter** · **`N Completed`** · **Settings**.
- **J3 (`95a364a`, `142534b`) — Matrix & collapsed rail**
  - Solid colored quadrant headers with white rounded-full count pills (colored text) and right-aligned subtitles (`Urgent & important`, `Less urgent, but important`, `Urgent, but less important`, `Neither urgent nor important`).
  - Thin `3px` colored left edge on every card (desktop and phone).
  - `PlusSquare` add row with italic descriptive placeholders aligned directly above row checkboxes.
  - Bottom `Show N completed tasks` pill button in rounded card border style.
  - Full-height vertical collapsed rail on desktop labeled **`Quarterly goals & Inbox`** opening the existing `InboxSheet`.
  - Kept Today strip, step count badges, 2×2 phone switcher (white pills with colored count), and walnut floating `+` button.
- **J4 (`7a7f9a3`) — Completed popover (`ProductivityBrief`)**
  - Added `apps/web/src/features/insights/use-stats.ts` (shared TanStack Query key with `InsightsPage` — zero duplicate queries) and `summarizeBrief` in `stats.ts`.
  - Added `apps/web/src/components/completed-popover.tsx`: clicking `N Completed` opens `PRODUCTIVITY BRIEF` with **Completed today** (*Since midnight*), **Completed this week** (*Since Monday*), **Completed this month** (*Since the 1st*), and **View full briefing** -> `/insights` (locked below General).
- **J5 (`9de9710`, `142534b`) — Settings modal**
  - Replaced page layout at `/settings` with a centered modal (`Settings` slab-serif title + boxed `×` close button).
  - Left tabs (`Preferences` / `Features` / `Advanced` / `Account`; 4-column grid on 375px phone with zero clipping/scrollbar).
  - Moved existing sections into tabs: Dark mode + Mute sounds switch + Reminders + Install app (Preferences), Plan + Labels & statuses (Features), API & MCP tokens + Data & backup (Advanced), Account + Sign out + Delete account (Account). **No language picker, no background themes.**
- **J6 (`9de9710`) — Shortcuts dialog**
  - Restyled `shortcuts-dialog.tsx` with slab-serif heading, muted intro, grouped sections (`NAVIGATION`, `MOVE TASKS`, `CREATE & EDIT`), and raised `<kbd>` key caps. Same existing keys; no new shortcuts added.

## Verification
- `pnpm -r typecheck`: pass (shared, api, web).
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm -r test` **with `apps/web/.env.local` moved away** (restored after): pass — shared 18/18, api 5/5, web 72/72 (**95 total**).
- `pnpm --filter @app/web build`: pass (Arvo & Work Sans woff2 precached cleanly, 100 entries).
- Preview channel: `https://eisenhower-planning--batch-j-ulj0e7pa.web.app` (zero console errors, zero HTTP 4xx/5xx).
  - Verified live: all 4 quadrant tasks added, `0 Completed` Productivity Brief popover opens/closes cleanly, Shortcuts dialog shows all 3 grouped sections & key caps (via `Search -> Show shortcuts`), Settings modal tabs fit cleanly at 375×812 with zero clipping/scrollbar.
- **Screenshots in `supervision/screens/`:**
  - `batch-j-matrix-desktop.png` (1440×900, light)
  - `batch-j-settings-desktop.png` (1440×900, light)
  - `batch-j-matrix-mobile.png` (375×812, light)
  - `batch-j-settings-mobile.png` (375×812, light)
  - **Not captured:** `batch-j-dark-desktop.png` — `.dark` tokens are verified in `index.css`/build, but preview guest is on the Free plan and the sandboxed browser tool lacks `page.evaluate`/`emulateMedia` to inject `.dark`. Supervisor can capture it on a General/President guest account.
- **No rules, index, or API changes** in Batch J.

## Review fixes addendum (`3497ddf`)
1. **Live Completed counts:** added `bumpInsightsCompleted` in `use-task-mutations.ts` updating cached `['insights', uid]` `today` counts immediately on complete/restore + invalidating `['insights', uid]` on complete/restore/delete. Verified live on preview (`0 Completed` -> `1 Completed` immediately without reload).
2. **Month start range:** added `computeStatsStartKey` in `stats.ts` taking `min(last 30 days, first of month, Monday of this week)` in the single `useStats` query. Added tests in `stats.test.ts` (`2026-12-31` -> `2026-12-01` and live `bumpInsightsCompleted`).
3. **Quadrant headers:** `52px` tall header bar, `22px` bold `Arvo` slab-serif title, `13px` subtitle (`quadrant-card.tsx`).
4. **Always-visible row controls:** drag handle and `⋮` menu visible in muted color on every row on desktop without hover (`task-row.tsx`).
5. **Flattened Settings rows:** removed nested cards in Preferences (`settings-page.tsx`, `reminders-section.tsx`) — single hairline-separated rows: Dark (`Use a low-light theme`, `General` lock pill / switch), Mute sounds (switch), Reminders (`Gentle, may arrive ~15 min late`, `Turn on` button, iPhone hint below), Install app (when available).
6. **Before / after screenshots:**
   - Matrix: `batch-j-matrix-desktop.png` (before) -> `batch-j-matrix-desktop-after.png` (after)
   - Settings: `batch-j-settings-desktop.png` (before) -> `batch-j-settings-desktop-after.png` (after)
   - Dark mode: verified directly by supervisor in REVIEW.md via console `.dark` class (sandboxed browser tool cannot inject classes).
- Checks: `typecheck` pass, `lint` pass (0 warnings), unit tests pass **without `.env.local`** (18 shared + 5 api + 74 web = **97 total**), build pass.
