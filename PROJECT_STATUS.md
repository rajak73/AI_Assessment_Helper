# Project Status

_Last updated: 2027-01-02_

## What this is

Guidance OS — a working, real (not mocked) multi-tenant SaaS implementation of the
AI-Powered Assignment Guidance Meeting Platform described in the original
requirements document (the BRD) and the enterprise design doc referenced in
project history. Neither document is in this repository; "BRD" references in
these docs point to it. Built as a single Next.js 16 application (App
Router) — modular monolith, not microservices (see `DECISIONS.md` for why).

## How to run it

```bash
npm install
npx prisma migrate dev
npm run dev        # http://localhost:3000
```

Requires a local PostgreSQL database. Connection string, and every optional
third-party key, live in `.env` (see `.env.example`). The app runs with no
paid keys: Claude, email and SMS fall back to a simulated mode, the join
page has no mic button and does not read answers aloud, and sessions are
chat only. The README's "Optional integrations" table has the details.

**Demo accounts** (password `demo1234` for the seeded ones):
- `priya@novabootcamp.dev` — mentor, tenant "Nova Bootcamp"
- `fatima@brightminds.dev` — institution_admin, tenant "Bright Minds Academy"
- Or sign up a brand-new organization at `/signup` — this is a real,
  self-serve, isolated-tenant flow, not a demo.

## What's real vs. simulated right now

| Capability | Status |
|---|---|
| Auth, RBAC, multi-tenant signup/isolation | ✅ Real |
| Session CRUD, roster CSV upload/validation | ✅ Real |
| Session scheduling + mentor overlap validation | ✅ Real |
| Assignment templates (save/reuse) | ✅ Real |
| AI Mentor Q&A (grounded, escalates when unsure) | ✅ Real Claude API, or deterministic simulated fallback |
| AI session outline / skill-gap / student evaluation | ✅ Real Claude API, or deterministic simulated fallback |
| Email/SMS invites + 24h/1h/5min reminders | ✅ Real (Resend/Twilio), or logged-simulated fallback. SMS only goes to students with a phone number; WhatsApp is not used |
| Session lifecycle automation (scheduled→live→completed) | ✅ Real, cron-driven, idempotent |
| Auto report generation on session completion | ✅ Real |
| Voice input/output (mic → STT → AI → TTS) | ✅ Real (Deepgram/ElevenLabs), or UI hidden fallback |
| Audio/video meeting room (LiveKit) | ❌ Not built. Only token issuance exists (`POST /api/sessions/[id]/room-token`); no page requests a token and there is no LiveKit client in the app. Sessions are chat only |
| Attendance | ⚠️ Join time is recorded when a student who opened a personal invite link clicks "Join now". Leave time and speaking time are not measured: for real sessions the student report shows no leave time and a speaking time of 0m 0s, and the evaluation is given 0 seconds (the seed data has sample values) |
| Recording, transcript generation | ❌ Not built (needs the audio/video room above) |
| Settings: escalation notify, recording consent/retention, data region, waiting room, low-turnout threshold | ⚠️ Saved and shown, but nothing uses them yet. The reminder toggles do work |
| Users beyond the first admin | ❌ No screen or API; see README "Accounts and roles" |
| Learning roadmap generator | ✅ Real Claude API, or deterministic simulated fallback (`/students/roadmap`) |
| Placement readiness scoring | ✅ Per student on the student report; the org-level view is not built (see `TASKS.md`) |
| Real-time code review during sessions | ❌ Not started |
| Multi-language support | ❌ Not started |
| LMS integration | ❌ Not started |
| Deployment documentation | ✅ `DEPLOYMENT.md` |

## Verification discipline

Every feature in this project was verified against the running app before
being marked done — `npx tsc --noEmit`, `npm run lint`, `npm run build`, and
a real curl/psql pass exercising the actual behavior (not just "it compiles").
Keep doing this for anything new, and run `npm test` as well. The unit tests
in `tests/` run in CI but cover pure helpers and some screen text only;
there are no API-route or database tests yet (see `TASKS.md`), so the
manual pass still matters.
