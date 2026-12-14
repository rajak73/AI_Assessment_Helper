# Tasks

Live punch list. Move items to `CHANGELOG.md` when shipped and verified —
don't mark done here until it's been curl/browser-tested against the running
app, not just written.

## Not started — buildable now, no external keys needed

- [ ] Placement Readiness at the org level (Admin Console) — currently only
      surfaced per-student on the report page; an org-wide average would
      need to run skill-feedback generation across every student, which is
      too expensive to do on every Admin Console page load without caching
      it somewhere first (e.g. compute once at session-completion time,
      alongside the rest of the auto-report pipeline, rather than on read)

- [ ] Real-time code review during a session (original spec "New Features" #4)
      — needs a design decision first: what does "review" operate on without
      a real code-execution/pairing surface yet? Candidate: a lightweight
      code-paste panel in `/join` that the AI Mentor comments on using the
      existing grounded-answer pattern.
- [ ] Deployment documentation (original spec Deliverable #10) — write up
      how to actually ship this: env vars, migration flow, cron setup,
      recommended host.
- [ ] Test suite — unit tests now cover reminder windows, session state
      rules, settings validation and rate limiting (`npm test`, run in CI).
      Still needed: unit tests for `lib/ai-mentor.ts` simulated-mode logic,
      and integration tests for the tenant-isolation-critical API routes
      against a real Postgres.

## Blocked on external service keys

- [ ] Connect a real LiveKit project (`LIVEKIT_URL`/`LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET`
      in `.env`) — unlocks real video/audio rooms, which unlocks:
  - [ ] Live attendance capture (join/leave time, speaking duration) —
        currently schema-ready but nothing populates it in real time
  - [ ] Session recording
  - [ ] Transcript generation
- [ ] Multi-language support — needs a translation strategy decision
      (translate AI Mentor output at generation time via prompt, vs. a
      separate translation API pass)
- [ ] LMS integration (Canvas/Moodle/Google Classroom) — needs to pick which
      LMS to integrate first; each has a different API shape

## Explicitly deferred (documented decision, not neglect)

- Payment/billing — BRD Part I §5 "Out of Scope"
- Native mobile apps — BRD Part I §5 "Out of Scope"
- AI Mentor persona/personality cloning beyond the tone toggle already in
  the wizard — real scope creep risk, revisit after core loop is solid
