import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { findSeat, requireJoinAccess } from "@/lib/join-access";

/**
 * Marks a rostered student as present when they leave the lobby, which is
 * what attendance on the live monitor and the session report counts. The
 * first join time is kept if they rejoin.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const access = await requireJoinAccess(req, { sessionId, bucket: "join", limit: 10, windowMs: 60_000 });
  if (!access.ok) return access.response;

  const { student } = ((await req.json().catch(() => null)) ?? {}) as { student?: unknown };
  const seat = await findSeat(sessionId, student);
  if (seat && seat.inviteStatus !== "joined") {
    await db.sessionStudent.update({
      where: { id: seat.id },
      data: { inviteStatus: "joined", joinTime: new Date() },
    });
  }

  return NextResponse.json({ joined: Boolean(seat) });
}
