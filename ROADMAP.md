# Roadmap

Phased from here. See `TASKS.md` for the immediate actionable list this
feeds from, and `PROJECT_STATUS.md` for what's already real today.

## Phase A — Close the original spec's remaining gaps (no external keys)

- Placement Readiness at the org level (the per-student score is built)
- Real-time code review during a session
- Adding users (mentors, admins) to an organization from the app

Done since this plan was written: the Learning Roadmap Generator
(`/students/roadmap`), per-student Placement Readiness, and the deployment
guide (`DEPLOYMENT.md`).

## Phase B — Go live on real-time infrastructure

- Build audio/video rooms on LiveKit: a LiveKit client in `/join` and the
  Live Session Monitor, using the existing token route, then connect a
  LiveKit project (only token issuance exists today)
- Leave time and speaking duration from actual room events (join time is
  already recorded when a student joins from the lobby; nothing writes the
  other two columns yet)
- Session recording
- Transcript generation + AI-generated session summaries from the real
  transcript (currently the "key topics" on a report are derived from the
  planned outline, not an actual transcript — this phase makes that real)

## Phase C — Enterprise hardening

- API-route and database integration tests, starting with tenant
  isolation (unit tests already run in CI; see `DECISIONS.md`)
- Postgres Row-Level Security as defense-in-depth under the existing
  app-layer tenant checks
- SSO (SAML/OIDC) for enterprise tenants
- Audit log UI (the data model supports this; no dedicated screen yet)
- Observability: structured logging, tracing, error tracking (currently
  console-log only)

## Phase D — Scale-out architecture

- Extract the AI/voice pipeline into a separate deployable service if
  concurrent-session load makes that necessary (the modular-monolith
  decision in `DECISIONS.md` is explicitly revisit-when-needed, not
  permanent)
- Move background jobs (reminders, lifecycle) from cron-polling a route to
  a real queue (BullMQ/Redis) if job volume outgrows polling
- Multi-region deployment for tenant data-residency requirements (the
  `Tenant.region` field already exists for this; nothing enforces it at
  the infra level yet)

## Phase E — Platform expansion (from the BRD's "New Features" / future vision)

- Multi-language support
- LMS integrations (Canvas / Moodle / Google Classroom)
- AI Mentor persona/personality customization beyond the current tone toggle
- Billing/subscription plans (explicitly out of scope until now — BRD Part
  I §5)
- Native mobile apps

Order within a phase is not a commitment — re-prioritize against whichever
gap is actually blocking a real user next.
