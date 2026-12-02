# Cronos

**Your life in seasons.** Cronos is a personal life tracker for the days, weeks, months and years you actually live. Record disciplines (habits), to-dos, period names and reflections; see your progress on clock-dial dashboards and watch a running estimate of the time you have left.

The web app is available in **English (Gregorian)** and **Persian / فارسی (Jalali, RTL)**. A companion Telegram bot shares the same database, so habits and tasks checked in chat show up on the web.

> ⚠️ **Personal app, not a hosted service.** Cronos is designed for one private deployment per user. It has no admin panel or multi-tenant UI; every row is scoped to an HTTP-only session cookie (`CRONOS_USER`). Do not expose an unprotected instance to the public internet.

## Features

- **Life dashboard** — remaining time, life weeks/months/days, and a browsable year grid.
- **Four period views** — day, week, month and year, each with the same header/card rhythm.
- **Disciplines** — daily, selected-weekdays, or _N times per week_, optionally anchored to a year, month or week. Anchored disciplines are inherited by the periods inside them.
- **Tasks** — scoped to a day, week, month or year; period tasks can be marked on individual days.
- **Reflections & names** — free-form notes per period and custom names for weeks, months and years.
- **Calendars** — English uses Gregorian months and Monday-based weeks; Persian uses Jalali months and Saturday-based weeks. Day-level data is shared; period-level anchors follow the active calendar.
- **Telegram** — `/today`, `/todos`, `/add`, `/check`, `/link`, `/lang`; signed links connect a chat to a web account.
- **Accessibility & motion** — keyboard-friendly controls, reduced-motion fallbacks, RTL layout and localized number/date formatting.

## Tech stack

| Layer     | Choices                                             |
| --------- | --------------------------------------------------- |
| Framework | Next.js 16 (App Router, React 19, Cache Components) |
| Language  | TypeScript                                          |
| Styling   | Tailwind CSS 4, shadcn/ui, Base UI, Motion          |
| i18n      | next-intl with cookie-based locale (no URL prefix)  |
| Data      | PostgreSQL + Prisma 7 with `@prisma/adapter-pg`     |
| Bot       | grammY (separate repo, `../cronos-bot`)             |

## Prerequisites

