# Batch M report — one-click add to calendar

Branch: `batch/M` (code commit: `3780218`).
Non-test diff (`d61b4b6..3780218`, excl. tests & supervision docs): **+78 / -14 (+64 net lines)** across `calendar-connections-section.tsx` and `en.json` only (no server, rules, or library changes).

## Summary of changes
- **`apps/web/src/features/settings/calendar-connections-section.tsx`**
  - Added module-private `buildCalendarSubscribeLinks(feedUrl)` converting `https://` → `webcal://` and generating exact Google, Outlook (`outlook.live.com`), Outlook work/school (`outlook.office.com`), and Apple (`webcal://`) subscribe URLs.
  - After `"Create link"` or `"Reset link"`, renders plain `<a>` links styled with `buttonVariants({ variant: 'outline', size: 'sm' })`:
    - **Add to Google Calendar**, **Add to Outlook** (`target="_blank" rel="noopener noreferrer"`).
    - **Add to Apple Calendar** (same-tab `webcal:` link, no `target="_blank"`).
    - **Copy link** button copying the secret URL and showing a `"Copied"` toast.
  - Secondary muted row below: **Outlook (work or school)** (`target="_blank" rel="noopener noreferrer"`) and a **Show link** / **Hide link** toggle. Raw secret URL stays hidden by default (and resets to hidden on create/reset).
  - Keeps existing one-line hint: `"Google may take a few hours to show changes."`
- **`apps/web/src/i18n/en.json`**: Added `copied`, `addGoogle`, `addOutlook`, `addOutlookWork`, `addApple`, `showLink`, `hideLink`, and updated `copyLink` to `"Copy link"`.
- **`apps/web/src/features/settings/calendar-connections-section.test.tsx`**: Renders `<CalendarConnectionsSection />`, mocks `POST /v1/calendar/feed-link`, clicks `"Create link"`, and asserts exact `href`, `target`, `rel` for all 4 subscribe links plus hidden-by-default URL and `"Show link"` / `"Hide link"` toggle.

## Verification
- Prettier: clean.
- `pnpm --filter @app/web typecheck`: pass.
- `pnpm lint`: pass (0 errors, 0 warnings).
- `pnpm --filter @app/web test` (with `apps/web/.env.local` temporarily moved aside): **78/78** pass (21 test files).
- `pnpm --filter @app/web build`: pass.

## Needs the supervisor / human
1. Screenshot of the row after `"Create link"` requires a President account (the builder's browser subagent guest is on the Free plan and sees the `Calendar view` upgrade gate, and we do not bypass plan gates).
2. Hand-check that Google, Outlook, Outlook (work or school), and Apple buttons open the expected subscribe screens on a real device/account.
