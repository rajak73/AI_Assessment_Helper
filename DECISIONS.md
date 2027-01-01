# Architecture Decisions

Condensed ADR log — one entry per decision that would confuse a future
contributor (or future me) if left unexplained. Newest first.

---

## Modular monolith, not microservices / multi-app monorepo

**Decision**: single Next.js app (App Router) with API routes, not a
`apps/backend` + `apps/frontend` + `apps/ai` + `apps/workers` split.

**Why**: at this stage the team is one person and the traffic is zero. A
service split buys independent scaling and deployment at the cost of
distributed-systems complexity (network calls between services, distributed
tracing, separate deploy pipelines) that has no payoff yet. The two
subsystems with genuinely different scaling profiles — AI/voice calls and
scheduled background jobs — are already isolated as separate *modules*
(`lib/ai-mentor.ts`, `lib/voice.ts`, the `/api/cron/*` routes) so they can be
extracted into real services later without a rewrite, just a move.

**Revisit when**: concurrent session count or team size makes independent
deploys actually necessary, not before.

---

## LiveKit instead of Google Meet / Zoom

**Decision**: the platform issues its own branded meeting links (LiveKit
rooms), not real Google Meet/Zoom links, despite the original spec saying
"Google Meet / Zoom meeting link."

**Why**: the spec's intent is "a link that opens a working meeting" — the
literal product name isn't load-bearing. Automating an AI agent's presence
inside Google Meet requires unofficial browser automation (fragile, ToS
risk); Zoom's official bot SDK is better but still a third-party dependency
for the single highest-blast-radius part of the product (an AI voice agent
that must reliably access every audio stream). LiveKit is purpose-built for
AI-agent-in-the-room scenarios and removes that dependency entirely.

**Status**: only token issuance is built (`lib/livekit.ts`,
`POST /api/sessions/[id]/room-token`). No page requests a token and the app
has no LiveKit client, so setting `LIVEKIT_URL`/keys does not create rooms;
sessions are chat only.

---

## Real API + simulated-fallback pattern for external services

**Decision**: Claude, Resend and Twilio each have two code paths — a real
API call, and a deterministic simulated version — selected automatically by
whether the relevant env var is set. Never a random/fake placeholder; the
simulated path uses real signals (keyword matching against the actual
assignment text, actual questionsAsked counts) so it's honest about what it
can and can't know without the real service. The evaluation also reads
`speakingSeconds`, but nothing records speaking time yet, so it is 0 for
real sessions. Deepgram, ElevenLabs and LiveKit have no simulated path:
without keys the voice routes return 503, the join page hides the mic
button and does not read answers aloud, and the room-token route returns
`configured: false`.

**Why**: this project has to run and be demoable with zero paid API keys,
but also has to be real infrastructure, not a mockup, the moment keys are
added. This pattern is the only way to satisfy both without two divergent
codebases.

**Applies to**: `lib/ai-mentor.ts`, `lib/notifications.ts`. Not to
`lib/voice.ts` or `lib/livekit.ts` (no simulated path, see above).

---

## App-layer tenant isolation, not schema-per-tenant or RLS

**Decision**: every tenant-scoped table has a `tenantId` column; every query
filters by it via application code (session-derived `tenantId` from
NextAuth, checked in every API route). Not Postgres Row-Level Security, not
separate schemas per tenant.

**Why**: RLS is the more defense-in-depth option and is called out as a
future hardening step in the original design doc, but it adds real
operational complexity (every DB connection needs the right session
variable set) for a single-app, single-DB-connection-pool setup. App-layer
checks are correct and fully sufficient at this scale, and every one of
them has been individually audited and curl-tested for cross-tenant leaks
(see `CHANGELOG.md` — this caught two real bugs).

**Revisit when**: a customer's compliance requirements demand DB-enforced
isolation, or the app-layer checks become too numerous to audit by hand.

---

## Unit tests for pure logic; no route or database tests yet

**Decision**: pure helpers in `lib/` (reminder windows, session rules,
settings validation, rate limiting and similar) have unit tests in `tests/`,
run by `npm test` in CI, and `tests/ui-copy.test.ts` checks some screen
text. Everything that touches the database or an API route is still
verified by hand — `npm run typecheck`, `npm run lint`,
`npm run build`, and real curl/psql passes against the running dev server.

**Why this is a real gap, not a shrug**: the manual passes worked for solo,
fast-moving build-and-verify cycles, but they don't scale — nothing
automated stops a future change from silently breaking tenant isolation or
session-lifecycle idempotency. Tracked in `TASKS.md`. Priority order:
(1) tenant-isolation API route tests — highest blast radius if broken,
(2) `lib/ai-mentor.ts` simulated-mode logic — deterministic, cheap to test,
(3) session-lifecycle idempotency.

---

## NextAuth v5 (Auth.js) with Credentials provider, JWT sessions

**Decision**: email/password auth via `next-auth@beta`, not a third-party
auth service (Clerk, WorkOS, Supabase Auth).

**Why**: zero-cost, full control over the `User`/`Tenant` relationship
(needed since tenant membership is core domain data, not an auth-provider
side table), and the credentials flow is simple enough not to need a
managed service yet. SSO (SAML/OIDC via WorkOS) is the documented upgrade
path for enterprise customers, not built yet.

**Gotcha hit during implementation**: Prisma's Node-only client can't run in
Next.js Edge middleware. Fixed by splitting `auth.config.ts` (edge-safe,
no Prisma import — used by `proxy.ts`) from `auth.ts` (full config with the
Credentials provider + Prisma, Node runtime only). Both share the same
`jwt`/`session` callbacks (defined in the edge-safe file, since they're pure
token manipulation) so role/tenantId are available to both the middleware's
route guard and the full server-side `auth()`.
