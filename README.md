# Eisenhower

A task planner built on the urgent/important matrix.

Live: https://eisenhower-planning.web.app (installable on Android, iPhone and desktop)

![Matrix on desktop](docs/screenshots/matrix-desktop.png)

<p>
  <img src="docs/screenshots/matrix-phone.png" alt="Matrix on a phone" width="260">
  &nbsp;
  <img src="docs/screenshots/settings.png" alt="Settings" width="520">
</p>

## Features

- Four quadrants (Do first, Schedule, Delegate, Don't do) with drag and drop
- Now view: one task at a time, with focus / done / not now
- Quick capture with `c` or the `+` button on phones; "tomorrow" etc. set the due date
- Pick 3 tasks for today (`t`)
- Steps inside a task, shown as `2/5` on the row
- Focus timer, countdown or count-up
- Reminders via push notifications (checked every 10 minutes)
- Board, Goals and Calendar views, labels and statuses, history, insights, backup/restore
- REST API and MCP server with personal tokens

Shortcuts: `c` capture, `t` today, `i` inbox, `x` complete, `Ctrl+K` search, `?` all shortcuts.

## Plans

|                                                                         | Free | General | President |
| ----------------------------------------------------------------------- | :--: | :-----: | :-------: |
| Matrix, Now, capture, Pick 3, focus timer, reminders                    |  ✓   |    ✓    |     ✓     |
| Dark mode, task details and steps, Inbox, goals, insights, full history |      |    ✓    |     ✓     |
| Board, Goals view, Calendar, labels and statuses, API and MCP           |      |         |     ✓     |

Users with a verified email can switch plans in Settings. Guest plans are set in the Firebase console.

## Stack

- `apps/web`: React 19, Vite, TypeScript, Tailwind v4, shadcn/ui, TanStack Query, Schedule-X, Kibo UI, vite-plugin-pwa
- `apps/api`: Hono, OpenAPI (`/docs`), MCP, reminders cron; deployed on Vercel
- `packages/shared`: zod schemas and plan rules
- Firebase Auth + Firestore (`firestore.rules`, tested in `firestore.rules.test.ts`)

## Development

Requires Node 24, pnpm, the Firebase CLI and Java 21+ (for the emulators).

```powershell
pnpm install
```

```powershell
Copy-Item apps/web/.env.example apps/web/.env.local
```

Add your Firebase web config to `apps/web/.env.local`, then:

```powershell
pnpm dev
```

```powershell
pnpm typecheck; pnpm lint; pnpm test
```

```powershell
pnpm test:rules
```

## Deployment

- Web: GitHub Actions deploys to Firebase Hosting on merge to `main`, with a preview channel per pull request.
- API: Vercel project `eisenhower-api`; needs `FIREBASE_SERVICE_ACCOUNT_JSON`, `ALLOWED_ORIGIN` and `CRON_SECRET`.
- Reminders: a scheduled GitHub Action calls the API every 10 minutes.

## License

Personal, non-commercial project. The look is inspired by [eisenhower.me](https://eisenhower.me); not affiliated.
