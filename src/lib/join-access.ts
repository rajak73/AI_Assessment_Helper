import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { STUDENT_ACTIVE_STATUSES } from "@/lib/session-rules";
import type { SessionStatus } from "@/generated/prisma/enums";
import { clientKey, rateLimit } from "@/lib/rate-limit";

/**
 * Access check for the endpoints that spend money on every call (Anthropic
 * chat, ElevenLabs TTS, Deepgram STT). Students have no accounts, so they
 * prove they were invited by sending the meeting code from their join link
 * (`/join?room=<meetingRoomId>`, a random UUID) in the `x-room-id` header.
 * Signed-in mentors/admins may call these endpoints too.
 *
 * Every caller is also rate limited per (room or user) + client address.
 * `statuses` sets the session statuses in which a meeting code is accepted
 * (default: the statuses in which students may ask questions).
 */
export const ROOM_HEADER = "x-room-id";

type Access =
  | { ok: true; sessionId: string | null; tenantId: string }
  | { ok: false; response: NextResponse };

export async function requireJoinAccess(
  req: Request,
  opts: {
    sessionId?: string;
    bucket: string;
    limit: number;
    windowMs: number;
    statuses?: readonly SessionStatus[];
  }
): Promise<Access> {
  const room = req.headers.get(ROOM_HEADER)?.trim();

  let access: Access;
  let identity: string;

  if (room) {
    const session = await db.session.findUnique({ where: { meetingRoomId: room } });
    if (!session || session.deletedAt || (opts.sessionId && session.id !== opts.sessionId)) {
      return deny(403, "This meeting link isn't valid for this session.");
    }
    if (!(opts.statuses ?? STUDENT_ACTIVE_STATUSES).includes(session.status)) {
      return deny(409, "This session isn't open for questions right now.");
    }
    access = { ok: true, sessionId: session.id, tenantId: session.tenantId };
    identity = `room:${room}`;
  } else {
    const authSession = await auth();
    if (!authSession) {
      return deny(401, "Join the session from your invite link to use the AI Mentor.");
    }
    if (opts.sessionId) {
      const session = await db.session.findUnique({ where: { id: opts.sessionId } });
      if (!session || session.tenantId !== authSession.user.tenantId) {
        return deny(404, "Session not found");
      }
    }
    access = { ok: true, sessionId: opts.sessionId ?? null, tenantId: authSession.user.tenantId };
    identity = `user:${authSession.user.id}`;
  }

  const limited = rateLimit(`${opts.bucket}:${identity}:${clientKey(req)}`, opts.limit, opts.windowMs);
  if (!limited.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Too many requests — slow down and try again shortly." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
      ),
    };
  }

  return access;
}

/**
 * The roster row behind a personal join link (`/join?room=…&s=<studentId>`),
 * or null when the link has no student or the student isn't on this session.
 */
export async function findSeat(sessionId: string, studentId: unknown) {
  if (typeof studentId !== "string" || !studentId) return null;
  return db.sessionStudent.findUnique({
    where: { sessionId_studentId: { sessionId, studentId } },
    include: { student: true },
  });
}

function deny(status: number, error: string): Access {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}
