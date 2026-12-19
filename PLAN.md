# Build Plan: Four-Quadrant Priority App

An app in the Eisenhower Matrix genre, with three tiers:
**Standard (Free) → General → President**.
You build it one step at a time. Each step ships as a small, working, deployed release.

---

## 0. Ground rules

1. **Reuse before you write.** Every step below has a **Use** list and a **You write** list.
   If a library, a shadcn/registry component, or a Firebase feature already does the job, install it.
   You only write the app's own logic: data model, rules, screens, and the glue between libraries.
   Before writing any helper, spend 2 minutes searching npm, the [shadcn registry](https://ui.shadcn.com) and [Kibo UI](https://www.kibo-ui.com).
2. **Use your own brand.** The matrix method is public and free to use. Their name, logo, the Eisenhower portrait, their copy, color palette, themed wallpapers and illustrations are not.
   Pick your own name, palette and voice in step 0.4.
3. **Use a fixed definition of done for every step:**
   - It's deployed to Firebase Hosting.
   - It works on desktop and mobile widths.
   - Typecheck, lint and tests pass in CI.
   - Firestore rules cover any new data, with a rules test.
   - It's usable with the keyboard only.
4. **Work one step at a time, with one branch and pull request per step.** Don't start the next step until the current one is live.

---

## 1. What the original is built with (findings)

These come from the public sign-in page, its JavaScript bundle names, and its security headers.
No account was used.

| Area | What they use | What this plan does |
|---|---|---|
| Build | Vite (Rolldown), React, code-split per page | Same |
| UI | shadcn/ui stack (Radix, Tailwind, cva, tailwind-merge, tw-animate-css), lucide icons | Same |
| Data | **Firebase Realtime Database**, wrapped in its own subscription layer + TanStack Query | **Cloud Firestore** instead (see §2) |
| Server | Firebase **Cloud Functions** (`*.cloudfunctions.net`) | Vercel functions (free), and you can move them later |
| Auth | Firebase Auth: email/password (verify + reset pages), Google, Apple, plus an OAuth consent page (for MCP and API clients) | Email/password, Google, guest. Apple needs a paid Apple Developer account, so skip it. |
| Payments | **Polar.sh** (`checkout.polar.sh`) | Polar too (optional, last) |
| Plans | `entitlements/{uid}` with plans `free` / `general` / `president`, plus an `entitlement-guard` and an upgrade dialog | Same idea |
| Routes | `/`, `/board`, `/goals`, `/calendar`, `/focus/:taskId`, `/sign-in`, `/sign-up`, `/reset-password`, `/verify-email`, `/auth/action`, `/oauth/consent`, `/account/delete` | Same structure, plus `/inbox` and `/insights` |
| Data paths | `tasks`, `quadrants`, `matrices`, `labels`, `goals`, `taskComments` (notes), `goalComments`, `focusSessions`, `settings`, `entitlements`, `billing`, `apiTokens`, `captureBatchReceipts` (makes API retries safe) | Similar model (see §5) |
| Quadrant ids | `doFirst`, `schedule`, `delegate`, `dontDo` | Same ids |
| Extras | Quick add that reads `#label` and dates like "tomorrow" or "fri" in 10 languages, celebration when a quadrant is cleared, sounds, wallpapers/themes, i18n (10 languages), PWA manifest, desktop app, Google Analytics behind a cookie banner | Quick add via **chrono-node**. The rest is optional (Phase 4). |

---

## 2. Free hosting decisions (student budget: $0)

| Need | Service (free tier) | Notes |
|---|---|---|
| Hosting + CDN | **Firebase Hosting** (Spark) | Also gives a preview URL for each pull request through GitHub Actions |
| Auth | **Firebase Auth** (Spark) | Email, Google and anonymous sign-in are free |
| Database | **Cloud Firestore** (Spark) | 50K reads, 20K writes and 20K deletes per day; 1 GiB stored |
| Server code (API, MCP, webhooks) | **Vercel Hobby** functions | Spark can't run Cloud Functions. Hobby is **non-commercial only.** |
| Local development | **Firebase Emulator Suite** | Free and unlimited. Needs Java 21+ (firebase-tools 15). |

**Why Firestore and not Realtime Database (what they use):**
- On Spark, Realtime Database allows only **100 simultaneous connections**, and you can't raise that.
- Realtime Database has **no offline persistence on the web**.
- Firestore gives you an IndexedDB offline cache (`persistentLocalCache`) and real queries (history, due-date ranges). That's most of "backup and sync across devices" for free.

**Saving Firestore reads:**
- Keep the cache persistent.
- Subscribe only to open tasks plus a small completed slice.
- Store daily stats as counters (step 2.7) instead of re-reading history.

**When to leave the free tiers:**
- If you start charging money, Vercel Hobby no longer qualifies.
- Then either move the API to Firebase **Blaze** (pay-as-you-go with a free quota; needs a card; set a budget alert) or go to Vercel Pro.
- The API is written with **Hono**, so the same code runs on either.

---

## 3. Tech stack: feature → library

| Need | Use (don't write) |
|---|---|
| App framework | React 19, Vite, TypeScript, **react-router** |
| UI kit | **shadcn/ui** (Button, Dialog, Sheet, DropdownMenu, Popover, Command, Tabs, Tooltip, Calendar, Sonner, Form…) |
| Drag and drop | **@dnd-kit/core + sortable**, using the **Kibo UI Kanban** component (`npx kibo-ui@latest add kanban`). A 2×2 grid of kanban columns is the matrix, so one component covers both the matrix and the board. |
| Order of items in a list | **fractional-indexing** (`generateKeyBetween`) |
| Forms and validation | **react-hook-form**, **zod** (v4), **@hookform/resolvers** |
| Server data | **firebase** SDK + **@tanstack/react-query** |
| UI state | **zustand** (dialogs, filters, focus state) |
| Dates | **temporal-polyfill** (`Temporal.PlainDate`). schedule-x uses it too, so you only need one date library. |
| Natural-language quick add | **chrono-node** (multi-language date parsing) |
| Markdown | **marked** + **DOMPurify**. marked doesn't sanitize HTML, so DOMPurify is required. |
| Search | **fuse.js** |
| Command palette | shadcn **Command** (cmdk) |
| Keyboard shortcuts | **react-hotkeys-hook** |
| Focus timer | **react-timer-hook** |
| Celebration | **canvas-confetti** |
| Sounds | **use-sound** |
| "Add to my calendar" | **add-to-calendar-button-react**: Google, Outlook, Apple, and .ics files |
| Charts | **chart.js** + **react-chartjs-2** |
| Calendar view | **@schedule-x/react**, **@schedule-x/calendar**, **@schedule-x/theme-default**, **@schedule-x/events-service**, **@schedule-x/drag-and-drop** (free) |
| Icons | **lucide-react** |
| Dark mode | shadcn's Vite `ThemeProvider` recipe (copied in by `shadcn`, not written) |
| API server | **hono**, **@hono/zod-openapi**, **@scalar/hono-api-reference** (API docs are generated for you), **firebase-admin** |
| MCP server | **mcp-handler** (v2) + **@modelcontextprotocol/server** (v2) + zod v4 |
| Payments | **@polar-sh/hono** (checkout, customer portal, webhooks) |
| PWA | **vite-plugin-pwa** |
| i18n | **i18next** + **react-i18next** |
| Tests | **Vitest**, **@testing-library/react**, **Playwright**, **@firebase/rules-unit-testing** |
| Quality | ESLint, Prettier, **web-vitals**, Sentry free tier (optional) |

---

## 4. Repository layout

```
/
├─ apps/
│  ├─ web/                 Vite + React app → Firebase Hosting
│  │  └─ src/
│  │     ├─ app/           router, providers, layout shell
│  │     ├─ features/      matrix/, inbox/, focus/, tasks/, goals/, board/,
│  │     │                 calendar/, insights/, settings/, auth/, billing/
│  │     ├─ components/ui/ shadcn + Kibo components (generated, don't edit much)
│  │     ├─ lib/           firebase.ts, query-client.ts, entitlements.ts
│  │     └─ i18n/
│  └─ api/                 Hono app → Vercel (REST + MCP + webhooks). Added in step 3.5.
├─ packages/
│  └─ shared/              zod schemas, types, quadrant constants, plan → feature map
├─ firestore.rules
├─ firestore.indexes.json
├─ firebase.json           hosting + emulators
└─ pnpm-workspace.yaml
```

Web, API and MCP all import the same zod schemas from `packages/shared`.
Validation is defined once.

---

## 5. Data model (Firestore)

```
users/{uid}
  displayName, createdAt, settings { theme, sounds, weekStartsOn, language, timerMinutes }

entitlements/{uid}                  ← client can READ only; written by the server (or by hand in the console)
  plan: "free" | "general" | "president", source, updatedAt

users/{uid}/tasks/{taskId}
  title            string (1..500)
  quadrant         "doFirst" | "schedule" | "delegate" | "dontDo" | null   (null = Inbox)
  rank             string   (fractional index within its quadrant)
  boardRank        string   (fractional index within its status column)
  statusId         string | null
  labelIds         string[]
  goalId           string | null
  description      string (markdown)
  dueDate          "YYYY-MM-DD" | null    (a PlainDate string, not a timestamp: avoids time-zone bugs)
  delegatedTo      { email, at } | null
  completedAt      Timestamp | null
  createdAt, updatedAt, source: "app" | "api"

users/{uid}/tasks/{taskId}/notes/{noteId}     body, createdAt        (the "notes" feature)
users/{uid}/goals/{goalId}                    title, description, quarter "2026-Q4", rank, statusId, labelIds, dueDate, completedAt
users/{uid}/labels/{labelId}                  name, color
users/{uid}/statuses/{statusId}               name, color, rank, kind: "todo" | "doing" | "done"
users/{uid}/focusSessions/{id}                taskId, startedAt, plannedSec, actualSec, finished
users/{uid}/stats/{YYYY-MM-DD}                created, completed { doFirst, schedule, delegate, dontDo }, focusSec   (updated with increment())

apiTokens/{sha256(token)}                     uid, name, prefix, createdAt, lastUsedAt     ← server-only
users/{uid}/apiTokenList/{id}                 name, prefix, createdAt                       ← server writes, user reads (for the settings list)
```

**Indexes** (`firestore.indexes.json`):
- `tasks (quadrant, completedAt desc)`
- `tasks (completedAt desc)`
- `tasks (dueDate asc)`
- `tasks (statusId, boardRank)`
- `goals (quarter, rank)`

**Rules, in short:**
- A user can only read and write their own `users/{uid}/**`.
- Every write is checked for allowed fields and types.
- `entitlements` is read-only for the client. `apiTokens` is closed to clients.
- Premium-only fields (`description`, `dueDate`, `statusId`…) are rejected unless the plan allows them. The rules read `get(/entitlements/$(uid))` to check.

---

## 6. The steps

Each step lists its **Goal**, what to **Use**, what **You write**, and when it's **Done**.

### Phase 0: Foundations

**0.1 Accounts and tools**
- **Use:**
  - Node 24 LTS, pnpm, Git, a GitHub account, Java 21+ (for the emulators), `firebase-tools`.
  - A Firebase project on Spark, with web app config and Auth, Firestore and Hosting turned on.
- **Done:** `firebase login` works and the project exists.

**0.2 Scaffold**
- **Use:**
  - `pnpm create vite` (react-ts) in `apps/web`
  - Tailwind v4 and `pnpx shadcn init`
  - ESLint + Prettier
  - Vitest + Testing Library
  - A pnpm workspace with `packages/shared`
- **You write:** nothing beyond config.
- **Done:** `pnpm dev` shows a shadcn Button, and `pnpm test` passes.

**0.3 Firebase wiring and CI/CD**
- **Use:**
  - `firebase init` (hosting, firestore, emulators: auth + firestore)
  - `firebase init hosting:github`, which sets up deploy on merge and a preview URL for each pull request
  - A GitHub Action that runs typecheck, lint and tests, plus rules tests against the emulator
- **You write:** `lib/firebase.ts`. It reads the config from `VITE_*` env vars and connects to the emulators in dev.
- **Done:** an empty app is live at `*.web.app`, and a pull request gets its own preview URL.

**0.4 App shell, brand and routing**
- **Use:**
  - react-router with lazy routes, one per page
  - shadcn `Sidebar` or a header layout
  - Sonner for toasts
  - i18next with **English only for now**, so every string goes through `t()` from day one and later translation stays cheap
- **You write:**
  - Your app name and logo.
  - Design tokens in the Tailwind theme, in your own palette, with light and dark values defined now even though the dark toggle comes later.
  - Placeholder pages for `/`, `/focus/:taskId`, `/sign-in`, `/sign-up`.
- **Done:** you can move between the empty pages, and the layout works at 375px and 1440px.

### Phase 1: Standard tier (Free)

**1.1 Authentication**
- **Use:**
  - Firebase Auth: email/password, `sendEmailVerification`, `sendPasswordResetEmail`, Google popup, and `signInAnonymously` as a guest mode
  - `linkWithCredential`/`linkWithPopup` to turn a guest into a full account without losing tasks
  - react-hook-form + zod for the forms
- **You write:**
  - Sign-in, sign-up, reset and verify pages.
  - An `AuthProvider` + `RequireAuth` route guard.
- **Done:** sign up, verify, sign out, sign in, reset password, guest → upgrade to Google all work, and the tasks survive.

**1.2 Data layer**
- **Use:**
  - `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`
  - TanStack Query `useMutation` for writes
  - zod schemas in `packages/shared`
  - `@firebase/rules-unit-testing`
- **You write:**
  - `useTasks()`, which feeds Firestore `onSnapshot` results into the TanStack Query cache (about 30 lines of glue).
  - `useTaskMutations()` for create, update, move, complete and delete.
  - `firestore.rules` with tests.
- **Done:**
  - Tasks persist and appear live in a second tab.
  - The app works offline and syncs when it reconnects.
  - Rules tests show that user A can't read user B's data.

**1.3 Matrix: view and add**
- **Use:** shadcn Card/Input, `generateKeyBetween` for `rank`.
- **You write:**
  - A 2×2 grid with quadrant headers: Do first, Schedule, Delegate, Don't do.
  - An inline "add task" input in each quadrant.
  - Inline title edit.
  - An empty state.
  - On mobile, quadrants stack vertically or switch with tabs.
- **Done:** you can add and rename tasks in all four quadrants, and they persist.

**1.4 Matrix: drag and drop**
- **Use:**
  - Kibo UI **Kanban** (dnd-kit), laid out as a 2×2 grid
  - dnd-kit `KeyboardSensor` for accessible drag
- **You write:** an `onDragEnd` handler that computes the new `quadrant` and `rank` and writes one update.
- **Done:**
  - Reordering within a quadrant and moving between quadrants works with mouse, touch and keyboard.
  - The order survives a page reload.

**1.5 Complete, delete, undo, celebrate**
- **Use:**
  - Sonner toast with an "Undo" action
  - **canvas-confetti**
  - **use-sound** (with a mute setting)
- **You write:**
  - A checkbox that sets `completedAt`.
  - Delete.
  - Undo for both.
  - Confetti when a quadrant becomes empty.
- **Done:** complete, delete and undo work, and the celebration fires once per quadrant clear.

**1.6 Completed history (up to 10 per quadrant)**
- **Use:** Firestore query `where(quadrant==q) orderBy(completedAt desc) limit(10)` + a composite index.
- **You write:** a collapsible "Completed" section per quadrant with a restore action.
- **Done:** it shows the latest 10 per quadrant, and restore returns the task to its old place.

**1.7 Focus mode egg timer**
- **Use:**
  - **react-timer-hook** `useTimer`
  - **use-sound** for the alarm
  - shadcn Slider/presets (5, 15, 25, 45 min)
  - Screen Wake Lock API (`navigator.wakeLock`)
- **You write:**
  - A `/focus/:taskId` full-screen page: the task title, a countdown, pause/resume, and "done" (completes the task).
  - A `focusSessions` record.
  - Add `focusSec` to today's stats.
- **Done:** a timer runs from any task's menu, rings at zero, and finishing marks the task complete.

**1.8 Schedule tasks in your own calendar**
- **Use:** **add-to-calendar-button-react**. It produces Google, Outlook, Apple, Yahoo and `.ics` without OAuth.
- **You write:**
  - A "Schedule…" menu item that opens a date and time picker (shadcn Calendar + time input).
  - It then shows the add-to-calendar options and fills in the task's title and link.
- **Done:** the event appears in Google Calendar and in Outlook with the right time zone.

**1.9 Delegate tasks over e-mail**
- **Use:**
  - A `mailto:` link built with `URLSearchParams`; the user's own mail app does the sending
  - A Gmail compose URL as a second option
- **You write:**
  - A "Delegate…" dialog: recipient email, an editable message prefilled with the task.
  - It sets `delegatedTo` and moves the task to the Delegate quadrant.
- **Done:** the mail app opens prefilled, and the task shows a "delegated to …" badge.

**1.10 Keyboard shortcuts and command palette**
- **Use:** **react-hotkeys-hook**, shadcn **Command** (cmdk) for `Ctrl/⌘+K`.
- **You write:**
  - A shortcut map in one file: `n` new task, `1`–`4` move the selected task, `j/k` or the arrow keys move the selection, `x` complete, `e` edit, `f` focus, `Del` delete, `?` help.
  - A `?` help dialog that is generated from that same map.
- **Done:** every core action works without a mouse, and the help dialog lists all shortcuts.

**1.11 Backup and sync across devices**
- **Use:**
  - Firestore sync (already there)
  - `Blob` + `URL.createObjectURL` for export
  - zod to validate imports
  - Firebase `deleteUser` + a batched delete
- **You write:**
  - Settings → Data: export as JSON, import from JSON (validated, merged by id), and "Delete account" at `/account/delete`.
  - A small sync indicator from `onSnapshot`'s `metadata.hasPendingWrites` / `fromCache`.
- **Done:**
  - Edits on a phone show up on a laptop within seconds.
  - An export → import round trip loses no data.

> **Milestone v1.0 (Free tier complete).** Run a Playwright end-to-end test of the main flow, then ask a few friends to use it.

### Phase 2: General tier

**2.1 Plans and upgrade UI**
- **Use:** a shadcn Dialog for the upgrade dialog, plus Firestore rules `get()` on `entitlements/{uid}`.
- **You write:**
  - `packages/shared/plans.ts`, which maps each feature to the lowest plan that includes it.
  - `useEntitlement(feature)`.
  - `<Gate feature="…" fallback={<UpgradeTeaser/>}>`.
  - An `entitlements/{uid}` listener.
  - Rules that reject premium-only fields on lower plans.
- **For now:** set your test user's plan by hand in the Firebase console.
- **"No ads":** there's nothing to build. Free users see a small "Upgrade" card instead of ads.
- **Done:** switching the plan in the console unlocks and locks features live.

**2.2 Dark mode**
- **Use:** shadcn Vite `ThemeProvider` (light, dark, system), with the dark tokens from step 0.4.
- **You write:** a theme switch in settings that saves to `users/{uid}.settings.theme`.
- **Done:** there's no flash of the wrong theme on load, and every screen passes contrast checks.

**2.3 Task details**
- **Use:**
  - shadcn **Sheet** or **Dialog**
  - react-hook-form + zod
  - **marked + DOMPurify** for the description preview
  - shadcn **Calendar** date picker
  - Temporal `PlainDate`
- **You write:**
  - A task detail panel: title, markdown description (edit and preview tabs), due date, and a notes thread (`notes` subcollection).
  - A due-date chip on cards, red when overdue.
- **Done:** details save and sync, markdown renders safely (a test with `<script>` input stays inert), and overdue tasks are highlighted.

**2.4 Task inbox and quick add**
- **Use:** **chrono-node** for dates in natural language ("tomorrow", "fri", "next week").
- **You write:**
  - An inbox panel or `/inbox` for tasks with `quadrant=null`.
  - A capture box that's always available (a global shortcut such as `i`).
  - Triage buttons and drag into quadrants.
  - A quick-add parser:
    - `#label` → labels
    - chrono dates → `dueDate`
    - `!1`–`!4` → quadrant
- **Done:** "Call Anna fri #work !2" creates a task due Friday, labelled "work", in Schedule.

**2.5 Unlimited history and search**
- **Use:**
  - Firestore cursor pagination (`startAfter`) + TanStack `useInfiniteQuery`
  - **fuse.js** for fuzzy search, also wired into the `⌘K` palette
- **You write:** a full history page with infinite scroll, filters (quadrant, label, date range) and a search box.
- **Done:** 500+ completed tasks scroll smoothly, and search finds tasks with typos.

**2.6 Quarterly goals beside the matrix**
- **Use:** shadcn Sheet/Collapsible, Temporal to work out the current quarter (`2026-Q4`).
- **You write:**
  - A goals panel for the current quarter: add, edit, complete, reorder.
  - Link tasks to a goal from the task details.
  - Progress = completed linked tasks / all linked tasks.
- **Done:** goals show next to the matrix, and their progress updates when linked tasks complete.

**2.7 Productivity dashboard**
- **Use:** **chart.js + react-chartjs-2** (Line, Bar, Doughnut), plus Firestore `increment()` for counters.
- **You write:**
  - Update `stats/{date}` on create, complete and focus.
  - An `/insights` page:
    - completions per day/week (trend)
    - completions by quadrant (breakdown)
    - created vs completed
    - focus minutes
    - current streak
    - share of time in "Do first" vs "Schedule"
- **Done:** the charts match the real data, and the page loads in about 30 small stats documents instead of re-reading all tasks.

> **Milestone v2.0 (General tier complete).**

### Phase 3: President tier

**3.1 Shared statuses and labels**
- **Use:** shadcn Popover + Command (multi-select), and a color-swatch picker from the shadcn registry.
- **You write:**
  - A manager for label and status create/rename/recolor/delete.
  - Default statuses: To do, Doing, Done.
  - A status and label picker that is reused on matrix cards, board cards and calendar events.
  - Filters by label.
- **Done:** renaming a label updates it everywhere at once.

**3.2 Board view (Kanban)**
- **Use:** the same **Kibo UI Kanban** component as the matrix, with columns = `statuses`.
- **You write:**
  - `/board` with an inbox column and status columns.
  - Collapsible columns.
  - Column reorder.
  - Cards that show quadrant, labels and due date.
  - Moving a card to a `done`-kind column completes the task.
- **Done:** drag between columns updates `statusId`/`boardRank`, and the matrix reflects it live.

**3.3 Goals view**
- **Use:** shadcn Card, Progress, Tabs (by quarter), and dnd-kit sortable.
- **You write:**
  - `/goals` with all quarters.
  - Goal cards with linked tasks, progress, status and labels.
  - Add a task to a goal from here.
  - Archive past quarters.
- **Done:** you can plan next quarter's goals and see past quarters' results.

**3.4 Calendar view**
- **Use:**
  - **@schedule-x/react** with the **month-grid**, **week** and **list** views (list = the chronological queue)
  - **@schedule-x/drag-and-drop** (free; doesn't work in the list and agenda views)
  - **@schedule-x/events-service**
- **You write:**
  - Map tasks that have a `dueDate` to all-day events, colored by quadrant or label.
  - On drop, update `dueDate`.
  - Click a date to quick-add a task due that day.
  - Click an event to open task details.
- **Done:** month, week and list views all show the same data, and dragging an event reschedules the task.

**3.5 Public REST API**
- **Use:**
  - A **Hono** app in `apps/api` deployed to **Vercel**
  - **@hono/zod-openapi**, reusing the shared schemas
  - **@scalar/hono-api-reference** for interactive docs
  - **firebase-admin** (service account key in Vercel env vars)
- **You write:**
  - **Auth:** "API tokens" in settings. The client sends its Firebase ID token to `POST /v1/tokens`. The server creates a random token, stores only its SHA-256 hash in `apiTokens/{hash}`, and shows the token once.
  - **Endpoints:**
    - `GET/POST /v1/tasks`
    - `PATCH/DELETE /v1/tasks/:id`
    - `POST /v1/tasks/:id/complete`
    - `GET /v1/goals`
    - `GET /v1/labels`
  - **Idempotency:** an `Idempotency-Key` header, so retried requests don't create duplicates.
  - **Plan check:** the token's user must be on the President plan.
- **Done:**
  - `curl` with a token creates a task that appears in the app live.
  - The docs page lists every endpoint.
  - A revoked token gets 401.

**3.6 MCP server (bring your own AI agent)**
- **Use:**
  - **mcp-handler** v2 mounted in the same Hono app at `/mcp` (it returns a standard web request handler; pass it `c.req.raw`)
  - **MCP Inspector** for testing
- **You write:**
  - MCP tools: `list_tasks`, `create_task`, `update_task`, `move_task`, `complete_task`, `list_goals`, `create_goal`, `list_labels`.
  - Each tool is a thin wrapper over the same service functions the REST API uses.
  - Auth with the same bearer API token.
- **Done:** Claude Code or Claude Desktop connects with `Authorization: Bearer …` and can say "move my overdue tasks to Do first".
- **Later (optional):** OAuth sign-in for MCP clients, like their `/oauth/consent` page. Use a hosted OAuth provider that supports MCP authorization instead of writing an OAuth server.

> **Milestone v3.0 (President tier complete).**

### Phase 4: Launch extras (only 4.2 is scheduled; the rest only if the human asks). ADHD-friendly batches H and I are specified in supervision/REVIEW.md

| Step | Use | You write |
|---|---|---|
| **4.1 Payments** | **Polar.sh** (merchant of record: handles global sales tax, which suits a solo student), **@polar-sh/hono** Checkout + Webhooks, Polar **sandbox** for testing | A pricing page, a checkout button, and a webhook that writes `entitlements/{uid}`. Moves you off Vercel Hobby (see §2). |
| **4.2 Installable app** | **vite-plugin-pwa** (manifest + offline service worker); later **Tauri** for a desktop app | Icons and an install prompt |
| **4.3 Languages** | i18next (already wired in step 0.4), chrono-node locales | Translation files |
| **4.4 Abuse protection** | **Firebase App Check** with reCAPTCHA (free) on Firestore and the API | Initialization only |
| **4.5 Monitoring** | Sentry free tier, **web-vitals**, Firebase Analytics **behind a consent banner** (decline by default) | Wiring |
| **4.6 Onboarding** | A sample matrix seeded on the first sign-in | The seed data |

---

## 7. Feature checklist → step

| Tier | Feature | Step |
|---|---|---|
| Standard | Eisenhower Matrix | 1.3, 1.4, 1.5 |
| Standard | Focus mode egg timer | 1.7 |
| Standard | Schedule tasks in your own calendar | 1.8 |
| Standard | Delegate tasks over e-mail | 1.9 |
| Standard | Up to 10 completed tasks per quadrant | 1.6 |
| Standard | Keyboard shortcuts | 1.10 |
| Standard | Backup and sync across devices | 1.2, 1.11 |
| General | No ads | 2.1 |
| General | Dark mode | 2.2 |
| General | Task inbox | 2.4 |
| General | Descriptions, notes, due dates | 2.3 |
| General | Unlimited completed history | 2.5 |
| General | Quarterly goals beside the matrix | 2.6 |
| General | Productivity dashboard | 2.7 |
| President | Goals view | 3.3 |
| President | Board view (Kanban) | 3.2 |
| President | Calendar view: month, week, chronological queue | 3.4 |
| President | Shared statuses and labels | 3.1 |
| President | MCP and API access | 3.5, 3.6 |

---

## 8. Throughout the project

- **Testing pyramid:**
  - Vitest for pure logic: rank math, quick-add parser, plan map, stats.
  - Rules tests for every collection.
  - One Playwright test per milestone covering the main flow.
- **Accessibility:** Radix primitives handle focus and ARIA. Keep the dnd-kit keyboard sensor on. Check every theme for contrast.
- **Performance:**
  - One page per lazy route.
  - Subscribe only to what's on screen.
  - Keep an eye on Firestore usage in the console during development (50K reads/day).
- **Security:**
  - Never trust the client for plan checks; the rules enforce them.
  - Sanitize markdown.
  - Store API tokens only as hashes.
  - Keep the service account key only in Vercel env vars.

## 9. Risks and open decisions

| Risk / decision | Default |
|---|---|
| Firestore free read limit | The persistent cache and stats counters keep a single user far below it. Revisit at about 100 daily users. |
| Vercel Hobby is non-commercial | Fine until you charge. Then use Blaze functions or Vercel Pro. Hono keeps the move cheap. |
| Apple sign-in | Skip. It needs a paid Apple Developer membership. |
| Server-sent delegation e-mails | Not needed (`mailto:`). If wanted later, Resend's free tier from the API. |
| Kibo UI is a copied-in component | You own its code after install. Treat it as a reviewed dependency. |

---

### Sources

- Live app: public sign-in page, bundle chunk names and CSP header of `app.eisenhower.me` (inspected 2026-12-18, no account)
- [Firebase pricing](https://firebase.google.com/pricing): Firestore Spark quotas; Cloud Functions need Blaze
- [Realtime Database limits](https://firebase.google.com/docs/database/usage/limits?hl=en) · [RTDB vs Firestore](https://firebase.google.com/docs/database/rtdb-vs-firestore.md.txt)
- [schedule-x views](https://schedule-x.dev/docs/calendar/views) · [schedule-x drag and drop](https://schedule-x.dev/docs/calendar/plugins/drag-and-drop) · [drag-to-create (licensed)](https://schedule-x.dev/docs/calendar/plugins/drag-to-create)
- [Kibo UI Kanban](https://kibo-ui.com/components/kanban)
- [mcp-handler](https://github.com/vercel/mcp-handler) · [Vercel MCP with Hono](https://vercel.com/docs/mcp/build/hono)
- [chrono-node README](https://unpkg.com/chrono-node@2.10.2/README.md)
- [Polar Hono adapter](https://polar.sh/docs/integrate/sdk/adapters/hono)
