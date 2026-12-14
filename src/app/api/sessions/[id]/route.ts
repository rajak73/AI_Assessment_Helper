import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { canReschedule, parseSchedule } from "@/lib/session-rules";

// Every non-terminal status counts toward the overlap check — a session is
// still a real commitment on the mentor's calendar while in "draft" (the
// wizard sets the schedule before approval ever happens), so excluding
// draft/pending_approval here would let the wizard's own Schedule step
// silently create a conflict it was supposed to catch.
const ACTIVE_STATUSES = ["draft", "pending_approval", "scheduled", "waiting", "live"] as const;

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const target = await db.session.findUnique({ where: { id } });
  if (!target || target.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (!canReschedule(target.status)) {
    return NextResponse.json(
      { error: `A session that is ${target.status} can't be rescheduled.` },
      { status: 409 }
    );
  }

  const body = await req.json().catch(() => null);
  const { scheduledStart, durationMinutes: rawDuration } = (body ?? {}) as {
    scheduledStart?: unknown;
    durationMinutes?: unknown;
  };

  const parsed = parseSchedule(scheduledStart, rawDuration);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const newStart = parsed.start;
  const durationMinutes = parsed.durationMinutes;
  const newEnd = new Date(newStart.getTime() + durationMinutes * 60_000);

  // A mentor can't run two guidance sessions at once — check every other
  // active session they own for a time-range overlap (design doc BR from
  // Module 7: "Sessions cannot overlap for the same mentor").
  const mentorSessions = await db.session.findMany({
    where: {
      createdById: target.createdById,
      id: { not: id },
      status: { in: [...ACTIVE_STATUSES] },
      deletedAt: null,
    },
  });

  const conflict = mentorSessions.find((s) => {
    const existingEnd = new Date(s.scheduledStart.getTime() + s.durationMinutes * 60_000);
    return newStart < existingEnd && s.scheduledStart < newEnd;
  });

  if (conflict) {
    return NextResponse.json(
      {
        error: "Schedule conflict",
        conflictingSession: { id: conflict.id, title: conflict.title, scheduledStart: conflict.scheduledStart },
      },
      { status: 409 }
    );
  }

  const updated = await db.session.update({
    where: { id },
    data: { scheduledStart: newStart, durationMinutes },
  });

  return NextResponse.json({
    id: updated.id,
    scheduledStart: updated.scheduledStart,
    durationMinutes: updated.durationMinutes,
  });
}
