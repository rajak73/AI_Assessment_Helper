import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isLiveAiConfigured } from "@/lib/ai-mentor";
import { findSeat } from "@/lib/join-access";

// meetingRoomId is a globally-unique UUID (see Session.meetingRoomId in
// schema.prisma), so looking a session up by it is safe across tenants —
// this is what makes a join link ("/join?room=<meetingRoomId>") route a
// student to the ONE specific session it was generated for, instead of
// "whichever session happens to be live right now" which could belong to
// a completely different organization.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const room = params.get("room");
  if (!room) {
    return NextResponse.json({ error: "room is required" }, { status: 400 });
  }

  const session = await db.session.findUnique({ where: { meetingRoomId: room } });
  if (!session) {
    return NextResponse.json({ error: "No session found for this link" }, { status: 404 });
  }

  // A personal invite link also carries the student (`&s=<studentId>`), so
  // the lobby can greet them by name instead of asking.
  const [seat, invitedCount, joinedCount] = await Promise.all([
    findSeat(session.id, params.get("s")),
    db.sessionStudent.count({ where: { sessionId: session.id } }),
    db.sessionStudent.count({ where: { sessionId: session.id, inviteStatus: "joined" } }),
  ]);

  return NextResponse.json({
    id: session.id,
    title: session.title,
    jobDescriptionTitle: session.jobDescriptionTitle,
    status: session.status,
    scheduledStart: session.scheduledStart,
    durationMinutes: session.durationMinutes,
    invitedCount,
    joinedCount,
    student: seat && { id: seat.studentId, name: seat.student.name },
    live: isLiveAiConfigured(),
  });
}
