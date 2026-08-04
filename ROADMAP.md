# Roadmap

Phased from here. See `TASKS.md` for the immediate actionable list this
feeds from, and `PROJECT_STATUS.md` for what's already real today.

## Phase A — Close the original spec's remaining gaps (no external keys)

- Learning Roadmap Generator (button already in the UI, not wired)
- Placement Readiness scoring
- Real-time code review during a session
- Deployment documentation

## Phase B — Go live on real-time infrastructure

- Connect a real LiveKit project → real video/audio rooms
- Live attendance capture (join/leave time, speaking duration) from actual
  room events, replacing the currently-schema-only fields
- Session recording
- Transcript generation + AI-generated session summaries from the real
  transcript (currently the "key topics" on a report are derived from the
  planned outline, not an actual transcript — this phase makes that real)

## Phase C — Enterprise hardening

- Automated test suite (see `DECISIONS.md` "No test suite yet" — this is
  overdue, not a nice-to-have, once the team is more than one person)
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
