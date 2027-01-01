# Guidance OS

[![CI](https://github.com/rajak73/AI_Assessment_Helper/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rajak73/AI_Assessment_Helper/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-database-4169E1?logo=postgresql&logoColor=white)
![AI](https://img.shields.io/badge/AI-Claude_API-D97757?logo=anthropic&logoColor=white)
![Realtime](https://img.shields.io/badge/Realtime-LiveKit-FF6352?logo=webrtc&logoColor=white)
[![CodeQL](https://github.com/rajak73/AI_Assessment_Helper/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/rajak73/AI_Assessment_Helper/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/rajak73/AI_Assessment_Helper/badge)](https://securityscorecards.dev/viewer/?uri=github.com/rajak73/AI_Assessment_Helper)

📐 **Architecture:** see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for diagrams, the data model and key design decisions.

**AI-Powered Assignment Guidance Meeting Platform** — mentors describe an
assignment and a job description once; the platform schedules the session
and invites students. During the session an AI Mentor answers students'
questions in a chat, grounded in the assignment material, and flags the ones
it can't answer for the mentor. When the session ends, the app scores
participation and writes the report.

A working multi-tenant app, not a prototype: PostgreSQL database,
authentication and tenant isolation, and the Claude API for the AI Mentor.
Sessions are chat only; there is no audio/video room yet. See
[Optional integrations](#optional-integrations) for what each external
service does with and without its keys.

See **`PROJECT_STATUS.md`** for what's real vs. simulated right now,
**`TASKS.md`** for what's left, **`DECISIONS.md`** for why the architecture
looks the way it does, and **`CHANGELOG.md`** for the build history.

## Quick start

```bash
npm install
cp .env.example .env      # then fill in DATABASE_URL and AUTH_SECRET at minimum
npx prisma migrate dev
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign up a new
organization at `/signup`, or seed demo data:

```bash
npx tsx prisma/seed.ts
```

Demo logins after seeding (password `demo1234`):
- `priya@novabootcamp.dev` — mentor, tenant "Nova Bootcamp"
- `fatima@brightminds.dev` — institution admin, tenant "Bright Minds Academy"

## Optional integrations

Only `DATABASE_URL` and `AUTH_SECRET` are needed to run the app locally
(`DEPLOYMENT.md` lists what production needs). Each integration below is
switched on by its keys in `.env` (see `.env.example`). Without them:

| Integration | Keys | Without the keys |
|---|---|---|
| Claude (AI Mentor answers, session outline, evaluation, skill gap, roadmap) | `ANTHROPIC_API_KEY` | Deterministic simulated versions run instead: answers are built from keywords in the assignment and JD text (no match means the question is escalated), and the outline, evaluation, skill gap and roadmap come from fixed rules. |
| Resend (email) | `RESEND_API_KEY` | Nothing is sent. Each invite and reminder is printed to the server log and saved in `NotificationLog` with status `simulated`. |
| Twilio (SMS) | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | Same as email, for students with a phone number. |
| Deepgram (speech-to-text) | `DEEPGRAM_API_KEY` | No simulated mode. The join page hides the mic button and `POST /api/voice/transcribe` returns 503. |
| ElevenLabs (text-to-speech) | `ELEVENLABS_API_KEY` | No simulated mode. Answers are not read aloud and `POST /api/voice/speak` returns 503. |
| LiveKit | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | `POST /api/sessions/[id]/room-token` returns `{ "configured": false }`. With the keys it returns a token, but no page asks for one and the app has no LiveKit client, so there is no audio/video room either way. |

Notifications go out by email, and by SMS to students with a phone number.
WhatsApp is not used: `src/lib/notifications.ts` has a WhatsApp branch in
`sendSms`, but its only caller passes `false`.

## Accounts and roles

- `/signup` creates an organization and its first user, with the role
  `institution_admin`.
- There is no screen or API to add more users to an organization. The demo
  mentors come from `prisma/seed.ts`. For a real organization, insert `User`
  rows in the database: the email in lower case (sign-in lower-cases what is
  typed) and a bcrypt hash in `passwordHash`, for example from
  `node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" 'the-password'`.
- `platform_admin` is accepted by the code (`src/lib/roles.ts`,
  `src/auth.config.ts`) but nothing creates it. To get one, set `User.role`
  to `platform_admin` in the database. It has the same access as
  `institution_admin`, inside its own organization only. It is not listed in
  the Admin Console mentor table.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate Next.js route types, then `tsc --noEmit` |
| `npm test` | Unit tests (Node's built-in test runner via `tsx`, files in `tests/`) |

`npm install` runs `prisma generate` automatically (`postinstall`), because
the Prisma client is generated into `src/generated/prisma`, which is not
committed. CI (`.github/workflows/ci.yml`) runs install, lint, typecheck,
tests and build on every push and pull request.

## Security notes

- Page routes are protected by `src/proxy.ts`; **API routes are not** — every
  route handler must call `auth()` (or `requireJoinAccess` for student
  endpoints) itself.
- Students have no accounts. The paid AI/voice endpoints
  (`/api/sessions/[id]/chat`, `/api/voice/speak`, `/api/voice/transcribe`)
  only answer callers who send the meeting code from their join link in the
  `x-room-id` header (or signed-in staff), are rate limited per instance
  (see `src/lib/rate-limit.ts`; use a shared store such as Redis for
  multi-instance deployments), and cap request sizes.
- `/api/cron/reminders` refuses to run in production unless `CRON_SECRET`
  is set.
- Organization settings can only be changed by institution/platform admins.

## Tech stack

Next.js 16 (App Router, TypeScript) · PostgreSQL + Prisma 7 · NextAuth v5
· Tailwind CSS v4 · Anthropic Claude · Deepgram + ElevenLabs · Resend +
Twilio · LiveKit server SDK (token issuance only)

## Project structure

```
src/
  app/              routes — (mentor)/ group for the mentor/admin shell,
                    join/ + students/ for public/student-facing pages,
                    api/ for route handlers
  lib/              domain logic — ai-mentor.ts, voice.ts, notifications.ts,
                    reminders.ts, session-lifecycle.ts, data.ts, livekit.ts,
                    placement-readiness.ts
  components/       shared UI + per-area components
  auth.ts / auth.config.ts / proxy.ts   authentication (split for Edge
                    runtime compatibility — see DECISIONS.md)
prisma/             schema, migrations, seed script
scripts/            reminder-worker.ts — local stand-in for a deployed cron
```

## Deploying

See `DEPLOYMENT.md`.

## Documentation index

| File | What it's for |
|---|---|
| `PROJECT_STATUS.md` | Current state — what's real, what's simulated, how to run it |
| `TASKS.md` | Live punch list |
| `CHANGELOG.md` | What shipped, in order, with what was verified |
| `DECISIONS.md` | Architecture decisions and why |
| `ROADMAP.md` | Phased plan from here |
| `DEPLOYMENT.md` | How to actually ship this |
