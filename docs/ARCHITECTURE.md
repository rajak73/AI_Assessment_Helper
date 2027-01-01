# Architecture

## Overview

Guidance OS is a single Next.js 16 (App Router) application. Pages and JSON
API routes live in `src/app`, domain logic lives in `src/lib`, and data is
stored in PostgreSQL through Prisma 7 (`prisma/schema.prisma`, client
generated into `src/generated/prisma`). Every external service (Claude,
LiveKit, Deepgram, ElevenLabs, Resend, Twilio) is optional and is switched on
by its environment variables.

## System diagram

```mermaid
flowchart LR
    subgraph Clients
        Staff["Mentor / admin browser"]
        Student["Student browser (/join?room=...)"]
        Scheduler["External scheduler or scripts/reminder-worker.ts"]
    end

    subgraph App["Next.js app (src/app)"]
        Proxy["src/proxy.ts route guard"]
        Pages["Pages: dashboard, sessions, admin, settings, join, students"]
        Api["API routes (src/app/api)"]
        Cron["GET /api/cron/reminders"]
    end

    subgraph Auth["Auth (NextAuth v5)"]
        AuthEdge["src/auth.config.ts (edge-safe, JWT callbacks)"]
        AuthNode["src/auth.ts (Credentials + bcrypt)"]
    end

    subgraph Lib["Domain libs (src/lib)"]
        JoinAccess["join-access.ts + rate-limit.ts"]
        AiMentor["ai-mentor.ts"]
        Voice["voice.ts"]
        Notify["notifications.ts"]
        LiveKitLib["livekit.ts"]
        Reminders["reminders.ts + reminder-windows.ts"]
        Lifecycle["session-lifecycle.ts"]
        Rules["session-rules.ts, settings-validation.ts, roles.ts"]
        Db["db.ts (PrismaClient + PrismaPg adapter)"]
    end

    Postgres[("PostgreSQL")]
    Claude["Anthropic Claude API"]
    LiveKit["LiveKit"]
    Deepgram["Deepgram (speech-to-text)"]
    ElevenLabs["ElevenLabs (text-to-speech)"]
    Resend["Resend (email)"]
    Twilio["Twilio (SMS)"]

    Staff --> Proxy --> Pages
    Staff --> Api
    Student --> Pages
    Student --> Api
    Scheduler --> Cron

    Proxy --> AuthEdge
    Api --> AuthNode
    AuthNode --> AuthEdge
    AuthNode --> Db

    Api --> JoinAccess
    Api --> AiMentor
    Api --> Voice
    Api --> Notify
    Api --> LiveKitLib
    Api --> Rules
    Api --> Db
    Cron --> Reminders
    Cron --> Lifecycle
    Reminders --> Notify
    Lifecycle --> AiMentor
    Pages --> AiMentor
    Pages --> Db

    JoinAccess --> Db
    Notify --> Db
    Reminders --> Db
    Lifecycle --> Db
    Db --> Postgres

    AiMentor -.-> Claude
    LiveKitLib -.-> LiveKit
    Voice -.-> Deepgram
    Voice -.-> ElevenLabs
    Notify -.-> Resend
    Notify -.-> Twilio
```

Dashed edges are optional: each is used only when its keys are set.

- `src/lib/ai-mentor.ts` calls Claude when `ANTHROPIC_API_KEY` is set and
  otherwise runs a deterministic simulated path.
- `src/lib/notifications.ts` sends through Resend / Twilio when configured
  and otherwise records the send as `simulated` in `NotificationLog`.
- `src/lib/voice.ts` has no simulated path. `POST /api/voice/speak` returns
  503 when ElevenLabs is not configured, and the join page reads
  `GET /api/voice/status` to decide which voice controls to show.
- `src/lib/livekit.ts` only issues room access tokens
  (`POST /api/sessions/[id]/room-token`). No page in `src/` calls that route
  and the app has no LiveKit client dependency, so there are no audio/video
  rooms; sessions are chat only. The Live Session Monitor shows whether the
  LiveKit keys are set; that is not a connection.

## Request flow: a student asks the AI Mentor a question

Students have no accounts. The invite link carries the session's
`meetingRoomId`, and the join page sends it back in the `x-room-id` header.

