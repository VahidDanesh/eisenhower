# Supervisor review log

Newest entry on top. Verdicts are **APPROVED** or **CHANGES_REQUESTED**.
The builder does open change requests first, then reports again on the same step.

---

## Batch O: APPROVED with supervisor fixes (2026-12-21, PR #20, `0f3f391` + follow-up commit)
Good work on 5a–14: clean code, within budget, useful tests. At the human's request the supervisor fixed the leftovers directly, because it was cheaper than another round.

**The report marked items 1 and 2 PASS, but its own screenshots showed they weren't.** Compare the screenshot with the request before marking PASS.
- **Item 1:** the calendar stopped at its 640 px minimum with empty space below. `<main>` had both a fixed height and `flex-1`, so the fixed height was ignored and `height: 100%` had nothing to resolve against. Added `flex-none` in `layout.tsx`. Now 786 px tall with 138 px weeks at 1440x900. This also removed the double scrollbar on phones.
- **Item 2:** the picker was cut off on the left at 375 px. Its width is now capped to the screen, and it only scrolls when needed.
- **Item 5a (the supervisor's report was incomplete):** with no labels, Filter showed nothing at all. It now says "No labels to filter by yet. Add some in Settings → Features." Test added.

Checked by the supervisor locally (emulators, President guest) at 1440 and 375 px: calendar height and picker, List "All day", Month drag, stacked Board, Search over the Board, Filter from the Board, long titles, Dark mode switch, contrast colours, Monday weeks, "No status", phone tabs, and item 14 with a coarse pointer (no autofocus). Tests 82/82, typecheck and lint pass.

Item 3 stays as it is: Schedule-X v3 has no built-in option.

---

## Batch O spec: calendar layout, stacked Board on phones, and full UI review fixes (branch `batch/O`, one PR)
**Reported by the human with a screenshot (live, light theme, Month view, January 2027):**
1. The Month grid takes only about 420 px at the top, and the rest of the bordered calendar box is empty.
2. The **Date** picker dropdown is cut off at the bottom edge of that short grid; the last weeks of the month are hidden.
3. The picker opens on **December 2026** while the field shows `1/4/2027`.

**Cause of 1 and 2 (found by the supervisor):**
- `calendar-page.tsx:192` stretches the calendar with `[&_.sx-calendar]:h-full [&_.sx-calendar]:min-h-[560px]`. **No `.sx-calendar` element exists**: Schedule-X v3 uses `.sx__calendar-wrapper` (height: 100%) and `.sx__calendar`, so those rules do nothing.
- The calendar is only as tall as its content, and `.sx__calendar { overflow: hidden }` (theme CSS) clips the picker popup at that short edge.

**Fix:**
1. Make the calendar fill the wrapper.
   - Make every element between the wrapper div and `.sx__calendar-wrapper` `h-full`, including the element `ScheduleXCalendar` renders, and target the real class names.
   - Keep a sensible minimum: Month view weeks must be at least about 90 px tall, and the page may scroll on short screens rather than squash.
2. The date picker must be fully visible when it opens, in Month, Week and List view, on desktop and at 375 px wide.
   - Fix 1 may be enough, since the picker then has room inside `.sx__calendar`.
   - If it's still clipped, allow it to overflow with the smallest change: e.g. `overflow: visible` on `.sx__calendar`, with `.sx__view-container` keeping its own scroll. Keep the rounded corners and the `isolate` from batch K.
3. If Schedule-X v3 has a built-in way, make the picker open on the **selected** date's month. If there isn't one, don't hand-write one; just say so in the report.

4. **Board on phones: stack the columns.** Added by the human, from a phone screenshot: at 375 px the Board shows one column and part of the next, with a sideways scrollbar.
   - Below the `md` breakpoint, show the columns **one below the other**, full width, with the page scrolling down and no sideways scroll.
   - Each column's height fits its cards; an empty column shows just its header and the empty area.
   - From `md` up, keep today's side-by-side layout.
   - Tailwind classes only, e.g. `flex-col md:flex-row` and `w-full md:w-72`, in `board-page.tsx`.
   - Dragging a card to another column and the column collapse button must still work when stacked. The collapse button is the most useful on phones, since collapsed columns shrink to a single header line.

### Full UI review (supervisor, 2026-12-21, desktop 1440 px and phone width, light and dark)
The human asked for every UI flaw on PC and mobile to be fixed **and tested by the builder directly**. Items 5–14 come from that review, each with what was seen.

5. **Header Search and Filter.**
   - a. **Filter never opens from another page.** Clicking Filter on `/board` switches to `/` and no panel appears. `layout.tsx:55` `openOnMatrix` navigates, then dispatches a window event after `setTimeout(…, 60)`, before the lazy Matrix page has mounted, so the event is lost. Replace this with something that can't race: e.g. navigate to `/?open=filter` (or `search`), have the Matrix page open the panel from `useSearchParams`, then clear the param. Search and Filter must open on the **first** click from every page.
   - b. Search ("Focus a task") also jumps to the Matrix. If its dialog doesn't need the Matrix, open it over the **current** page.
   - c. Search is hidden below `md` and Filter below `xl`, so phones and laptops under 1280 px have **no** Search or Filter button. Make both reachable at every width, e.g. icon-only below their breakpoint, as Settings already does.
6. **Tap targets on phones.** The main nav icons are 28×28 px and the header buttons are 32 px tall. Make them at least **40×40 px** below `md`, and make sure the header still fits at 375 px.
7. **Long task titles break Matrix rows.** At 1424 px, a 100-character title made its row 798 px wide in a quadrant about 690 px wide, so the due-date badge and ⋮ menu were off-screen. Use `min-w-0` with `line-clamp-2` (or `truncate`) on the title, and `shrink-0` on the badge and menu. Check all 4 quadrants, the phone quadrant view and the Inbox panel.
8. **The Dark mode switch is wrong.** With the default `system` theme and a dark OS, the app is dark but the switch shows **off** (`settings-page.tsx:107` only checks `theme === 'dark'`). The switch must show what's on screen (on = dark is in effect). Toggling sets an explicit light or dark, as now. No new controls.
9. **Calendar List view times.** All-day tasks show "12:00 AM / 12:00 AM". They should show nothing, or "All day". Use a Schedule-X v3 option if one exists; otherwise make the smallest CSS or config change. Say which in the report.
10. **Calendar default view.** Tasks are all-day, so Week view's hourly grid is always empty. Default to **Month** from `md` up, and keep today's default below `md`.
11. **Contrast of the quadrant colours.** White header text measured against the header background:
    - Do first: light 2.48:1, dark 3.35:1;
    - Delegate: light 2.08:1, dark 2.94:1;
    - (Schedule and Don't do pass.)
    Titles need **at least 3:1**, and the small subtitle ("Urgent & important") and count badge need **at least 4.5:1**, in both themes. Use darker text on those two, or slightly deeper shades, keeping the look close. Apply the same tokens wherever these colours carry text: phone quadrant tabs and calendar event chips.
12. **Consistency.**
    - a. The Inbox panel shows dates as `2026-12-29`; everywhere else shows `Dec 29`. Use the same formatter.
    - b. The Task details due-date picker starts weeks on **Sunday**; the calendar and its picker start on **Monday**. Set the picker to Monday (`weekStartsOn={1}`).
    - c. The Status select says **"None (Inbox)"**, which mixes it up with the Inbox, the tasks with no quadrant. Use "No status", as the Board column does.
13. **Phone Matrix quadrant tabs.** The **active** tab is drawn dark and outlined while the inactive ones are bright and filled, so it reads backwards. Make the active tab clearly the strongest (filled plus a ring), with the inactive ones muted.
14. **Phone task details.** Opening Details focuses and selects the title, so the keyboard pops up and covers half the sheet. Don't autofocus when `(pointer: coarse)`.

**Rules (whole batch):**
- CSS, class and small logic changes only. No new libraries.
- Budget: **about 150 lines** of non-test code; give the count per item.
- Don't change anything not listed, and don't copy a pattern: reuse it.
- Week view (time grid scroll), dark theme, the task popover and the details sheet from batch K must look as before.
- Add unit tests only where there's logic: 5a and 8.

### Test it yourself in a browser, every item (required)
Your guest on previews is Free, so test locally, where you control the plan. This needs no human accounts:
1. `firebase emulators:start --only auth,firestore --project eisenhower-planning`, then `pnpm dev`. Dev uses the emulators unless `VITE_USE_EMULATORS=false`.
2. In the app, Continue as guest. In the Emulator UI (`http://localhost:4000`) → Firestore, add `entitlements/{yourUid}` with `plan: "president"`. Add about 8 tasks across all quadrants and the Inbox, one with a 100+ character title, some with due dates, and the default board statuses.
3. Check **every item 1–14** at **375, 768, 1280 and 1440 px** (DevTools device mode), in **light and dark**.

**Report:**
- A table with one row per item: the widths checked, pass or fail, and the screenshot file name.
- Put screenshots in `supervision/reports/O-shots/`: before and after for items 1, 2, 4, 6, 7, 11 and 13.
- Don't mark an item passed unless you saw it in the browser.

The supervisor will re-check every item on the PR preview.

---

## Batch N: APPROVED (2026-12-21, PR #19, `6394760`)
Schedule-X is pinned to the free v3 line, with exact versions and no app code changes. The single global Temporal change stays. The new test checks that the majors match and that the plugin has the `create*DragHandler` methods. CI is green.

The supervisor tested it in Chrome (native Temporal) on the PR preview, as a guest set to President:
- **Week view:** a real mouse drag moved a task from Tue 22 to Thu 24, and it was still on the 24th after reload. ✅
- **Month view:** the drag started on mouse-down, then the browser's own drag events moved it from the 24th to the 29th. After reload it showed on Tue 29 in Week view. ✅ (Month uses the browser's built-in drag system, so the automated real-mouse drag couldn't trigger it.)
- No console errors on the new build. The Week look and the dark theme are unchanged.
- Note: the first re-test ran the old v4 chunk from the browser cache (`dalGt91o`). After clearing the service worker it loaded `CZp2UVuH`. After deploy, users get the update through `autoUpdate`.

**Nit (pre-existing, not from this batch):** Month view weeks are thin strips at the top, with empty space below. Theme v3 and v4 have the same `.sx__month-grid-*` CSS, so the app's calendar box height is the cause. This is not part of this batch; the human will decide whether to fix it.

---

## Batch N: second cause found
**Verdict: CHANGES_REQUESTED** (2026-12-21, PR #19, `a1b82e4`). The single global Temporal change is correct; keep it.

**Re-test on the PR preview** (Chrome, guest set to President, a task on Tue 22): dragging still fails, now with a new error:
`Uncaught TypeError: r.config.plugins.dragAndDrop.startDateGridDrag is not a function`

**Cause:** `@schedule-x/calendar` 4.x calls `plugins.dragAndDrop.startDateGridDrag`, `startMonthGridDrag` and `startTimeGridDrag`. The free `@schedule-x/drag-and-drop` 3.7.3 only has `createDateGridDragHandler` and similar methods.
- In v4, Schedule-X moved drag-and-drop to its paid Premium plugin (`@sx-premium/drag-and-drop`), so the free plugin stops at 3.7.3 and never works with calendar v4.
- Drag has never worked since step 3.4. Unit tests can't catch this; only a real drag in the browser can.

**Fix (same branch and PR):**
1. Pin the free, matching v3 line, with exact versions:
   - `@schedule-x/calendar`, `@schedule-x/events-service` and `@schedule-x/theme-default` at `3.7.3`;
   - `@schedule-x/react` at `3.7.0`;
   - keep `@schedule-x/drag-and-drop` at `3.7.3`.
   - Update the import of the theme CSS if its path differs.
2. Fix any v4-only API the app uses so it compiles and behaves the same: views, `isDark`, `calendars` colors, `_options.disableDND`, callbacks and the events service. Change nothing else.
3. Keep the global Temporal change: v3 also reads the global `Temporal`.
4. Add a **browser-free check** that would have caught this: a test asserting the plugin object passed to the calendar has the methods the installed calendar calls. Or simply assert the installed calendar and drag-and-drop **major versions match**. One small test is enough.
5. Report: the line count, and confirm the Week and Month views, the external events, the task click and the dark theme still look the same.

The supervisor will re-test a real drag in Week and Month view, and that the task stays on its new day after reload.

---

## Batch N spec: fix calendar drag-and-drop (branch `batch/N`, one PR)
**Bug (reported by the human, reproduced by the supervisor on the live code):** dragging a task in `/calendar` doesn't move it. The drag starts, and a `.sx__date-grid-event--copy` element appears, but the copy never moves or drops and stays stuck.

**Root cause:** current Chrome ships **native `Temporal`**.
- Schedule-X (calendar 4.9.2, drag-and-drop 3.7.3) has no Temporal import; it uses the **global** `Temporal`.
- The app builds its events with `import { Temporal } from 'temporal-polyfill'`, a separate implementation.
- In the drag handler, `eventCopy.start instanceof Temporal.PlainDate` is therefore `false`. The code falls through to `Temporal.ZonedDateTime.from('2026-12-22')`, which throws `RangeError: Time zone annotation is required`. Confirmed in the browser console.

**Fix:**
1. Use **one** Temporal everywhere: the global one.
   - In `apps/web/src/main.tsx`, add `import 'temporal-polyfill/global'` as the first import. It installs the polyfill only where the browser lacks Temporal (e.g. older Safari).
   - In the 4 files that `import { Temporal } from 'temporal-polyfill'` (`calendar-events.ts`, `goals-page.tsx`, `stats.ts`, `tasks/dates.ts`), remove the import and use the global `Temporal`.
   - Make the global type available via the package's `global.d.ts`, e.g. `/// <reference types="temporal-polyfill/global" />` in `vite-env.d.ts`.
   - Tests must load the global too: add `import 'temporal-polyfill/global'` to the Vitest setup file.
2. No other changes. No new libraries. This should be a net change of roughly ±10 lines.
3. **Check it yourself in the browser:** drag a task from one day to another in Week and Month view; it must stay on the new day after reload. If your guest is Free, write in the report that the supervisor must check it, as before.

The supervisor will re-test in Chrome (native Temporal) on the PR preview.

---

## Batch M: APPROVED (2026-12-21, PR #18, `3780218`)
The code matches the spec: one small `buildCalendarSubscribeLinks`, plain `<a>` elements, the raw link hidden behind "Show link", and a "Copied" toast. There's a test for the exact `href`s. CI is green. You were right not to bypass the plan gate.

The supervisor checked it on the PR preview with a new guest set to President:
- After "Create link", the row shows Add to Google Calendar, Add to Outlook, Add to Apple Calendar, Copy link, "Outlook (work or school)" and "Show link". ✅
- The `href`s are as in the table: Google `cid=webcal%3A%2F%2F…`; Outlook live and office `addfromweb?url=https%3A%2F%2Feisenhower-api…&name=Eisenhower%20Tasks`; Apple `webcal://…` in the same tab. The others have `target=_blank rel="noopener noreferrer"`. ✅
- **Google:** opens Google Calendar's "Add calendar" box with the feed filled in. Cancelled, not added. ✅
- **Outlook:** goes to Microsoft's sign-in page with the deep link kept. Not checked past sign-in; the human can confirm with their own account.
- **Apple:** not testable on Windows. A `webcal:` link is the standard way to subscribe.

---

## Batch M spec: one-click "add to my calendar" (branch `batch/M`, one PR)
The human asked (2026-12-21) to remove the manual copy-paste of the task feed link into their calendar app. This touches only `calendar-connections-section.tsx` and `en.json`. No server or rules changes.

**M1: after "Create link" or "Reset link"**, where the `<code>` URL and the Copy button are shown now, show these actions instead. Let `https` be the feed URL and `webcal` the same URL with `https://` replaced by `webcal://`.

| Label | `href` |
|---|---|
| Add to Google Calendar | `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` |
| Add to Outlook | `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent('Eisenhower Tasks')}` |
| Outlook (work or school) | same, with host `outlook.office.com` (smaller, muted) |
| Add to Apple Calendar | `webcal` (opens the Calendar app's subscribe prompt on iPhone/Mac) |
| Copy link | the existing clipboard button, for any other app; show a "Copied" toast |

- Make them plain `<a>` elements, styled as the existing pill/outline buttons, with `target="_blank" rel="noopener noreferrer"`, except Apple, which is a same-tab `webcal:` link. Don't use `window.open` after an `await`: popup blockers.
- Keep the one-line hint ("Google may take a few hours to show changes.").
- Keep the raw URL hidden by default, behind a small "Show link" toggle, since it's a secret.
- The link is shown only right after Create or Reset, as now (it's stored hashed).

**Rules:**
- No new libraries.
- No helper for URL building beyond one small function used by the buttons.
- Budget: about 40 lines.
- Add a test that the Google, Outlook and Apple `href`s are built exactly as in the table from a sample feed URL.
- Screenshot: the row after "Create link".

**The supervisor will check by hand** that each button opens the right "add calendar" screen: Google's "Add calendar?", Outlook's subscribe form, and Apple's prompt on Mac or iPhone if available.

---

## Batch L: APPROVED (2026-12-21, PR #17, `6497894`)
The all-day end is now made inclusive on the server, in `parseIcsEvents`, and the client copy was removed, so the logic lives in one place. There's an API test. The supervisor redeployed the API and re-checked the PR preview as a guest set to President: Christmas Eve, Christmas Day and the guest's task each render at `width: calc(100% - 2px)`, one day each. ✅

Everything verified live across the follow-ups:
- import of Google's public holidays feed;
- a read-only card on click;
- no crash on Google UIDs;
- `.ics` export with a dated all-day task and the `/now?task=` link;
- CORS limited to the live site and this project's preview origins;
- 401 without auth, and 404 for a fake feed.

Rules and API are deployed. After merge, the human pastes their own private Google iCal link in Settings → Advanced, and can subscribe to the export link in Google Calendar ("From URL").

---

## Batch L follow-up 3: the all-day fix doesn't take effect live
**Verdict: CHANGES_REQUESTED** (2026-12-21, PR #17, `d1f97fb`). You were right not to bypass the plan gate; the supervisor ran the check with a President guest.

Evidence from the PR preview (`…pr17-batch-l-k9vct2y2.web.app`), after clearing the service worker and caches:
- The loaded `calendar-page-*.js` is the new build: it contains `ext_` and `subtract({days:1})`.
- The API returns the right data: Christmas Eve `{start:"2026-12-24", end:"2026-12-25", allDay:true}`.
- But the DOM still renders it two days wide: `.sx__date-grid-event` for Christmas Eve and Christmas Day has `width: calc(200% - 2px)`, while the task "Dentist appointment" has `calc(100% - 2px)`.

So the unit test on `mapExternalEvents` passes, but the events Schedule-X receives still have the exclusive end.

**Fix:**
1. **Do it on the server, so it can't be bypassed:** in `parseIcsEvents`, when `s.isDate`, send `end` as the last **inclusive** day (`e` minus 1 day, never before `s`). Remove the client-side subtraction so the logic lives in one place.
2. **Test at the boundary that matters:** an API test where a one-day all-day VEVENT returns `start === end`.
3. **Check it yourself before reporting:** fetch `/v1/calendar/external` with your preview session, or ask the human to upgrade your guest, and confirm the DOM width is `100%`.

The API needs a redeploy for this; the supervisor will do it and re-check.

---

## Batch L follow-up 2: all-day events one day too long
**Verdict: CHANGES_REQUESTED (one line)** (2026-12-21, PR #17, `9c7930f`). The supervisor tested it live on the preview as a guest set to President, with Google's public US holidays feed added:
- `/calendar` no longer crashes. ✅
- Holidays show in muted gray next to the guest's own task. ✅
- Clicking one opens a small read-only card with the title and date. ✅
- The `ext_<index>` ids, the `byId` map and the guarded mapping are all good.

**Bug:** every all-day external event covers **2 days**. Christmas Eve spans Thu 24 to Fri 25, and Christmas Day spans Fri 25 to Sat 26. In iCal, an all-day `DTEND` is **exclusive** (it's the next day), but Schedule-X treats `end` as inclusive.

**Fix:** for all-day events, subtract one day from the end, e.g. `end.subtract({ days: 1 })` in `toSxTime`, or on the server. Never go before the start. Add a test that a one-day all-day event has `start === end`. Then set STATUS to READY_FOR_REVIEW; a screenshot of the holidays week is enough.

---

## Batch L follow-up: one blocking bug
**Verdict: CHANGES_REQUESTED** (2026-12-21, PR #17, `c1287f8`). Fixes 2–4 are correct and tested.

**Supervisor's error on fix 1:** `verifyFirebaseIdToken` already returns 403 for non-President users, so no change was needed. Thanks for not adding a duplicate check. (Nit: its message says "for API tokens"; make it a generic "President plan required".)

The supervisor redeployed the API and tested it live on the preview as a guest set to President:
- **CORS:** the live site and the PR preview are allowed; `evil.web.app` and `…web.app.evil.com` are refused. ✅
- **Export:** "Create link" returns a URL. The `.ics` is `text/calendar` with 1 all-day `VEVENT` for the dated task (DTSTART 2026-12-22) and the `/now?task=` link. ✅
- **Import:** ❌ **`/calendar` crashes the whole page** ("Unexpected Application Error!") once Google's public US holidays feed is added. Schedule-X throws `Event id ext:20270101_g38v3nhu22i6koaidmjqg665n4@google.com is not a valid id. Only non-unicode characters that can be used by document.querySelector are allowed`. Real Google and Outlook UIDs contain `@`, `.` and `:`.

**Fix (same branch, same PR):**
1. Give each external event a **safe Schedule-X id**, e.g. `ext_${index}` built when mapping. Keep a `Map<safeId, ExternalEventDto>` for the click lookup, and don't use the UID as the id. Add a test that renders the calendar with an event whose UID contains `@`, `.` and `:` and doesn't throw.
2. A bad external feed must never break the page: if mapping or rendering external events fails, skip them and show the existing muted "Couldn't load your other calendar" line.

Then set STATUS to READY_FOR_REVIEW, and the supervisor re-runs the import test.

---

## Batch L: calendar connections
**Verdict: CHANGES_REQUESTED** (2026-12-21, PR #17). CI is green.

Good:
- The host allowlist, `redirect: 'error'`, the 8 s timeout and the 2 MB cap.
- URLs are read server-side only.
- Feed tokens are stored hashed in a closed `calendarFeeds`, and the plan is re-checked on every `.ics` fetch.
- Rules tests cover the owner-only doc and the closed collection.
- About +474 non-test lines against a 450 budget is accepted.

The supervisor deployed the rules and the API:
- The new routes return 401 without auth and 404 for a fake or malformed feed.
- Google's public iCal link answers 200 `text/calendar` with no redirect, so real Google links work with `redirect: 'error'`.

**The live test was blocked:** the preview origin can't call the API (CORS allows only the live site). See fix 4.

**Fixes (same branch, same PR):**
1. **Plan check missing.** `GET /v1/calendar/external` and `POST /v1/calendar/feed-link` only check sign-in. Add `isPresidentUser(auth.uid)` and return 403 otherwise, as the spec says.
2. **Moved instances of repeating events show wrong.** Google and Outlook feeds include override VEVENTs (same UID plus `RECURRENCE-ID`) for single moved or renamed occurrences. Right now they're added as standalone events **and** the iterator still emits the original time, so they show twice. Instead:
   - Collect the overrides first and `relateException()` them to their parent `ICAL.Event`, skipping them in the main loop.
   - Take start, end and title from `ev.getOccurrenceDetails(next)`.
   - Add a test with one moved occurrence: it must appear once, at the new time.
3. **Unbounded loop.** `seen < 500` counts only events in range, so a high-frequency rule with an old DTSTART iterates through every past occurrence. Cap the **iterations** too (e.g. 5000 per event).
4. **Let previews reach the API**, so PRs can be tested end to end. Allow CORS for `ALLOWED_ORIGIN` **plus** origins matching exactly `^https://eisenhower-planning--[a-z0-9-]+\.web\.app$`, and nothing broader. Add a test that `https://evil.web.app` and `https://eisenhower-planning--x.web.app.evil.com` are rejected.

After that, set STATUS to READY_FOR_REVIEW. The supervisor will redeploy the API and run the full live test on the preview: the public holidays feed shows in the calendar, and a feed link returns `.ics` with a dated task.

---

## Batch K: APPROVED (2026-12-21, PR #15)
The code change is exactly as asked: `isolate` on the calendar wrapper, `defaultMonth` on the picker, and the "Dark mode" label, plus 1 test. CI is green. The builder sent no screenshots for fixes 1 and 3, so the supervisor checked both live on the preview as a guest set to President:
- **Fix 1:** the Completed popover opens fully above the week header.
- **Fix 3:** opening a task from the calendar puts Task details and its overlay above the header.
- **Fix 4:** the picker opens on January 2027 with the 15th selected.

Next time, include the screenshots the spec asks for. **Next: batch L** (spec below), after this is merged.

---

## Batch K spec: small fixes (branch `batch/K`, one PR)
Reported by the human on the live site (2026-12-21):

1. **The Completed popover goes under the calendar header.** On `/calendar`, the "Productivity brief" dropdown is cut by the Schedule-X week header (MON 21 … SUN 27) and its sticky layers. The dropdown is a Radix portal with `z-50`, and the calendar's own z-indexes end up above it.
   - **Fix:** add `isolation: isolate` (Tailwind `isolate`) to the wrapper around the Schedule-X calendar, so its z-indexes stay inside its own box. Don't raise z-index numbers.
   - **Check** that the calendar's own event popups still open above the grid. Also check the other top-bar menus (Search, Filter, the account menu) over the calendar.
   - **Add** a screenshot with the popover open over the calendar.
2. **Nit carried over from J:** the settings label "Dark" should read "Dark mode".
3. **Same cause, second symptom:** opening Task details from the calendar shows the week header (days and the all-day task row) painted **over** the dimmed overlay and the details sheet. Fix 1 should also fix this. Add a screenshot with Task details open on `/calendar`.
4. **The due-date picker opens on the wrong month.** For a task due 2027-01-15, Task details shows December 2026, so the selected day isn't visible. In `task-details-sheet.tsx`, pass `defaultMonth={selected date}` to `<Calendar>` (react-day-picker built-in).

Budget: a few lines. No other changes.

---

## Batch L spec: calendar connections, both directions (after K is merged; branch `batch/L`)
The human asked for both (2026-12-21). It's on the same plan as the Calendar view (`calendarView`, President). Read-only both ways: no OAuth, no Google or Microsoft app setup, no new secrets.

**L1: show the human's own Google/Outlook events in our calendar (import).**
- **Settings, Advanced tab: a "Your other calendars" row.** Paste up to 3 private iCal links. Show a one-line hint for where to find them: Google gives the "Secret address in iCal format", Outlook gives "Publish calendar → ICS". Remove with ×.
- **Storage:** `users/{uid}/private/calendar` holds `{ feedUrls: string[] }`. The rules allow only the owner, `hasOnly(['feedUrls'])`, size ≤ 3, and each URL a string ≤ 2048 characters. The URLs are secrets, so never log them.
- **API `GET /v1/calendar/external?from=&to=`:**
  - Auth: `verifyFirebaseIdToken`, plus the plan check.
  - Read the URLs **from Firestore on the server**; the client never sends a URL.
  - **Hosts are allowlisted** against SSRF: `calendar.google.com`, `outlook.live.com`, `outlook.office365.com`, `outlook.office.com`. Use https only (turn `webcal://` into `https://`).
  - Each fetch has an 8 s timeout and a 2 MB limit.
  - Parse with **`ical.js`**, which handles repeating events and time zones, so don't hand-roll that. Expand events into the requested range, capped at 120 days.
  - Return `[{ id, title, start, end, allDay, source }]`.
  - Send `Cache-Control: private, max-age=300`.
- **Web:** TanStack Query with `staleTime` 5 min. Show the events as a separate Schedule-X calendar in muted gray. They are **read-only**: no drag, no details sheet; clicking one shows just its title and time. If a feed fails, show one calm muted line ("Couldn't load your other calendar"), never an error toast.

**L2: show our tasks in Google/Outlook (export).**
- **Settings, Advanced tab: an "Add your tasks to your calendar app" row** with a "Create link" button.
  - `POST /v1/calendar/feed-link` (ID-token auth plus the plan check) creates a token with the **existing** `generateApiToken` and `hashApiToken`. It stores `calendarFeeds/{hash} = { uid, createdAt }` (closed to clients, like `apiTokens`), replaces any earlier link the user had, and returns the full URL.
  - Show the URL once with a Copy button and a hint: "Google may take a few hours to show changes." "Reset link" revokes the old one.
- **`GET /v1/calendar/feed/:token.ics`:**
  - Public; the token is the secret. Look up the hash, then re-check the plan; 404 if either fails.
  - Build the file with **`ical-generator`**.
  - Contents: unfinished tasks that have a `dueDate`, each as an all-day event.
    - `UID` = `<taskId>@eisenhower`
    - `SUMMARY` = title
    - `URL` = `https://eisenhower-planning.web.app/now?task=<id>`
  - `Content-Type: text/calendar`, `Cache-Control: max-age=900`.

**Rules:**
- Reuse the existing token helpers and the existing settings row component; don't add a second one.
- Add tests:
  - the allowlist rejects other hosts;
  - a repeating event expands;
  - the feed omits completed tasks;
  - the rules allow only the owner on `private/calendar` and keep `calendarFeeds` closed.
- Budget: ≤ 450 non-test lines.
- Libraries: `ical.js` and `ical-generator`, pinned. Nothing else.
- Needs the human: nothing. The supervisor deploys the rules and the API, then tests with the human's real Google link.

---

## Batch J fixes: APPROVED (2026-12-19, PR #14)
The supervisor checked `3497ddf` (+198/−94) and all 6 fixes are done.
- **Live test:** completing a task moved the pill from 2 to 3 instantly, with no reload.
- **Month range:** `computeStatsStartKey` is tested for Dec 31 → Dec 1.
- **Looks:** the headers (22px Arvo on a 52px bar), the always-visible ⠿ and ⋮, and the flat settings rows now match the original closely.

Nit for later, no action now: the label "Dark" should read "Dark mode". Fix it in the next batch that touches settings.

Note: the preview tab showed the old version until its service worker was cleared. `autoUpdate` loads the new version on the next reload, which is accepted.

---

## Batch J: original look
**Verdict: CHANGES_REQUESTED (small)** (2026-12-19, PR #14). CI is green, the batch is within budget (+364 net lines), and the fonts are free (Arvo, Work Sans). The reference screenshots are not committed. The supervisor compared the screenshots with the originals and tested the preview as a guest. Overall it's close.

Verified:
- The top bar pills.
- The colored headers with count pills and subtitles.
- The add rows and the "Show N completed tasks" pill.
- The vertical "Quarterly goals & Inbox" rail.
- The Settings modal with tabs, and no language or background options.
- Dark mode: forced via the `dark` class, it looks right.

**Fixes (same branch, same PR):**
1. **Completed counts don't update.** After a task was checked, the brief still said "Completed today 0", and the pill stayed at 0 until a reload. Invalidate `['insights', uid]` wherever a task is completed, un-completed or deleted. The goals count is already invalidated in `use-task-mutations.ts`; do it in the same place. Add a test.
2. **"This month" can miss the 1st.** `useStats` loads only the last 30 days, so on the 31st of a month day 1 is missing. Load from `min(first of month, Monday of this week)` instead, and keep one query.
3. **Quadrant headers, closer to the original:** the title in the slab serif, about 22px bold, with a taller header bar (~52px) and the subtitle about 13px. They're currently small sans text.
4. **Task rows:** like the original, show the drag handle (⠿) and the ⋮ menu on every row on desktop, in muted color, not only on hover.
5. **Settings rows, flatten them like the original:** every setting is one row. On the left, an icon plus a title and a small muted subtitle; on the right, the control. No nested cards. Use these rows:
   - Dark mode: "Use a low-light theme", with a lock pill reading "General" when locked, otherwise a switch.
   - Mute sounds: a switch.
   - Reminders: "Gentle, may arrive ~15 min late", with a "Turn on" button. The iPhone hint goes as a muted line under the row.
   - Install app: a button.
6. Add the dark mode screenshot. Set `document.documentElement.classList.add('dark')` in the browser console; no paid plan is needed.

Then STATUS goes back to READY_FOR_REVIEW, with before/after screenshots of fixes 3 to 5.

---

## Batch I: APPROVED (2026-12-19, PR #13)
The reminders link fix (`93a81cd`) and the rename (`fc2896a`) are both checked. The rename touched 24 files and is a pure rename: `git grep -i waymark` (outside supervision) and `wm_` both come back empty, and `waymark-logo` is now `app-logo`. On the preview, `<title>`, the manifest `name`/`short_name` and the push title all read "Eisenhower". CI is green, with 95 tests and 16 rules tests passing.

After merge, the supervisor redeploys the API and runs the reminders cron once by hand with the human's device. **Next: batch J** (spec below), on branch `batch/J`.

---

## Batch J spec: make the UI look like the original (start after batch I is merged)
**The human's decision (2026-12-19):** this is a personal project that won't be sold, and they want the UI to look and feel like the original eisenhower.me. Take your time on this one. Compare your screens side by side with the references until they look close, at both 1440×900 and 375×812.

**References:** the human's screenshots are in `supervision/reference/` (gitignored; **never commit them**, because the repo is public):
- `original-matrix.png`
- `original-completed-popover.png`
- `original-settings.png`
- `original-shortcuts.png`

**Allowed and not allowed:**
- **Allowed:** match the layout, spacing, colors, type style, button shapes and short UI labels from the screenshots.
- **Not allowed:**
  - Don't fetch, open or copy their CSS, JS, images, wallpapers or the Eisenhower portrait/flag art.
  - Don't copy fonts that aren't free. Use similar free fonts via `@fontsource/*`: a slab serif for headings, a friendly sans for body text. Name them in the report.
  - No ads panel.

**J1: theme tokens.** Most of the look should come from CSS variables in `index.css`, not from per-component styles.
- Warm cream page background.
- White quadrant cards with a thin colored left edge.
- Solid colored quadrant headers: green Do first, blue Schedule, orange Delegate, red Don't do. Each header has a white count pill and a short right-aligned subtitle ("Urgent & important", …).
- A slab serif for headings.
- Rounded pill buttons with a soft border.
- A thin multicolor line under the top bar.
- Dark mode stays, with the same structure and darker tones.

**J2: top bar.**
- On the left: the app name "EISENHOWER" in the slab serif.
- In the middle: a pill segmented control with Now · Matrix · Board · Goals · Calendar. Keep **Now first** (the human's ADHD flow). Locked views keep their small lock icon.
- On the right: pills for Search · Filter · `N Completed` · Settings.

**J3: matrix.**
- Each quadrant has an add row at the top ("+ Add an urgent and important task" style placeholders, in our own wording) and the "Show N completed tasks" pill at the bottom.
- Tasks show as a drag handle, a checkbox, the title, and ⋮.
- The left collapsed rail is labeled vertically "Quarterly goals & Inbox".
- Keep our extras in the same style: the Today strip, step badges, and the phone + button.

**J4: Completed popover.** Clicking the `N Completed` pill opens a small "Productivity brief" with completed today, this week and this month. Reuse the existing insights/history data. No new queries if the data is already loaded.

**J5: Settings as a modal.** Replace the page with a modal: tabs on the left (Preferences / Features / Advanced / Account), content on the right, grouped as in the screenshot. Move the existing sections into it, and keep `/settings` as the URL that opens the modal. **No language picker and no background themes**: the human didn't ask for them.

**J6: Shortcuts sheet.** Restyle the existing `shortcuts-dialog.tsx` to match: grouped sections and key caps. Keep our current keys. Don't add new shortcuts.

**Rules:**
- No new features beyond J4, which shows existing numbers.
- Keep everything from the human's priorities section (calm, low friction, reduced motion).
- Budget: ≤ 500 non-test lines, mostly CSS and JSX moves.
- The report must include 4 screenshots in `supervision/screens/` (matrix and settings, at desktop and phone width), plus 1 of dark mode.

---

## Batch I follow-up: reminders link fix ✅, then the rename to "Eisenhower"
**Verdict: CHANGES_REQUESTED (rename only)** (2026-12-19, PR #13). The supervisor checked `93a81cd`: it removes only `webpush.fcmOptions`, adds a test, and CI is green.

**The human renamed the app from "Waymark" to "Eisenhower"**, because "Waymark" is an existing company. The supervisor already did the outside parts:
- Firebase already says "Eisenhower".
- The Vercel project is now `eisenhower-api`, at https://eisenhower-api.vercel.app. The old `waymark-api.vercel.app` still works for now.
- `VITE_API_URL` is updated in `apps/web/.env.local` and in GitHub secrets.

**Change request (same branch, same PR), with no other changes:**
1. Replace every "Waymark"/"waymark" in the code with "Eisenhower"/"eisenhower" (about 20 files, from `git grep -il waymark`). That covers:
   - the `<title>` and meta description, the manifest `name`/`short_name`, and `en.json`;
   - the OpenAPI title and the MCP `serverInfo.name`;
   - the push notification title, in both `reminders.ts` and the SW handler;
   - the backup file name;
   - the tests.
2. Rename `waymark-logo.tsx` / `WaymarkLogo` to `app-logo.tsx` / `AppLogo`. Keep the current logo drawing; it is our own.
3. localStorage keys: `waymark.*` and `waymark:sound-muted` become `eisenhower.*`. A one-time reset of local preferences is fine, so no migration code.
4. API token prefix: `wm_` becomes `eh_`. No backward compatibility; no tokens have been issued yet.
5. Afterwards, `git grep -i waymark -- . ':!supervision'` must return nothing. Put that output in the report.

---

## Batch I: H fixes + gentle reminders
**Verdict: CHANGES_REQUESTED (one small fix)** (2026-12-19, PR #13). CI is green, and the batch is within budget (+365 net lines). The supervisor deployed the rules and the index, set `VITE_FIREBASE_VAPID_KEY` and `CRON_SECRET`, redeployed the API, rebuilt the preview, and tested it live as a guest set to President.

Verified live:
- **H fix 1:** there's no Save button. Two steps and a reminder survived × and a reload (the row shows `0/2`).
- **H fix 3:** coming from `/now`, the focus page shows "Back to Now".
- **H fixes 2 and 4:** `toast.info` and the casing change are in the code.
- **Remind me:** the quick choices fill the time field, and the "~15 min late" note shows.
- **Settings → Reminders:** permission stays at `default` on load and is asked only on click; the single service worker is used.
- **Cron:** no secret or a wrong secret both return 401.

**Change requested (do on this branch, same PR):**
1. **Reminders would likely never arrive.** `reminders.ts` sends `webpush: { fcmOptions: { link: '/now?task=…' } }`. FCM requires an **absolute HTTPS** link there, so a relative path will probably be rejected per message (`invalid-argument`). `sent` would then stay 0 silently, while `remindedAt` is still set. Your SW handler already opens `data.url` on click, so **delete the `webpush.fcmOptions` line**. Update the test so it asserts the message has no relative `link`. Keep everything else.

After that fix, set STATUS to READY_FOR_REVIEW again. Once merged, the supervisor will run the cron by hand with a real device to confirm a reminder arrives and opens the task.

---

## Batch H: H0a, H0b, H1–H5 (ADHD-friendly basics)
**Verdict: APPROVED** (2026-12-19, PR #12). CI is green, and the batch is within budget (+511 lines against ≤ 600). The supervisor deployed the rules and redeployed the API, then tested it live on the preview as a guest set to President.

- **H0a:** the API works: `/v1/health`, `/openapi.json` and `/docs` return 200; no token, a fake token and `/mcp` without a token all return 401; CORS allows only the web app.
- **H0b:** PNG icons (any and maskable), the apple-touch icon, theme-color, `start_url /now` and the Capture shortcut are all present.
- **H1:** `c` → four thoughts typed back to back, each saved instantly with the dialog kept open; "tomorrow" parsed as a date.
- **H2:** the Today strip and badges work, and the 4th pick is refused.
- **H3:** `/now` is calm and clear. Not now → next; Done → "Completed" + Undo → next.
- **H4:** steps on `/now` save instantly, and the row shows `1/2`.
- **H5:** the countdown ring empties as time passes.

**Fixes, done FIRST in batch I:**
1. **Steps are lost silently (important for this user).** Adding steps in Task details and then closing the sheet with × without pressing "Save details" loses them all, with no warning. Steps must **save on each change** (add/toggle/delete), the same as on `/now`; reuse the same `StepsList` save path. Check whether other details fields have the same trap; if so, autosave them too (debounced) and drop the Save button. Add a test.
2. **The 4th-pick toast is a red error.** "You have 3 for today…" shows as `toast.error` with a red icon; use a neutral `toast()` or `toast.info`. Kind copy shouldn't look like failure.
3. **Focus doesn't return to Now.** Coming from `/now`, the focus page says "Back to matrix", and Mark done doesn't return to Now either. Go back to where the user came from (router `state` or `navigate(-1)`), with `/now` as the default when the app was opened as installed.
4. Nit: the Today badge casing differs between rows ("today" vs "Today"); use one.
5. Nit (no action needed now): `isValidSteps` checks only `steps[0]`. That's accepted, because the data is owner-only and the client validates with zod.

Then I (gentle reminders) as specified below.

---

## Batch G: fixes 0–3, 4.2 installable app
**Verdict: APPROVED, with fix 0 carried over** (2026-12-19, PR #11). CI is green.

- **Verified live on the preview:**
  - First load is fixed: reload → task visible in **1.35 s** (was ~9 s).
  - The service worker controls the page, and the manifest is linked.
  - The esbuild bundle approach is clean, small and correct.
- **Not tested live:** calendar dark mode (code reviewed; it needs a President account on the preview).

**Carry-overs, done FIRST in batch H as H0:**
- **H0a. The API still crashes on Vercel.** The bundle loads now, but every request is 500:
  `ERR_REQUIRE_ESM: require() of ES Module …/jose@6.3.1/…/index.js from …/jwks-rsa@4.1.0/src/utils.js` (stack in Vercel's `/opt/rust/nodejs.js` loader).
  - **Why:** `firebase-admin` → `jwks-rsa` (CommonJS) → `jose@6` (ESM-only). Your local Node allows `require(esm)`; Vercel's runtime loader doesn't. That's why `smoke` passed.
  - **Reproduce locally first:** make `smoke` run with `NODE_OPTIONS=--no-experimental-require-module`, or whatever flag your Node version has; it must FAIL before the fix.
  - **Then fix, simplest first, and say which worked:**
    - (a) A pnpm `overrides` entry pinning `jwks-rsa`'s `jose` to the latest 5.x, which ships CommonJS. Check that `verifyIdToken` still works in a test.
    - (b) Bundle `firebase-admin` into the esbuild output too, so esbuild handles the ESM/CJS boundary.
    - (c) Anything else, explained in the report.
  - The supervisor deploys after you report. Do not use the human's Vercel account unless REVIEW says you may.
- **H0b. Proper app icons.** The manifest has only `favicon.svg` (`sizes: any`, `purpose: "any maskable"`), with no `apple-touch-icon` and no `theme-color` meta, so iPhone home-screen installs get a screenshot icon.
  - Generate PNGs with **`@vite-pwa/assets-generator`** (official, use its `minimal-2023` preset) from the existing logo: 192, 512, maskable 512 and apple-touch 180.
  - Split `any` and `maskable` into separate entries.
  - Add `<meta name="theme-color">` and `<link rel="apple-touch-icon">`.
  - Set `start_url: '/now'` when H3 lands.

Then H1–H5 as specified below.

---

## Batch F: fixes, lean pass, 3.4–3.6
**Verdict: APPROVED** (2026-12-19, PR #10). CI is green: typecheck, lint, 89 tests, 14 rules tests and build. The human deployed the rules. The supervisor tested it live on the preview as a guest set to President.

- **Verified live:**
  - Matrix: adding, completing (the "Show 1 completed" pill) and Move to.
  - Board: the "No status" column; completed tasks show in Done; a card dragged into Done stays there checked.
  - Goals: progress goes 0/1 → **1/1 (100%) live, with no reload**.
  - Focus: count-up runs.
  - History: typo search with "Searching latest 500".
  - Settings: the label color dot recolors, and it persists after reload. As a guest, all plan buttons are disabled, with "Create an account to change plans".
  - Calendar: renders with no console errors.
- **Security review:**
  - Entitlements rule matches the spec, and its tests cover every case.
  - Tokens: CSPRNG, only the SHA-256 is stored, `apiTokens` is closed to clients, and the President plan is re-checked on every call.
  - Every `/v1/*` data route and `/mcp` goes through `requireApiToken`, and service paths use the uid from the token. OK.
- **Lean pass:** −409 lines against the −1,500 target. Accepted. The supervisor's target was too high: on review, the remaining large files (such as focus) are real behavior, not duplication. Rule 10 stays in force for new code.
- **Accepted:** 4.1 Polar payments is dropped, since verified users switch plans for free.
- **Not yet tested live:**
  - The plan switch with a verified email. It needs a real verified sign-in; the human will check it on prod.
  - REST API and MCP. They need the human's optional Vercel deploy.

**Batch G = fixes 0–3 + 4.2 installable app (see 4):**
0. **The API crashes on Vercel (do this first, as commit `fix: deployable API bundle`).**
   - **Setup done by the human/supervisor:** Vercel project `waymark-api` (root `apps/api`, preset Other), with env vars `FIREBASE_SERVICE_ACCOUNT_JSON` and `ALLOWED_ORIGIN`. Deployed at https://waymark-api.vercel.app. `VITE_API_URL` is set in `apps/web/.env.local` and as a GitHub secret.
   - **Error:** every request returns 500 `ERR_MODULE_NOT_FOUND: Cannot find module '/var/task/apps/api/src/app' imported from .../api/index.js`.
   - **Cause:** `@vercel/node` compiles each file separately and doesn't bundle, so:
     - extensionless ESM imports fail at runtime;
     - `@app/shared` exports raw `./src/index.ts`, which Node can't load.
   - **Fix:** bundle the API into one ESM file at build time with **esbuild**. That bundles `@app/shared`; keep `firebase-admin` and other real npm deps external. Point `api/index.ts` at the bundle, or use Vercel's Hono preset if it bundles; pick one and say why.
   - **Move config into git:** put the build settings in `apps/api/vercel.json` (`buildCommand`, `outputDirectory`). The supervisor set a temporary project override, `mkdir -p public && printf … > public/robots.txt`, only to get past "No Output Directory". Keep the `robots.txt` (Disallow all). Say in the report when the override can be cleared.
   - **Verify locally:** with no Vercel login, run the built bundle with `node` and check `GET /v1/health` → 200 and `GET /openapi.json` → 200. Add that as a script, e.g. `pnpm --filter @app/api smoke`.
   - **Deploy:** the supervisor will deploy and test `/docs`, curl and `/mcp`.
   - **Workflows:** add `VITE_API_URL: ${{ secrets.VITE_API_URL }}` to the build env in both `.github/workflows/firebase-hosting-*.yml`. It's currently not passed, so the live site can't see the API.
1. **Calendar ignores dark mode:** the Schedule-X grid stays white in the dark theme. Pass Schedule-X's own dark setting (`isDark` / `setTheme`) from the existing theme state. No custom CSS beyond its theme variables.
2. **Slow first load (one observation):**
   - What was seen: after a full page load on `/`, the matrix showed "Loading…" for about 9 seconds before rendering; earlier batches took about 3.
   - Find what the matrix waits on, for example entitlements, taxonomy or the shared listener waiting on the server instead of the cache, and render from the persistent cache.
   - Report the before/after time in the report.
3. **Small lean items:** replace one-off `getDoc` + `useEffect`/`useState` fetches (for example the task title in `focus-page`) with TanStack `useQuery`, and remove the unused `date-fns` dependency that knip found.
4. **Phase 4 is cut down by the human (2026-12-19). Build ONLY 4.2 (installable app).** Keep and finish your uncommitted 4.2 work. Do NOT build 4.3–4.6: no extra languages, no App Check, no Sentry/analytics, no onboarding seed.
   - **Batch G = fixes 0–3 + 4.2.** Report as `supervision/reports/G.md`, with STATUS `G | READY_FOR_REVIEW | <hash>`. Then stop.
   - From now on, build only what the human asks for (batches H and I below) or what a review finds broken.

### The human's priorities (read before H and I)
The human has ADHD and uses this app daily. **The goal is: easy, calm, low-friction.** Every screen must work with one hand on a phone, with as few decisions as possible.
- No confirmation dialogs; use undo toasts, which already exist.
- Never block on a choice: capture first, sort later.
- Keep copy short and kind. No guilt wording such as "overdue!!!" or "you failed".
- Respect `prefers-reduced-motion`.
- Rules 9 and 10 still apply. **Target for batch H: ≤ 600 hand-written non-test lines in total.**

### Batch H (after G is approved): ADHD-friendly basics, in this order
- **H1 Capture in 1 second.** A quick-capture input reachable from **every page**:
  - **Laptop:** one key (`i` if it's free there; check what `i` does now) opens a one-field dialog.
  - **Phone:** a floating **+** button above the quadrant switcher.
  - Enter saves to the top of the **Inbox** (Free plan: Do first), shows a short toast "Saved", and **keeps the dialog open** for the next thought; Esc closes it.
  - Reuse the existing quick-add parser (dates, `#label`) and add-task mutation.
  - Add a PWA manifest shortcut **"Capture"** → `/?capture=1`, which opens the dialog.
- **H2 Pick 3 for today.**
  - New task field `today: 'YYYY-MM-DD' | null`, using the local date.
  - Toggle it with "Today" in the task actions menu and the key `t`.
  - Maximum 3 for the current date; a 4th shows the toast "You have 3 for today. Finish or unpick one."
  - A **Today strip** at the top of the matrix, on desktop and phone, shows the picks in order with checkboxes. It's hidden when there are none.
  - Picks from earlier days simply don't count; no cleanup job.
  - Rules: allowed for all plans, with a date-string or null check. Add a rules test.
- **H3 One task at a time: the `/now` screen.**
  - "Now" is the **first nav item**, and the installed app's `start_url` is `/now`.
  - It shows **one** task: the first unfinished Today pick, else the top of Do first, else the top of Schedule.
  - Show a large title, the task's steps (H4), and three buttons:
    - **Start focus** → `/focus/:id`
    - **Done** (existing complete sound), then show the next task
    - **Not now** skips to the next candidate for this visit only, kept in memory, not stored.
  - Empty state: "Nothing urgent right now. Capture a thought or pick 3 for today."
- **H4 Break into small steps.**
  - New task field `steps: {id, text, done}[]`, with at most 20 steps of 1–120 characters each.
  - Edit them in Task details: Enter adds, a checkbox toggles, × deletes. Don't add reordering.
  - Task rows show "2/5"; `/now` shows the steps as checkboxes.
  - Finishing every step does not auto-complete the task.
  - Rules: General plan, like details, with list size ≤ 20. Add a rules test. Include `steps` and `today` in backup export/import.
- **H5 Visual timer.** The focus countdown shows a ring that empties as time passes: a CSS `conic-gradient` driven by remaining/total. No library and no new animation code. Count-up mode keeps just the digits.

### Batch I (after H): Gentle reminders
- **Setting reminders:** new task field `remindAt` (timestamp | null), set in Task details as "Remind me", with three quick choices (in 1 hour, this evening 18:00, tomorrow 09:00) plus a custom date/time.
- **Push:** use Firebase Cloud Messaging web push, which is free on Spark.
  - Settings → Reminders → **Turn on** asks for notification permission **only on that click, never on load**. Store the token in `users/{uid}/pushTokens/{token}`; rules: owner only.
  - Show a one-line hint that iPhone needs the installed app.
- **Sender:** Vercel `POST /v1/cron/reminders`.
  - Protect it with the `CRON_SECRET` header, using a constant-time compare.
  - Query a collection group for unfinished tasks where `remindAt <= now` and `remindedAt == null`, send through admin messaging, and set `remindedAt`.
  - Add the needed index to `firestore.indexes.json`.
- **Trigger:** a GitHub Actions `schedule` every 10 minutes curls that endpoint. The repo is public, so this is free.
  - Say in the UI that reminders can arrive up to about 15 minutes late. That's "gentle".
- Tapping a notification opens `/now?task=<id>`, which shows that task first.
- **Needs the human:**
  - Generate the Web Push key in the Firebase console (Cloud Messaging → Web Push certificates); it goes in `VITE_FIREBASE_VAPID_KEY` (public).
  - Create `CRON_SECRET` in Vercel and in GitHub secrets.
  - Deploy the rules and indexes.

---

## Batch E: fixes, 3.1–3.3
**Verdict: APPROVED** (2026-12-19, PR #9). The human deployed the rules. The supervisor tested it live on the preview with a guest on the President plan.

- **Verified live:**
  - Labels: create, rename and delete work, and "Add defaults" seeds To do / Doing / Done.
  - Tagging a task `work` works, and the matrix label filter shows only that task.
  - Board: dragging To do → Doing → Done completes the task, and the matrix stays in sync.
  - `/goals`: the quarter tabs work, new goals appear on top immediately, and up/down reorder is live.
  - Left-sheet goals add and reorder live.
  - `/history` shows "Searching latest 500" and the typo search finds the task.
- Rules for `labels`/`statuses` are fine.

**Batch F = fixes below, then 3.4–3.6. Fixes first:**
0. **CI is red on main (do this first, as commit `fix: CI tests without Firebase config`).** CI `check` fails: 3 tests in `src/App.test.tsx` (unverified redirect, matrix render, focus page) throw `auth/invalid-api-key`. New hooks added in batch E (labels, statuses, shared goals query, and so on) call `getFirebaseServices()` and aren't mocked. They pass locally only because `apps/web/.env.local` exists. Mock them like the existing task hooks. **From now on, run `pnpm test` once with `.env.local` renamed away before reporting**, and confirm the PR's CI is green in the report (AGENTS.md rule 7). The supervisor merged PR #9 before seeing the red check; that was the supervisor's mistake.
1. **Free self-upgrade for verified users (human request), as commit `feat: self-serve plan switch for verified emails`.** A signed-in user whose email is verified can switch their own plan (free / general / president) at no cost. Guests and unverified users can't; for them the plan is set only from the console.
   - **Rules** for `/entitlements/{uid}`:
     - `allow read: if isOwner(uid)`
     - `allow create, update: if isOwner(uid) && request.auth.token.email_verified == true && request.resource.data.keys().hasOnly(['plan']) && request.resource.data.plan in ['free','general','president']`
     - Delete stays denied.
   - **Rules tests:** verified owner can set each plan; an anonymous user is denied; an unverified email user is denied; another user's doc is denied; an invalid plan is denied; extra fields are denied.
   - **UI:** a "Plan" section in `/settings` with three options showing the current plan. For verified users, the upgrade dialog's "Upgrade" button switches the plan directly. Otherwise show one muted line: "Verify your email to change plans" (guests: "Create an account to change plans", linking to `/sign-up`). Before writing, call `user.getIdToken(true)` so a just-verified email is in the token. Use the existing `useEntitlements` listener; no new store.
   - Polar payments (if any later step mentions them) are out of scope. Leave a one-line note in PLAN proposals instead.
2. **Goal progress doesn't update live.** After completing the only task linked to a goal, the bar and "1/1" disappear until a page reload; after the reload it correctly shows 1/1 (100%). The total count isn't refreshed after a task is added from the goal card or completed. Update the cached total on create-with-goal and the done count on complete/restore with `setQueryData`, the same as the completed pill. Add a test.
3. Existing labels can't be recolored in Settings: there's no control, although the report says there is. Make the row's color dot open the same swatch picker.
4. On `/board`, rename the "Inbox" column to "No status", because it clashes with the matrix Inbox. Show the latest 20 completed tasks in the Done column, so dropped cards don't just vanish.

5. **Lean pass (human request), after fixes 0–4 and before 3.4, as commits `refactor: lean …`.** The human thinks the code is too large. Same features, same behavior, fewer lines. Read **every** hand-written file under `apps/web/src` and `packages/shared/src`. Skip `components/ui`, `components/kibo-ui` and tests. Ask of each file: "Is there a package, a Firebase/React/browser built-in, or code we already have that does this?"
   - **Baseline (supervisor's count at `origin/main`):** about 8,200 hand-written app lines in 78 files, plus about 2,000 test lines. **Target: at least 1,500 app lines fewer (about 6,700 or less).** Don't cut tests just to hit the number.
   - **Known targets:**
     - **7 hand-written Firestore listener hooks (~750 lines)**: `use-tasks`, `use-completed-tasks`, `use-goals`, `use-taxonomy`, `use-task-notes`, `use-entitlements`, and others. Replace them with **one** shared `useFirestoreQuery(query, schema)` hook (onSnapshot + `serverTimestamps:'estimate'` + TanStack `setQueryData`). Do all Timestamp↔Date conversion in one place, a `withConverter` per collection or one zod preprocess. Or use `react-firebase-hooks` if it's simpler. Pick one and say why.
     - **Large pages:** `matrix-page.tsx` (451), `goals-page.tsx` (318), `focus-page.tsx` (296), `task-details-sheet.tsx` (295), `history-page.tsx` (280), `task-row.tsx` (266), `layout.tsx` (242), `board-page.tsx` (241), `sign-up-page.tsx` + `sign-in-page.tsx` (410 together), `backup.ts` (208), `goals-panel.tsx` (198), `account-menu.tsx` (192).
       - Look for duplicated JSX between the matrix and board rows, between the goals page and the goals panel, and between sign-in and sign-up.
       - Look for hand-rolled `useState` forms that should use `react-hook-form` + zod (it's already installed).
       - Look for hand-rolled state that a library already gives: `react-timer-hook`, `useLocalStorage`-style hooks, and TanStack `useMutation` state.
       - Look for helpers that duplicate `date-fns`/`Temporal`/`Intl`.
     - Remove any dead code, unused exports and unused i18n keys. Use `knip` (dev-only) to find them, then remove `knip` again if you don't want to keep it.
   - **Rules:**
     - No feature removed and no UI change. All tests, rules tests, typecheck and lint stay green, and CI is green.
     - Keep shared code only where it's used in 2+ places (rule 9 still applies; this pass is where 2+ duplicates get merged).
     - One commit per area, so a regression can be reverted alone.
   - **Report:** a table of the top 15 files before → after; the total app lines before → after (`git ls-files … | xargs wc -l`, same filter as above); and what package or built-in replaced what. If a big file can't shrink, give one line on why.
   - **Manual check for the human:** list one 2-minute click-through covering the matrix, board, goals, focus, history and settings, so they can confirm nothing broke.

Then do 3.4–3.6 in one batch, following AGENTS.md rules 9 and 10. 3.5/3.6 (API, MCP) involve API tokens: the supervisor will review those rules and token hashing closely.

---

## Batch D: fixes, 2.5–2.7
**Verdict: APPROVED** (2026-12-19, PR #8). The human deployed the rules and indexes. The supervisor tested it live on the preview with a guest account on the General plan.

- **Verified live:**
  - Free accounts are forced to light mode even when the OS is dark.
  - The completed pill updates without a reload.
  - The Schedule dialog defaults to `dueDate`.
  - History typo search works ("relese ntes" finds the task, "zzqx" finds nothing).
  - ⌘K fuzzy search works ("logn bg" finds "Fix login bug").
  - Insights shows the streak, the charts and the created-vs-completed bars.
  - Linking a task to a goal shows 0/1.
  - Account delete removes `users/{uid}` and all its subcollections.
- Rules for `goals` are fine.

**Batch E = fixes below, then 3.1–3.3. Fix first, as commit `fix: goals live updates and progress`:**
1. **New and reordered goals don't appear until a page reload.** `useGoals` drops docs that have pending `serverTimestamp()`, because `createdAt`/`updatedAt` are null locally and `goalSchema` fails. Use `docSnap.data({ serverTimestamps: 'estimate' })`. Because the list was empty in state, two goals also got the **same rank** (`a0`), and then "Move down" did nothing. New goals go on **top**, like tasks: `generateKeyBetween(null, firstRank)`. Add a test that a pending-write snapshot keeps the goal. Check the same pattern in every other `safeParse` listener.
2. **Goal progress ignores completed tasks.** After completing the only linked task, the progress bar disappeared instead of showing 1/1. Count completed linked tasks too, with one `getCountFromServer` per goal or a `where('goalId','==',id)` aggregate. Refresh it after complete and restore, the same way as fix 3 of batch D.
3. History fuzzy search only searches the pages already loaded (25 per page). When the search box is non-empty, load up to 500 completed tasks and then search. Note the cap in the UI ("Searching latest 500").
4. Nit: on `/insights` and `/history` the top view switcher still highlights "Matrix". Highlight nothing on those pages.

Not tested: `/history` pagination past 25 (the code uses `startAfter` and looks right). Account delete leaves `entitlements/{uid}` behind, which is fine: it's server-owned, and cleanup belongs with the API in 3.5.

Then do 3.1–3.3 in one batch (statuses and labels, Board, Goals view), following AGENTS.md rule 9.

---

## Batch C: fixes, phone layout, 2.1–2.4
**Verdict: APPROVED** (2026-12-18; the human deployed the rules)

- Good:
  - All 6 fixes are done: new tasks go on top, delete reauthenticates first, and the matrix chunk is down to 165 kB.
  - The phone layout matches the direction.
  - `entitlements` can't be written by clients, so nobody can upgrade themselves.
  - Plan gating only applies when a field *changes*, so a user who downgrades can still edit their tasks.
  - Markdown is sanitized and has an XSS test.
- Inbox deviation (one-tap triage buttons instead of dragging) is accepted. It's simpler and works on a phone.

**Batch D = fixes below, then 2.5–2.7. Fix first, as commit `fix: user doc delete, inbox rule`:**
1. Account delete leaves `users/{uid}` (settings) behind, and the rules don't allow deleting it. Add `allow delete: if isOwner(uid)` on `/users/{uid}`, delete that doc last in `deleteUserAccountData`, and add a rules test.
2. Inbox is a General feature but is only gated in the UI. In the task rules, count `quadrant == null` as a General field. On create, that means `data.quadrant == null` is in `usesGeneral`. On update, it counts only when `quadrant` changes to null. Add a rules test where a free user can't create an inbox task.

**Also fix, from the supervisor's live test (2026-12-19, guest account on prod, Chrome):**
3. **Completed count doesn't update live.** After completing a task, the "Show N completed" pill doesn't appear until the page is reloaded. The count comes from a one-shot aggregation. Bump it locally on complete and restore, or refetch it after those mutations; don't add a new listener for this.
4. **Dark mode leaks to free users.** A free guest gets dark mode when the OS is dark, because the default theme is `system`. For plans below General, force `light`, ignoring both `system` and any stored choice. Add a test.
5. **Schedule dialog** opens on today. Default it to the task's `dueDate` when one is set.
6. Undo after delete failed once in testing and worked on retry. The first failure may have been a toast that was already closing. Add a unit test that `restoreDeletedTask` writes a doc the rules accept: a rules test creating a task with an old `rank` and `completedAt: null` must pass.

Verified working live: new tasks on top; Move to; complete with confetti; restore; delete with no confetti; details/inbox/notes locked on free and unlocked on General; markdown preview strips `onerror`; quick add `!2` → Schedule plus a Friday due date; notes; phone layout at 516px with the tile switcher; downgrade relocks and old tasks can still be renamed.

Then do 2.5–2.7 in one batch, following AGENTS.md rule 9. For 2.6 (goals), put goals in the same left `Sheet` as the inbox, above it, like the reference app.

---

## Batch B: fixes, design, simplify, 1.8–1.11
**Verdict: APPROVED** (2026-12-18). The design matches the request, the sound fix is right, and the simplify pass removed 84 lines. The only rules change is owner `delete` on `stats`, which is fine.

**Batch C = fixes below, then 2.1–2.4. Fix first, as commit `fix: new tasks on top, safe account delete`:**
1. **New tasks go on TOP (human request).** `nextRankForQuadrant` uses `generateKeyBetween(lastRank, null)`, which appends to the end. Change it to `generateKeyBetween(null, firstRank)`. This applies to the add input, the `1–4` move hotkeys, and "Delegate" (all three call it). Drag and drop keeps the drop position; dropping on an empty part of a quadrant puts the task at the top too (`dnd.ts:33`). Fix the test in `matrix-page.test.tsx:100`.
2. **Account delete order bug.** `deleteUserAccountData` deletes all Firestore data and *then* calls `deleteUser`. If that throws `auth/requires-recent-login`, the data is gone but the account remains. Reauthenticate **first**: `reauthenticateWithPopup` for Google, `reauthenticateWithCredential` with a password prompt for email. Only then delete the data and the user.
3. Hide the "Show N completed" pill when N = 0.
4. Lazy-load `ScheduleDialog`, `DelegateDialog` and `CommandPalette` with `React.lazy` to get the matrix chunk under 500 kB. Use built-in `lazy`, nothing custom.
5. Keep `add-to-calendar-button-react` for now even though it's deprecated. Don't hand-write a replacement.
6. **Phone layout (human request; the supervisor studied the reference app at 375×812).** Commit as `design: one-quadrant phone layout`. Replace the stacked panels below 768px with this:
   - **One quadrant at a time.** The active quadrant's panel fills the space between the top bar and the switcher, and its list scrolls inside the panel. It keeps the "Show N completed" pill at its bottom.
   - **Fixed 2×2 quadrant switcher at the bottom** (about 130px tall, rounded card). Four tiles, each showing the quadrant name and an open-task count badge. Inactive tiles are solid quadrant color with white text. The active tile is white with text in the quadrant's color. Tapping a tile switches the panel. Remember the last active quadrant in `localStorage`. Use a shadcn `ToggleGroup` or plain buttons, nothing custom beyond styling.
   - **Panel accent:** no colored header strip on phone (the switcher shows which quadrant is active). Use a thin 4px left border in the active quadrant's color instead.
   - **Top bar on phone:** logo on the left and icon buttons on the right (mute, account/settings). Below it, a centered icon-only view switcher (Matrix active; locked views show a lock).
   - **Task ⋮ menu:** add **"Move to ▸"** with the other three quadrants as a submenu. Dragging between quadrants isn't possible on phone with one visible panel, so this is the phone way to move. Keep the order: Focus, Schedule, Delegate, Move to, divider, Delete (red).
   - **Later, not now:** in 2.4 (inbox) and 2.6 (goals), these go into a left slide-out `Sheet` opened by a small edge tab on the panel's left side, on both phone and desktop. Build only the inbox part in 2.4.
   - Desktop (≥768px) stays the 2×2 full-screen layout from batch B.
   - Brand rule 3 still applies: same structure, Waymark's own colors, font, name and wording.
   - **Done:** a new screenshot `supervision/screens/batch-c-mobile.png` at 375×812, plus a test that tapping a switcher tile changes the visible quadrant.

Then do 2.1–2.4 in one batch, following AGENTS.md rule 9.

---

## Batch A: 1.4–1.7
**Verdict: APPROVED** (2026-12-18, PR #5, CI 3/3 green; the human deployed the rules and indexes)

- Good: writes no longer wait for the server, the offline badge works, `compareRanks` fixes a real bug, and the chunks are split.
- New rules (`focusSessions`, `stats`) are owner-only, typed, and default deny. Fine.

**Fix first in batch B (from the human's testing), as commit `fix: sounds and focus count-up`:**
1. **Bug:** deleting a task or moving it to another quadrant plays the "clear" chime and confetti. The cause is in `matrix-page.tsx`: the effect watches quadrant `counts`, so any drop to 0 celebrates. Celebrate **only** when the user *completes* the last open task of a quadrant. Trigger it from the complete action, delete the counts effect, and delete `findClearedQuadrants` if it's no longer needed. Delete and move make no sound. A completed task may play a very soft tick; that's optional.
2. **Feature:** the focus page gets a **count-up (stopwatch)** mode next to the countdown. Use `useStopwatch` from `react-timer-hook`, which is already installed; don't write your own timer. Use one toggle (Countdown | Count up), no other new options. Count-up records `actualSec` the same way, and `plannedSec` = `actualSec` when stopped.
3. Tests: delete or move of the last task does **not** celebrate; complete of the last task does.

**Simplify pass (new AGENTS.md hard rule 9):** after the design pass, review this batch's and batch A's code with the rule in mind, and delete what isn't needed. Report the line count before and after (`git diff --stat`).

**Batch B = design pass + 1.8–1.11. Do the design pass FIRST, as its own commit `design: minimalist full-screen matrix`.**
The human wants the app minimalist in look, sound and copy, with every feature kept.
- **Layout:** the 2×2 matrix fills the whole viewport below a single slim top bar (`h-[calc(100dvh-<bar>)]`). There's no page title or description text above the matrix. Each quadrant is a tall panel with a solid colored header strip, then the "add task" row, then the task list, which scrolls **inside** the panel. The page itself never scrolls on desktop. The "completed" control is a small pill pinned to the bottom of each panel ("Show N completed").
- **Top bar:** logo on the left; view switcher in the center (Matrix now; later views appear as disabled or locked items); account, mute and offline status as icons on the right. No other chrome.
- **Rows:** one line each, with a drag handle that shows on hover, checkbox, title, and a ⋮ menu that shows on hover. No borders between rows except a hairline. Small type and generous whitespace.
- **Mobile (<768px):** quadrants stack, each at least `70dvh`, with the same panel structure.
- **Sound:** keep the clear and alarm sounds but make them short and soft (low volume). Mute stays one icon in the top bar.
- **Copy:** shorten all UI text. Placeholder per quadrant, one short line. Empty state: nothing, or one muted word. Toasts: max 4 words + Undo.
- **Brand (AGENTS.md rule 3 still applies):** the human's reference screenshot is from eisenhower.me. Take only the *layout idea*. Use Waymark's own colors (four distinct quadrant hues of your own), name, wording and font. Don't copy their header text, placeholders or palette.
- **Done:** screenshots at 1440×900 and 375×812 saved in `supervision/screens/` and listed in the report. All existing tests still pass.

---

## NEW WORKFLOW: batches (read AGENTS.md again; the workflow loop changed)
Work in multi-step batches, one PR per batch, and don't stop between steps. Batches:
- **A: 1.4–1.7** (drag and drop; complete/delete/undo; history; focus timer).
- **B: design pass + 1.8–1.11** (calendar, delegate, shortcuts, backup and sync). That ends the Standard tier.
- **C: fixes + 2.1–2.4**, **D: fixes + 2.5–2.7**. **E: fixes + 3.1–3.3**, **F: fixes (incl. self-upgrade) + 3.4–3.6** (calendar view, REST API, MCP), **G: fixes 0–3 + 4.2**, **H: H0 carry-overs + ADHD-friendly basics** (capture, pick 3, Now, steps, visual timer), **I: H fixes + gentle reminders** ← **next**. Rest of Phase 4 cancelled.

---

## Step 1.3: Matrix: view and add
**Verdict: APPROVED** (2026-12-18, PR #4, CI 3/3 green, live rules confirmed deployed by the human)

**Fix first in batch A (commit `fix: don't await Firestore writes in the UI`):**
1. `use-task-mutations.ts` awaits `addDoc`/`updateDoc`/`deleteDoc`. Offline, those promises don't resolve until the server acknowledges the write, so the rename input stays stuck in "saving" and the add form hangs. Use a client-side `doc(collection(...))` id for create, apply writes without waiting for the server ack (the local cache updates `onSnapshot` immediately), and only surface errors via `.catch`. Add a test where the write promise never resolves and the UI still finishes editing.
2. Show a small "offline, changes will sync" indicator from `onSnapshot` metadata (`fromCache`/`hasPendingWrites`). This is not a new feature: it's needed to verify carry-over #1.
3. Carry-overs #1 and #2 (second tab, offline, live prod) stay manual checks for the human at the end of batch A.

---

## Step 1.2: Data layer
**Verdict: APPROVED** (2026-12-18, PR #3, CI 3/3 green)

- All 5 step-1.1 follow-ups are done. Persistent multi-tab cache is used, as asked.
- Rules: owner-only, `hasOnly`/`hasAll`, typed and size-capped, `createdAt`/`source` immutable, timestamps pinned to `request.time`, default deny. Good.
- Deviations accepted: the client-side rank sort, the `labelIds[0]` check (rules can't loop), and `Date` in shared.

**Carry into step 1.3:**
1. The unchecked Done item (second-tab and offline sync) becomes a Done item of 1.3. Check it once the task UI exists, and report it.
2. After the human deploys the rules, run one create/read against prod from the preview URL and say so in the report.
3. Add a rules test that user B cannot `list` user A's `tasks` collection (a query, not only a single-doc get), if one isn't there already.

---

## Step 1.1: Authentication

Verdict: **APPROVED**. The human merges PR #2 after clicking through the sign-in flows.
- The provider, guard and linking logic are correct.
- The release-age exception is gone.
- Redirecting to `/verify-email` before entering the app is accepted.
- `credential-already-in-use` is mapped.

Do these as the first commits of step 1.2, because they matter as soon as tasks exist:
1. **Guest sign-out loses data permanently.** In `account-menu.tsx`:
   - When the user is anonymous, "Sign out" opens a shadcn `AlertDialog`.
   - The dialog says their tasks will be deleted unless they upgrade first.
   - It offers Upgrade, Sign out anyway, and Cancel.
2. **A guest signing in to an existing account silently abandons the guest data.**
   - On `/sign-in`, when `user?.isAnonymous`, show a notice that guest tasks won't carry over to an existing account, with a link to `/sign-up` to upgrade instead.
3. **`credential-already-in-use` on the Google upgrade:**
   - The message must say that this Google account already exists and that signing in to it won't bring the guest tasks along.
   - Offer "Sign in to that account" as an explicit choice after the warning.
4. Map `auth/popup-blocked` to a message.
5. A test for item 1, the dialog appearing for guests only.

Later (not now): the bundle warning about chunks over 500 kB. Leave it until step 1.4, then split Firebase into its own chunk with `build.rolldownOptions` / manual chunks.

---

## Step 0.4: App shell, brand and routing

Verdict: **APPROVED**.
- Own brand (Waymark), with no copied wording or palette.
- Lazy routes, i18n, skip link, and a Sheet menu on mobile.
- The supervisor checked the preview at 1440px and 375px, and both look right.
- Accepted: the small `sonner.tsx` wrapper and the preview-channel deploy.

Do these at the start of step 1.1:
1. Remove the `minimumReleaseAgeExclude` entry for i18next.
   - Pin i18next to the newest version that is older than pnpm's minimum release age.
   - That age rule protects against hijacked fresh releases, so don't add exceptions for it. If you're ever forced to, ask in the report first.
2. Branches from now on:
   - Create `step/<id>` from the latest `main`, and open the PR yourself if `gh` is available (it's now installed and logged in).
   - The human merges after the APPROVED verdict.

---

## Step 0.3: Firebase wiring and CI/CD

Verdict: **APPROVED, waiting on the human**. Deny-all rules, the setup file, empty `.env.example`, the workflows and the deploy are all correct. No secrets are committed.
- Java 21: accepted. I updated PLAN.md and AGENTS.md.
- Writing the workflow YAML by hand, and denying the postinstall scripts: accepted.

When the human confirms Java 21, the Firebase console setup and the GitHub secrets:
1. Run the rules tests locally. Push `main`, open a test pull request, and confirm that CI is green and the preview URL works.
2. Add an "Addendum" of 3 lines or fewer to `reports/0.3.md` with the results. Set STATUS to `0.3 | DONE | <hash>`.
3. If everything passed, **go straight on to step 0.4**; no extra review is needed. If anything failed, stop and report BLOCKED.

Update: the human ran `firebase init hosting:github`. It overwrote the two hosting workflows with `npm ci && npm run build`. The supervisor has restored your versions from git, so don't accept the generated ones.
- It also installed Firebase's official agent skills: `.agents/`, `.claude/skills/` and `skills-lock.json`.
- Commit them as `chore: add Firebase agent skills`.
- Use the `firestore-rules-creation` skill when you write the rules in step 1.2.

Note for step 1.2: replace `getFirestore` with `initializeFirestore(app, { localCache: persistentLocalCache(...) })`, as the plan says.

---

## Step 0.2: Scaffold

Verdict: **APPROVED**. Exact versions, strict TS, `save-exact`, and the Radix base are all good. `cn` is shadcn's own package, so it's fine.

Answers to proposed changes:
- Node 24 is fine (it's LTS). Keep it.
- Noted: future shadcn adds stay on the Radix base. Keep `components.json` as is.

Do these at the start of step 0.3:
1. Commit `AGENTS.md`, `CLAUDE.md`, `PLAN.md` and `supervision/` in their own commit, `chore: add plan and supervision files`. From now on, commit your report and STATUS update in each step.
2. Delete the Vite template leftovers: `apps/web/src/assets/{hero.png,react.svg,vite.svg}`, `apps/web/public/icons.svg`, and the template text in `apps/web/README.md` (replace it with 3 lines: dev, test, build commands).

Before step 0.3, the human:
- installs pnpm and Java 17,
- creates the Firebase project, and
- creates an empty GitHub repo.
Don't start 0.3 until the human confirms the project ID and repo URL.

---

## Step 0.1 — before starting

Verdict: **GO**. Start with steps 0.1 and 0.2 together, then report on 0.2.
- Step 0.1 is mostly the human's job: creating the Firebase project, `firebase login`, and installing Java 17.
  Check what's installed (`node -v`, `pnpm -v`, `git --version`, `java -version`, `firebase --version`).
  List anything missing under "Needs the human". Don't install global tools without saying so.
- Step 0.2: run `git init` in this folder if it isn't a repo yet. Add a `.gitignore` for node_modules, dist, `.env*.local` and `.firebase/`.
