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
- [ ] More tests — unit tests exist in `tests/` and run in CI
      (`npm test`). Still needed: unit tests for `lib/ai-mentor.ts`
      simulated-mode logic, and integration tests for the
      tenant-isolation-critical API routes against a real Postgres.
- [ ] Adding users to an organization — `/signup` creates only the first
      `institution_admin`; mentors and `platform_admin` users have to be
      inserted in the database by hand (see README "Accounts and roles").
- [ ] Settings that are saved but not used: escalation notify, recording
      consent/retention, data region, waiting-room times and the
      low-turnout threshold. The Settings page saves them and the Admin
      Console shows some of them, but nothing acts on them yet.
- [ ] WhatsApp delivery — `sendSms` in `lib/notifications.ts` has a
      WhatsApp branch, but its only caller passes `false`; notifications go
      by email and SMS only.

## Needs an external service or a design decision

- [ ] Build audio/video rooms with LiveKit — only token issuance exists
      (`POST /api/sessions/[id]/room-token`). Setting `LIVEKIT_URL`/
      `LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` is not enough on its own: no page
      requests a token and the app has no LiveKit client yet. Rooms unlock:
  - [ ] Leave time and speaking duration — the `SessionStudent` columns
        exist, but nothing writes them (join time is already recorded)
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