```mermaid
sequenceDiagram
    autonumber
    participant B as Student browser (/join)
    participant R as POST /api/sessions/[id]/chat
    participant J as lib/join-access.ts
    participant DB as PostgreSQL (Prisma)
    participant AI as lib/ai-mentor.ts
    participant C as Claude API

    B->>R: question, studentName, header x-room-id
    R->>J: requireJoinAccess(bucket "chat", 20 per 60s)
    J->>DB: find Session by meetingRoomId
    DB-->>J: session (id, status, tenantId)
    J->>J: check id matches, not deleted, status is scheduled, waiting or live
    J->>J: in-memory rate limit per room + client IP
    J-->>R: ok, or 403 / 409 / 429
    R->>R: validate question (required, max 2000 chars)
    R->>DB: load Session title, description, jobDescription
    R->>AI: answerStudentQuestion(context, question)
    alt ANTHROPIC_API_KEY set
        AI->>C: messages.create with grounding system prompt
        C-->>AI: text, possibly starting with "ESCALATE:"
    else no key
        AI->>AI: keyword match against assignment and JD text, escalate if no match
    end
    AI-->>R: answer, escalate flag, reason
    opt escalate is true
        R->>DB: create Escalation (status open)
    end
    R-->>B: answer, escalated, escalationId, live
```

The mentor's live page polls `GET /api/mentor/escalations` and answers with
`POST /api/escalations/[id]/reply`; both require a signed-in user of the same
tenant.

The student sees the reply in the join page chat. Only the chat response
that created an escalation carries its id. While the student has questions
waiting for a reply, the join page sends the meeting code and those ids to
`POST /api/sessions/[id]/escalations/replies` every 15 seconds. The route
returns only escalations of that session whose ids were sent
(`src/lib/escalation-replies.ts`), and still answers after the session has
ended so a last reply is not lost.

## Data model

All tables are defined in `prisma/schema.prisma`. The diagram shows the main
models and their foreign keys.

```mermaid
erDiagram
    Tenant ||--o| TenantSettings : "has"
    Tenant ||--o{ User : "has"
    Tenant ||--o{ Student : "has"
    Tenant ||--o{ AssignmentTemplate : "has"
    Tenant ||--o{ Session : "owns"
    User ||--o{ Session : "creates"
    AssignmentTemplate |o--o{ Session : "used by"
    Session ||--o{ SessionStudent : "invites"
    Student ||--o{ SessionStudent : "joins"
    Session ||--o{ Escalation : "raises"
    Session ||--o| SessionReport : "summarized by"
    Session ||--o{ NotificationLog : "logs"
    Student ||--o{ NotificationLog : "receives"

    Tenant {
        string id PK
        string name
        string planTier
    }
    User {
        string id PK
        string tenantId FK
        string email UK
        string role
    }
    Student {
        string id PK
        string tenantId FK
        string email
    }
    Session {
        string id PK
        string tenantId FK
        string createdById FK
        string templateId FK
        SessionStatus status
        datetime scheduledStart
        string meetingRoomId UK
    }
    SessionStudent {
        string sessionId FK
        string studentId FK
        InviteStatus inviteStatus
        int participationScore
    }
    NotificationLog {
        string sessionId FK
        string studentId FK
        NotificationType type
        NotificationChannel channel
        NotificationStatus status
    }
```

Notes:

- `Session.status` is the enum `draft`, `pending_approval`, `scheduled`,
  `waiting`, `live`, `completed`, `failed`.
- `Session.tone` is the enum `casual` or `formal` (default `casual`). The
  wizard saves it when the session is approved, and the AI Mentor's Q&A
  prompt uses it when the Claude API is configured.
- `Student` is unique per `(tenantId, email)`; `User.email` is unique
  across all tenants.
- `SessionStudent` is unique per `(sessionId, studentId)` and holds the
  per-student results (participation score, communication, engagement, AI
  remarks).
- `NotificationLog` is unique per `(sessionId, studentId, type, channel)`,
  which the reminder scheduler relies on to avoid double sends.
- `User.role` is a string: `mentor`, `institution_admin` or `platform_admin`.
  Only `/signup` creates users (the first `institution_admin` of a new
  organization); other users, including any `platform_admin`, are set in the
  database (README, "Accounts and roles").

## Multi-tenancy and security

- **Tenant column, checked in app code.** Every tenant-owned model carries
  `tenantId` (`prisma/schema.prisma`). There is no Postgres row-level
  security; each route compares the record's `tenantId` with the signed-in
  user's and returns 404 on a mismatch, for example
  `src/app/api/sessions/[id]/route.ts`,
  `src/app/api/sessions/[id]/approve/route.ts`,
  `src/app/api/sessions/[id]/roster/route.ts` and
  `src/app/api/escalations/[id]/reply/route.ts`. List queries filter by
  `tenantId` (`src/app/api/templates/route.ts`,
  `src/app/api/mentor/escalations/route.ts`, and the dashboard and admin
  helpers in `src/lib/data.ts`).
