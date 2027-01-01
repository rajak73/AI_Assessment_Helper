# Deployment Guide

This app is a standard Next.js 16 (App Router) application with a
PostgreSQL database. Any host that runs Next.js and gives you a Postgres
connection string works. Below is the recommended path (Vercel + a hosted
Postgres provider) since it needs the least configuration.

## 1. Prerequisites

- Node.js 20+
- A PostgreSQL database reachable from your host (local Postgres works for
  development only — you need a hosted one for production). Free options:
  [Neon](https://neon.tech), [Supabase](https://supabase.com),
  [Vercel Postgres](https://vercel.com/storage/postgres).

## 2. Environment variables

Copy `.env.example` → `.env` (locally) or set the same keys in your host's
environment variable settings (production). Only `DATABASE_URL`,
`AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` are required — every third-party
integration is optional. Without keys, Claude, email and SMS run in a
simulated mode, the join page has no mic button and does not read answers
aloud, and LiveKit only reports that it is not configured (there are no
audio/video rooms with or without keys). The README's "Optional integrations" table has the details. Add real
keys for whichever ones you want live.

Generate `AUTH_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## 3. Database setup

```bash
npx prisma migrate deploy   # applies every migration in prisma/migrations, non-interactive, production-safe
npx prisma generate         # regenerates the client (also runs automatically via postinstall in most hosts)
```

Do **not** use `prisma migrate dev` in production — it's an interactive
development command. `migrate deploy` is the correct one for CI/CD and
hosting platforms.

Optional: seed demo data (`npx tsx prisma/seed.ts`) if you want the two
demo tenants (Nova Bootcamp / Bright Minds Academy) for a sales demo. Skip
this for a real production deploy — real customers should sign up via
`/signup` instead.

## 4. Deploying to Vercel

1. Push this repo to GitHub (see below).
2. Import the repo in Vercel.
3. Set the environment variables from step 2 in the Vercel project settings.
4. Vercel auto-detects Next.js — build command `next build`, no changes
   needed to `package.json` scripts.
5. Add a **Postgres integration** (or paste an external `DATABASE_URL`),
   then run `npx prisma migrate deploy` once against that database — either
   via Vercel's deploy hooks, or manually from your machine pointed at the
   production `DATABASE_URL`.

## 5. Scheduled jobs (reminders + session lifecycle)

`GET /api/cron/reminders` needs to be hit periodically (every 1–5 minutes)
to send due reminders and advance sessions through
scheduled → live → completed. Options:

- **Vercel Cron** — add to `vercel.json`:
  ```json
  {
    "crons": [{ "path": "/api/cron/reminders", "schedule": "*/5 * * * *" }]
  }
  ```
- **GitHub Actions** — a scheduled workflow that curls the endpoint.
- **Any external cron** (cron-job.org, etc.) pointed at your deployed URL.

Set `CRON_SECRET` in production and configure whichever scheduler you use
to send `Authorization: Bearer <CRON_SECRET>`. In production the endpoint
answers `503` to every call while `CRON_SECRET` is unset (it fails closed),
so reminders and the session lifecycle won't run until you set it.

## 6. Post-deploy checklist

- [ ] Visit `/signup` and create your first real organization — confirms
      DB connectivity end-to-end.
- [ ] Hit `GET /api/voice/status` — shows which of Claude (`llm`),
      Deepgram (`stt`), ElevenLabs (`tts`) and LiveKit (`liveKit`) have keys
      set in this environment.
- [ ] Confirm the cron job is actually firing (check `NotificationLog` rows
      appear over time, or watch server logs).
- [ ] If using voice or notifications, send one real test invite and
      confirm delivery before pointing real users at it.

## Known gaps to be aware of before a real production launch

See `TASKS.md` for the live list. The most relevant for deployment
specifically:
- The automated tests cover pure business rules and some screen text only
  (`npm test`); API-route integration tests against a real database are
  still to do (see `TASKS.md`).
- No audio/video meeting rooms: LiveKit token issuance exists, but no page
  uses it, so LiveKit keys alone don't add rooms. Recording, transcripts,
  leave time and speaking time depend on rooms being built.
