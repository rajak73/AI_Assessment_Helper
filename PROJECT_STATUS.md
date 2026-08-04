# Project Status

_Last updated: 2026-08-04_

## What this is

Guidance OS — a working, real (not mocked) multi-tenant SaaS implementation of the
AI-Powered Assignment Guidance Meeting Platform described in `BRD.md` (source
requirements) and the enterprise design doc referenced in project history.
Built as a single Next.js 16 application (App Router) — modular monolith, not
microservices (see `DECISIONS.md` for why).

## How to run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Requires a local PostgreSQL database. Connection string, and every optional
third-party key, live in `.env` (see that file's inline comments — every
external integration has a documented simulated fallback, so the app runs
completely end-to-end with zero paid keys).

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
| Email/SMS invites + 24h/1h/5min reminders | ✅ Real (Resend/Twilio), or logged-simulated fallback |
| Session lifecycle automation (scheduled→live→completed) | ✅ Real, cron-driven, idempotent |
| Auto report generation on session completion | ✅ Real |
| Voice input/output (mic → STT → AI → TTS) | ✅ Real (Deepgram/ElevenLabs), or UI hidden fallback |
| Real-time meeting room (LiveKit) | ⚠️ Architecture + token issuance built; not connected to a live LiveKit project yet |
| Live attendance / speaking-time capture | ❌ Depends on LiveKit connection above |
| Recording, transcript generation | ❌ Depends on LiveKit connection above |
| Learning roadmap generator | 🚧 In progress — see `TASKS.md` |
| Placement readiness scoring | 🚧 In progress — see `TASKS.md` |
| Real-time code review during sessions | ❌ Not started |
| Multi-language support | ❌ Not started |
| LMS integration | ❌ Not started |
| Deployment documentation | ❌ Not started |

## Verification discipline

Every feature in this project was verified against the running app before
being marked done — `npx tsc --noEmit`, `npm run lint`, `npm run build`, and
a real curl/psql pass exercising the actual behavior (not just "it compiles").
Keep doing this for anything new; see `DECISIONS.md` for why this matters
more than usual here (no test suite yet — see `TASKS.md`).
