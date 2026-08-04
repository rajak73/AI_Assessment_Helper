import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isLiveAiConfigured } from "@/lib/ai-mentor";

// meetingRoomId is a globally-unique UUID (see Session.meetingRoomId in
// schema.prisma), so looking a session up by it is safe across tenants —
// this is what makes a join link ("/join?room=<meetingRoomId>") route a
// student to the ONE specific session it was generated for, instead of
// "whichever session happens to be live right now" which could belong to
// a completely different organization.
export async function GET(req: Request) {
  const room = new URL(req.url).searchParams.get("room");
  if (!room) {
    return NextResponse.json({ error: "room is required" }, { status: 400 });
  }

  const session = await db.session.findUnique({ where: { meetingRoomId: room } });
  if (!session) {
    return NextResponse.json({ error: "No session found for this link" }, { status: 404 });
  }

  return NextResponse.json({
    id: session.id,
    title: session.title,
    jobDescriptionTitle: session.jobDescriptionTitle,
    status: session.status,
    scheduledStart: session.scheduledStart,
    live: isLiveAiConfigured(),
  });
}
