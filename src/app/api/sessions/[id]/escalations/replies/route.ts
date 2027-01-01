import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireJoinAccess } from "@/lib/join-access";
import {
  MAX_TRACKED_ESCALATIONS,
  participantRepliesWhere,
  parseEscalationIds,
  REPLY_READABLE_STATUSES,
} from "@/lib/escalation-replies";

/**
 * The join page polls this for mentor replies to the questions the AI
 * Mentor escalated for this student. The caller sends the meeting code
 * (`x-room-id`) and, in the body, the escalation ids the chat route returned
 * to it. Only escalations of this session with those ids are returned. The
 * ids travel in a POST body rather than the URL so they stay out of access
 * logs.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const access = await requireJoinAccess(req, {
    sessionId,
    bucket: "escalation-replies",
    limit: 120,
    windowMs: 60_000,
    statuses: REPLY_READABLE_STATUSES,
  });
  if (!access.ok) return access.response;

  const body = await req.json().catch(() => null);
  const ids = parseEscalationIds((body as { ids?: unknown } | null)?.ids);
  if (!ids) {
    return NextResponse.json(
      { error: `ids must be a list of 1 to ${MAX_TRACKED_ESCALATIONS} escalation ids` },
      { status: 400 }
    );
  }

  const [escalations, session] = await Promise.all([
    db.escalation.findMany({
      where: participantRepliesWhere(sessionId, ids),
      select: { id: true, status: true, reply: true },
    }),
    db.session.findUnique({ where: { id: sessionId }, select: { status: true } }),
  ]);

  return NextResponse.json({
    replies: escalations.map((e) => ({ id: e.id, resolved: e.status === "resolved", reply: e.reply })),
    // The live monitor only lists escalations of a live session, so the page
    // stops polling once the session has ended.
    sessionEnded: session?.status === "completed",
  });
}