- **Sign-in.** `src/auth.ts` checks email and password with bcrypt against
  `User.passwordHash` and puts `id`, `role`, `tenantId` and `tenantName` in a
  JWT session (callbacks in `src/auth.config.ts`). `POST /api/signup` creates
  the tenant, its default `TenantSettings` and a first `institution_admin`
  user in one transaction (`src/app/api/signup/route.ts`).
- **Route guard.** `src/proxy.ts` runs the edge-safe auth config on
  `/dashboard`, `/sessions`, `/admin`, `/settings` and `/students`. Signed-out users are
  sent to `/login`; `/admin` redirects non-admin roles to `/dashboard`
  (`src/auth.config.ts`).
- **Roles.** `isAdminRole` (`src/lib/roles.ts`) gates changing tenant
  settings (`PUT /api/settings`) and approving or ending another mentor's
  session (`POST /api/sessions/[id]/approve` and `/end`, which also allow the
  session's owner). `platform_admin` gets the same access as
  `institution_admin`, inside its own tenant only.
- **Student access to paid endpoints.** `requireJoinAccess`
  (`src/lib/join-access.ts`) guards chat, text-to-speech and speech-to-text.
  It accepts either a valid `x-room-id` meeting code for an active session or
  a signed-in user of the same tenant, then applies an in-memory,
  per-instance rate limit (`src/lib/rate-limit.ts`).
- **Cron endpoint.** `GET /api/cron/reminders` requires
  `Authorization: Bearer $CRON_SECRET` and refuses all calls in production
  when `CRON_SECRET` is unset (`src/app/api/cron/reminders/route.ts`).

## Key design decisions

- **One Next.js app, not separate services.** The team is one person and
  there is no traffic yet, so a service split would add cost with no payoff.
  AI/voice and scheduled jobs are kept in their own modules
  (`src/lib/ai-mentor.ts`, `src/lib/voice.ts`, `src/app/api/cron/`) so they
  can be moved out later. (`DECISIONS.md`)
- **Real API plus a simulated fallback where one makes sense.** The app has
  to run with zero paid keys and still use the real service once a key is
  added. Claude, Resend and Twilio clients are created only when their env
  vars are set, with a simulated path otherwise (`src/lib/ai-mentor.ts`,
  `src/lib/notifications.ts`). Deepgram, ElevenLabs and LiveKit have no
  simulated path: their routes answer 503 or `configured: false`, and the
  join page shows only the voice controls whose keys are set.
  (`DECISIONS.md`)
- **App-layer tenant isolation instead of RLS or schema-per-tenant.** RLS
  would need a session variable on every pooled connection; per-route checks
  were judged enough at this scale and were audited by hand.
  (`DECISIONS.md`, `CHANGELOG.md`)
- **NextAuth v5 Credentials with JWT sessions, config split in two.** Tenant
  membership is core domain data, so auth stays in-house. Prisma cannot run
  in the edge proxy, so `src/auth.config.ts` holds the edge-safe callbacks
  and `src/auth.ts` adds the Prisma-backed provider. (`DECISIONS.md`)
- **LiveKit instead of Google Meet or Zoom.** Putting an AI agent into Meet
  needs unofficial browser automation; LiveKit is built for agents in a room.
  Only token issuance exists (`src/lib/livekit.ts`); no page uses it, so
  there are no rooms yet. (`DECISIONS.md`)
- **Time-driven, idempotent background work.** One cron call runs reminders,
  then the lifecycle (`src/app/api/cron/reminders/route.ts`). Reminders send
  only the narrowest open window and skip anything already in
  `NotificationLog` (`src/lib/reminders.ts`,
  `src/lib/reminder-windows.ts`). Sessions move `scheduled` to `live` at
  start time and `live` to `completed` after duration plus 5 minutes; the
  report is generated once, guarded by an existing `SessionReport`
  (`src/lib/session-lifecycle.ts`).

## Testing and CI

- **Unit tests** (`npm test`, Node's built-in runner through `tsx`, files in
  `tests/`) cover pure functions, for example reminder windows, session
  state rules, settings validation, the rate limiter, CSV export and the
  admin mentor stats. `tests/ui-copy.test.ts` also renders a few screens to
  check what they say about reminders, LiveKit and the app itself.
- There are no tests for API routes, tenant isolation or database access.
  The testing entry in `DECISIONS.md` names route-level tenant-isolation
  tests as the top priority.
- **CI** (`.github/workflows/ci.yml`) runs on pushes to `main` and on pull
  requests, on Ubuntu with Node 22: `npm ci` (which runs `prisma generate`),
  `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. It uses
  placeholder `DATABASE_URL` and `AUTH_SECRET` values and starts no database.
