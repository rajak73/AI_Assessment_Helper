# Changelog

Chronological record of what shipped, grouped by build session. Each entry
was verified (typecheck/lint/build + real runtime test) before being logged
here — see `PROJECT_STATUS.md` for "verification discipline."

## Per-session reports, mentor replies for students, saved AI Mentor tone

- `/sessions/report?id=<sessionId>` opens the report of that completed
  session, with the same tenant and status checks as before. Without `id`
  the page still shows the newest completed session. The dashboard's
  "Report →" links now open each session's own report.
- Mentor replies to escalated questions now reach the student. The chat
  route returns the new escalation's id to the student who asked, and
  `/join` polls `POST /api/sessions/[id]/escalations/replies` every 15
  seconds while it has unanswered escalations. The route needs the
  session's meeting code and returns only escalations of that session whose
  ids were sent (`lib/escalation-replies.ts`).
- The wizard's tone choice is saved in `Session.tone` (migration
  `20261231000429_add_session_tone`) when the session is approved, shown
  on the session report, and put into the AI Mentor's Q&A prompt when the
  Claude API is configured. The simulated mentor ignores it.
- `dotenv` is a direct dev dependency now; it was only installed through
  Prisma.

## Learning Roadmap, Placement Readiness, governance docs

- Added `lib/placement-readiness.ts` — deterministic weighted score
  (skill-match + participation + communication/engagement adjustments),
  surfaced on the student report.
- Added Learning Roadmap Generator agent (`generateLearningRoadmap` in
  `lib/ai-mentor.ts`) + `/students/roadmap` page — wires up the "View your
  learning roadmap" button that previously did nothing.
- **Bug fixed**: `getStudentReportForCompletedSession` resolved "the
  tenant's most recent completed session" instead of a session the specific
  student was actually part of. Once a tenant had more than one completed
  session, a student's own report page could silently 404 as "no report
  available" even though their real report existed under an older session.
  Found via manual regression testing while verifying the two features
  above — now queries directly for a `SessionStudent` row belonging to that
  student. Also made `/students/report` accept `?email=` for consistency
  with the new roadmap page instead of only ever showing the hardcoded demo
  student.
- Added `PROJECT_STATUS.md`, `TASKS.md`, `CHANGELOG.md`, `DECISIONS.md`,
  `ROADMAP.md` at repo root.

## Multi-organization onboarding + tenant-isolation hardening

- Added `/signup` — self-serve organization registration (creates Tenant +
  first institution_admin User + default TenantSettings). This is what
  makes the platform actually multi-tenant in product, not just in schema.
- **Bug fixed**: `/join` resolved "whichever session happens to be live"
  globally across every tenant, instead of the specific session a student
  was invited to. Now resolves by the session's unique `meetingRoomId` via
  `?room=` query param (which invite links already carried). Added
  `meetingRoomId` unique DB constraint to make this safe.
- Removed the now-orphaned, cross-tenant-unsafe `/api/mentor/live-session`
  endpoint that the above replaced.
- **Bug fixed**: new-mentor session wizard showed Nova Bootcamp's example
  assignment content prefilled, as if it were the new org's own draft.
  Fields now start empty with placeholder text.
- Audited all 18 API routes for auth + tenant-scoping correctness.

## Punch-list closure: scheduling, lifecycle, templates

- **Bug fixed**: the session wizard's Schedule step (date/time/duration)
  was fully uncontrolled — whatever a mentor picked was never sent to the
  backend; sessions silently kept their default schedule.
- Added `PATCH /api/sessions/[id]` with mentor session-overlap validation
  (a mentor can't schedule two sessions that overlap).
- Built session lifecycle automation (`lib/session-lifecycle.ts`):
  scheduled → live → completed transitions driven purely by time, running
  via `/api/cron/reminders` (shared with the reminder scheduler) or
  `scripts/reminder-worker.ts` locally.
- Auto report generation on session completion — Student Evaluator agent
  scores joined students from real signals (questions asked, speaking
  time); Report Generator agent computes session-level stats and AI-derived
  key topics. Idempotent.
- Wired `AssignmentTemplate` (previously defined in schema but never used
  anywhere) into the wizard: save-as-template checkbox, pick-from-template
  dropdown.

## Notifications module

- `lib/notifications.ts` — Resend (email) + Twilio (SMS/WhatsApp), real or
  simulated-and-logged depending on env vars.
- `NotificationLog` table — full send audit trail, unique-constrained per
  (session, student, type, channel) to prevent duplicate sends.
- Automatic invites on roster upload.
- Reminder scheduler (`lib/reminders.ts`) — exact 24h/1h/5min cadence from
  the original spec, respects the toggles on the Settings page, idempotent.
- `GET /api/cron/reminders` — the endpoint an external scheduler hits.

## Real-time voice + LiveKit architecture

- `lib/livekit.ts` — room access token issuance (pure JWT signing, works
  the moment `LIVEKIT_URL`/keys are set).
- `lib/voice.ts` — Deepgram STT + ElevenLabs TTS, real or gracefully
  "not configured" depending on env vars.
- `/join` page: mic button records a question → transcribed → sent through
  the existing AI Mentor chat flow → answer is spoken back.
- Live pipeline status indicators (LLM / STT / TTS / A-V room) on both the
  student join page and the mentor's Live Session Monitor.

## AI Mentor integration

- `lib/ai-mentor.ts` — real Anthropic Claude API calls with a deterministic
  simulated fallback for every function, established as the pattern reused
  by every later integration.
- Grounded Q&A with escalation: the AI Mentor answers only from the
  session's Assignment/JD text, and creates a real `Escalation` DB row
  (visible to the mentor in Live Session Monitor) instead of guessing when
  it isn't confident.
- AI-generated session outline (wizard's "AI Preview" step) replacing
  static placeholder text.
- AI-generated skill-gap analysis + suggestions on the student report.

## Auth + multi-tenancy foundation

- NextAuth v5 (Credentials provider, JWT sessions), bcrypt password hashing.
- `Tenant`/`User` roles (mentor / institution_admin / platform_admin), RBAC
  enforced in `proxy.ts` (route guard) and per-API-route.
- Every data-access function in `lib/data.ts` scoped by session-derived
  `tenantId` — replaced the earlier hardcoded single-tenant lookups.
- Seeded two demo tenants (Nova Bootcamp, Bright Minds Academy) to prove
  isolation during development.

## Database + core API foundation

- Prisma schema modeling the full domain: Tenant, User, Student,
  AssignmentTemplate, Session, SessionStudent, Escalation, SessionReport,
  TenantSettings, NotificationLog.
- Local PostgreSQL, migrations tracked in `prisma/migrations/`.
- Core CRUD API routes (sessions, roster CSV upload with validation,
  approve flow) replacing the initial mock-data-only UI.

## UI foundation

- Next.js 16 + Tailwind v4 scaffold; design system (color tokens, Lora +
  Public Sans + IBM Plex Mono type stack) matching the earlier design-doc
  visual direction.
- Built out all core screens: Mentor Dashboard, Session Creation Wizard,
  Live Session Monitor, Session Report, Student Lobby/In-Session, Student
  Personal Report, Institution Admin Console, Settings.
