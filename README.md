# Bapdo

Personal, mobile-first dashboard to track weight and nutrition during a lean bulk.
Companion to Jangdo (workout tracking). The name comes from 밥 (bap), "meal" in Korean, and rhymes with Jangdo.
Next.js (App Router) on Vercel, Supabase Postgres, Recharts, Tailwind. UI in French.

- Single page: daily entry first (week strip, weight ruler, calorie ring), then weekly
  average weight and calories, current week nutrition, weekly weight chart with the target
  pace band, recommendation, last 4 weeks, AI report and settings.
- Same art direction as Maru (ex-Jangdo): tokens are at the top of `app/globals.css`.
- Data comes from an iOS Shortcut reading Apple Health every night
  ([docs/ios-shortcut.md](docs/ios-shortcut.md)), and/or from the manual entry at the top of the page.
- Weekly report for an AI assistant (copy / share from the dashboard, or
  `GET /api/export` from a Monday Shortcut) to decide calorie adjustments together.
- Protected by a single password (`APP_PASSWORD`, cookie session). The ingest API uses a
  bearer token (`INGEST_TOKEN`).

## Project layout

```
app/
  page.tsx               the dashboard (server component)
  actions.ts             server actions: login, logout, saveEntry, updateSettings
  login/                 password screen
  api/ingest/route.ts    POST endpoint for the iOS Shortcut
  api/export/route.ts    GET weekly report (Markdown) for the AI
components/              UI sections (daily entry, tiles, nutrition, chart, table, forms)
lib/
  metrics.ts             pure business rules (weekly aggregation, recommendation, chart data)
  report.ts              weekly Markdown report for the AI
  entry-input.ts         validation of a partial daily entry (API + form)
  dates.ts / format.ts   date helpers, French formatting
  auth.ts                password / session cookie / bearer token checks
  db.ts                  Supabase queries (+ in-memory demo store in dev)
proxy.ts                 redirects to /login without a valid session
supabase/migrations/     schema + seed
```

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Without `SUPABASE_URL`, development uses an **in-memory demo store** (seeded with the
weekly history and a few days of sample data) so you can try the UI right away. You
still need `APP_PASSWORD` and `INGEST_TOKEN` in `.env.local`.

Tests (business rules and input validation):

```bash
npm test
```

## Supabase

1. Create a project on [supabase.com](https://supabase.com).
2. SQL Editor → paste and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
   It creates `daily_entries`, `settings` (single row, defaults 2400 kcal / 105 g P /
   80 g F / 315 g C / 300 kcal tolerance) and `weekly_history` with your pre-app weeks.
   (With the Supabase CLI: `supabase link` then `supabase db push`.)
3. Project Settings → API keys: copy the project URL and a **secret key**
   (`sb_secret_…`, or the legacy `service_role` key) into `SUPABASE_URL` /
   `SUPABASE_SECRET_KEY`.

Row Level Security is enabled with no policies: the public key can't read anything.
The app only queries Supabase from the server with the secret key.

## Deploy on Vercel

1. Push this folder to a GitHub repository.
2. [vercel.com/new](https://vercel.com/new) → import the repository (framework is detected).
3. Settings → Environment Variables, add for *Production* (and *Preview* if you use it):
   - `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
   - `APP_PASSWORD` (a long passphrase: it's the only lock on the dashboard)
   - `INGEST_TOKEN` (`openssl rand -hex 32`)
   - `APP_TIMEZONE` = `Europe/Paris`
4. Deploy. Open the URL on your iPhone, log in, then *Share → Add to Home Screen*.
5. Build the Shortcut: [docs/ios-shortcut.md](docs/ios-shortcut.md).

Changing `APP_PASSWORD` logs out every device (the session cookie is derived from it).

## Business rules

Weeks run Monday → Sunday, in `APP_TIMEZONE`. All rules live in `lib/metrics.ts`.

- **Weekly average weight**: mean of the week's weigh-ins (missing days ignored),
  shown with the count, e.g. "5/7 pesées". Weeks without weigh-ins fall back to
  `weekly_history`.
- **Weekly delta**: this week's average − the previous calendar week's average
  (empty if either is missing).
- **Calorie gap**: `sum(kcal) − target_kcal × days logged`. The current week also shows
  what's left to reach `target_kcal × 7` by Sunday and the daily amount for the
  remaining unlogged days (today included until it's logged).
- **Tracked week**: at least 4 days with kcal. Other weeks are ignored by the rules.
- **Recommendation**, computed on *completed* weeks only (the current week is still moving):
  1. The last 2 weeks both tracked with a gain > +0.30 kg → "Baisse de 100 kcal".
  2. Fewer than 3 tracked weeks → "On garde la cible", with a note "Il faut 3 semaines
     trackées pour ajuster (n/3)".
  3. Mean gain of the last 3 tracked weeks < +0.10 kg and mean gap ≥ −tolerance →
     "Ajoute 100 kcal à la cible". Eating *above* target without gaining also counts as
     "within tolerance": the target is simply too low.
  4. Same gain but mean gap < −tolerance (under-eating) →
     "Le problème, c'est l'apport : mange ta cible avant de la monter".
  5. Otherwise → "On garde la cible". Target pace: +0.10 to +0.15 kg/week.
- **Chart band**: starts on 2026-08-30 from the average of the week ending that day
  (53.86 kg) and widens at +0.10 / +0.15 kg per week.

Weeks from `weekly_history` have no kcal data, so they are never "tracked": the
recommendation needs 3 weeks logged in the app.

## Ingest API

```
POST /api/ingest
Authorization: Bearer <INGEST_TOKEN>
Content-Type: application/json

{ "date": "2026-11-22", "weight_kg": 54.4, "kcal": 2410, "protein_g": 108,
  "fat_g": 78, "carbs_g": 320, "steps": 9120 }
```

Upsert on `date`; only the fields provided are written. Empty strings, `null` and `0`
count as "not provided" (an iOS Shortcut reports 0 when Health has no data, which must
not erase a manual entry). Decimal commas are accepted. Responses: `200 {ok, saved}`,
`400 {error}`, `401`.

## Weekly report for the AI

```
GET /api/export?week=YYYY-MM-DD
Authorization: Bearer <INGEST_TOKEN>      (or the dashboard session cookie)
```

Returns `text/markdown`: the week's summary (average weight, weigh-ins, delta, position
against the target pace band, kcal, gap, macros, steps, tracked or not, the dashboard's
own recommendation), a day-by-day table, the last 6 weeks, your current targets, and
instructions asking the AI for a new target in a fixed format
(`Nouvelle cible : X kcal · P X g · L X g · G X g`). `week` is any date of the week;
without it: the current week on Sunday, otherwise the last completed week. `404` if the
week has no data.

The same report is available in the dashboard (*Bilan hebdo pour l'IA*, last 4 weeks)
with *Partager* (iOS share sheet) and *Copier*. Setting up the Monday automation:
[docs/ios-shortcut.md](docs/ios-shortcut.md#3-weekly-report-for-your-ai-monday-morning).

Settings aren't versioned: gaps of past weeks are computed against the **current**
target. Export a week before changing the target if you want its exact gap.