- **Node.js 22+** and npm
- **PostgreSQL 14+** (a local database named `chronos` is the default)
- Optionally a Telegram bot token from [@BotFather](https://t.me/BotFather)

## Quick start

```bash
git clone <your-fork-url> Cronos
cd Cronos
npm install
cp .env.example .env        # Windows: Copy-Item .env.example .env
```

Edit `.env`:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/chronos?schema=public"
# Same token as the Telegram bot; leave empty to disable Telegram features.
TELEGRAM_BOT_TOKEN=
```

Then:

```bash
npx prisma migrate deploy   # applies the baseline migration to a fresh database
npm run dev
```

Open <http://localhost:3000>. The first visit mints an `httpOnly` identity cookie; complete onboarding with your name, birth date and expected lifespan. All subsequent queries are scoped to that profile — client-supplied user IDs are never trusted.

### Resetting to a clean database

```bash
npx prisma migrate reset --force
```

This **drops every table and all data** in the configured database, then applies the single baseline migration in `prisma/migrations/`. Use it only on a development database.

## Environment variables

| Variable             | Required | Purpose                                                                                   |
| -------------------- | -------- | ----------------------------------------------------------------------------------------- |
| `DATABASE_URL`       | yes      | PostgreSQL connection string, including `?schema=public`.                                 |
| `TELEGRAM_BOT_TOKEN` | no       | Signs `/link` URLs and verifies Telegram Mini App `initData`. Must match the bot's token. |

The active language is stored in the `CRONOS_LOCALE` cookie, not in the database. `Profile.locale` is used by the Telegram bot only.

## Telegram bot

The bot lives one level up, in [`../cronos-bot`](../cronos-bot), and shares this database.

```bash
cd ../cronos-bot
npm install
cp .env.example .env
# Set TELEGRAM_BOT_TOKEN (same value as the web app), DATABASE_URL and WEB_APP_URL
npm run dev
```

`/start` prints a welcome message, `/link` sends a signed, 15-minute connection link, and `/lang` switches the bot between English and Persian.

**Local development note:** Telegram rejects `http://localhost:...` in inline keyboard buttons. With a localhost `WEB_APP_URL` the bot sends links as plain message text instead; copy them into your browser while signed in. For the real “Open” Mini App button, set `WEB_APP_URL` to a public **https** URL (for example an HTTPS tunnel) — Telegram requires HTTPS for `web_app` buttons.

## Scripts

```bash
npm run dev          # development server
npm run build        # production build
npm start            # production server (after build)
npm run lint         # Biome check
npm run format       # Biome fix
npm run typecheck    # TypeScript
npm run i18n:check   # en/fa message-key parity
npm run db:migrate   # prisma migrate deploy
npm run db:generate  # regenerate the Prisma client
```

## Project layout

```text
src/
  actions/       Server Actions (disciplines, todos, notes, locale, profile…)
  app/           Routes: dashboard, day/week/month/year, settings, /link, API
  components/    Navigation, dials, cards, forms and shadcn/ui primitives
  generated/     Generated Prisma client (do not edit)
  i18n/          Locale config, request setup and date/number formatters
  lib/           Domain logic, date/calendar helpers, DB access, sessions
  messages/      en.json / fa.json
prisma/
  schema.prisma  Current data model (the baseline migration is generated from it)
  migrations/    20261130000000_init — the single starting-point migration
```

## Data model

`Profile` is the user, reached from a web session token, a Telegram id, or both (one profile may have both). `Discipline`, `Todo`, `Note` and `PeriodMeta` carry `userId` with cascade delete; `DisciplineLog` and `TodoLog` are scoped through their parent row.

Period anchors are stored as local ISO day strings (`YYYY-MM-DD`). Year, month and week anchors are computed in the _active_ calendar, so those rows surface only in the calendar where they were created; day-level tasks and completion logs use the absolute ISO date and are shared between languages. See `prisma/schema.prisma` for field-level documentation.

## Localization

`en` and `fa` message keys are checked for parity by `npm run i18n:check`. Persian dates are formatted with `Intl`'s Persian calendar; Jalali↔Gregorian conversion and Saturday-based week helpers live in `src/lib/dates.ts`. Locale-specific URL parameters (`/month/1405/9` versus `/month/2026/11`) are rewritten when the language changes so the same real period stays selected.

## Deployment

1. Deploy the web app and bot, then run migrations against the shared database.
2. Set `DATABASE_URL`; set `TELEGRAM_BOT_TOKEN` only if the bot is deployed too.
3. Use HTTPS in front of the app if you want Telegram Mini App links to work.
4. Back up the database — it holds all user data. Cronos does not include an export tool.

### Database migrations

The web app runs `prisma generate && prisma migrate deploy && next build` on
Vercel via `vercel.json`, so migrations are applied automatically on every
production deploy. Local builds use `npm run build` (`next build`).

**Set `DIRECT_URL` on Vercel to Neon's non-pooled connection string.**
App queries use `DATABASE_URL` (Neon's pooler), but migrations need a direct
connection — the pooler can time out from a build environment (`P1002`). If
`DIRECT_URL` is unset, `prisma.config.ts` strips `-pooler` from `DATABASE_URL`
as a fallback, but an explicit value is recommended.

If a previous deploy was interrupted, Prisma's migration advisory lock can be
left held and the next deploy will time out acquiring it. Clear it once from a
machine that can reach the database:

```sql
SELECT pg_terminate_backend(pid)
FROM pg_locks
WHERE locktype = 'advisory' AND granted AND objid = 72707369;
```

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a feature branch.
2. Keep `en.json` and `fa.json` in sync when adding messages.
3. Run `npm run lint`, `npm run typecheck`, `npm run i18n:check` and `npm run build` before opening a PR.
4. Do not edit files under `src/generated/`; change `prisma/schema.prisma` and regenerate instead.

## License

[MIT](LICENSE) — see [LICENSE](LICENSE) for the full text.
