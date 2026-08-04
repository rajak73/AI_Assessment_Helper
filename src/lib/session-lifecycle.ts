import { db } from "@/lib/db";
import { generateSessionOutline, evaluateStudentParticipation } from "@/lib/ai-mentor";

const GRACE_MINUTES = 5;

/**
 * Session Orchestration state machine (design doc Part II §22). Meant to be
 * polled periodically alongside the reminder scheduler — see
 * /api/cron/reminders, which calls both. Purely time-driven for now since
 * there's no live meeting infra yet to base a real waiting-room/attendance
 * signal on (see design doc Part VI): scheduled sessions flip to "live" at
 * their start time, and "live" sessions flip to "completed" once the
 * scheduled duration plus a grace period has elapsed, at which point the
 * post-session report is generated automatically.
 */
export async function advanceSessionLifecycle() {
  const now = new Date();
  const summary = { startedCount: 0, completedCount: 0 };

  const toStart = await db.session.findMany({
    where: { status: "scheduled", scheduledStart: { lte: now }, deletedAt: null },
  });
  for (const session of toStart) {
    await db.session.update({
      where: { id: session.id },
      data: { status: "live", actualStart: session.actualStart ?? now },
    });
    summary.startedCount++;
  }

  const liveSessions = await db.session.findMany({
    where: { status: "live", deletedAt: null },
  });
  for (const session of liveSessions) {
    const endsAt = new Date(
      session.scheduledStart.getTime() + (session.durationMinutes + GRACE_MINUTES) * 60_000
    );
    if (now < endsAt) continue;

    await db.session.update({
      where: { id: session.id },
      data: { status: "completed", actualEnd: now },
    });
    summary.completedCount++;
    await generateSessionReport(session.id);
  }

  return summary;
}

/**
 * Report Generator + Student Evaluator agents (design doc Part V), run
 * once per completed session. Idempotent — a SessionReport already
 * existing means this session was already processed, so it's safe to call
 * from multiple places (lifecycle transition, or manually re-triggered).
 */
export async function generateSessionReport(sessionId: string) {
  const existing = await db.sessionReport.findUnique({ where: { sessionId } });
  if (existing) return existing;

  const session = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
  const rows = await db.sessionStudent.findMany({
    where: { sessionId },
    include: { student: true },
  });

  const invitedCount = rows.length;
  const joined = rows.filter((r) => r.inviteStatus === "joined");
  const attendancePct = invitedCount > 0 ? Math.round((joined.length / invitedCount) * 100) : 0;
  const questionsAsked = rows.reduce((sum, r) => sum + r.questionsAsked, 0);

  const outline = await generateSessionOutline({
    title: session.title,
    description: session.description,
    jobDescription: session.jobDescription,
  });

  const report = await db.sessionReport.create({
    data: {
      sessionId,
      invitedCount,
      joinedCount: joined.length,
      attendancePct,
      questionsAsked,
      keyTopics: outline.keyPoints,
    },
  });

  for (const row of rows) {
    if (row.inviteStatus === "joined") {
      if (row.participationScore !== null) continue; // already scored (e.g. seeded data) — don't overwrite
      const evaluation = await evaluateStudentParticipation(
        { title: session.title, description: session.description, jobDescription: session.jobDescription },
        {
          name: row.student.name,
          questionsAsked: row.questionsAsked,
          speakingSeconds: row.speakingSeconds,
          durationMinutes: session.durationMinutes,
        }
      );
      await db.sessionStudent.update({
        where: { id: row.id },
        data: {
          participationScore: evaluation.participationScore,
          communication: evaluation.communication,
          engagement: evaluation.engagement,
          aiRemarks: evaluation.aiRemarks,
        },
      });
    } else if (!row.aiRemarks) {
      await db.sessionStudent.update({
        where: { id: row.id },
        data: { aiRemarks: "Did not join. Auto-reminder for reschedule sent." },
      });
    }
  }

  return report;
}
