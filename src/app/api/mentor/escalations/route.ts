import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

/** Everything the live monitor polls: the live session, its roster and open escalations. */
export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const live = await db.session.findFirst({
    where: { tenantId: session.user.tenantId, status: "live" },
  });
  if (!live) {
    return NextResponse.json({ session: null, escalations: [], roster: [] });
  }

  const [escalations, roster] = await Promise.all([
    db.escalation.findMany({
      where: { sessionId: live.id, status: "open" },
      orderBy: { createdAt: "desc" },
    }),
    db.sessionStudent.findMany({
      where: { sessionId: live.id },
      include: { student: { select: { name: true } } },
      orderBy: [{ joinTime: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    }),
  ]);

  return NextResponse.json({
    session: {
      id: live.id,
      title: live.title,
      startedAt: live.actualStart ?? live.scheduledStart,
      endsAt: new Date(live.scheduledStart.getTime() + live.durationMinutes * 60_000),
    },
    escalations,
    roster: roster.map((r) => ({
      id: r.id,
      name: r.student.name,
      inviteStatus: r.inviteStatus,
      joinTime: r.joinTime,
      questionsAsked: r.questionsAsked,
    })),
  });
}
