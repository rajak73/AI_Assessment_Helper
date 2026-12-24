import { db } from "@/lib/db";

export async function getNotificationSummary(sessionId: string) {
  const logs = await db.notificationLog.findMany({ where: { sessionId } });

  const byType: Record<string, { sent: number; simulated: number; failed: number }> = {};
  for (const log of logs) {
    byType[log.type] ??= { sent: 0, simulated: 0, failed: 0 };
    byType[log.type][log.status]++;
  }
  return { total: logs.length, byType };
}

export async function getSessionsForDashboard(tenantId: string) {
  const sessions = await db.session.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { scheduledStart: "asc" },
    include: { _count: { select: { students: true } } },
  });

  const joinedCounts = await db.sessionStudent.groupBy({
    by: ["sessionId"],
    where: { sessionId: { in: sessions.map((s) => s.id) }, inviteStatus: "joined" },
    _count: { _all: true },
  });
  const joinedMap = new Map(joinedCounts.map((j) => [j.sessionId, j._count._all]));

  return sessions.map((s) => ({
    id: s.id,
    title: s.title,
    jobDescriptionTitle: s.jobDescriptionTitle || "not attached yet",
    status: s.status,
    scheduledStart: s.scheduledStart,
    durationMinutes: s.durationMinutes,
    invitedCount: s._count.students,
    joinedCount: joinedMap.get(s.id) ?? 0,
  }));
}

export async function getLiveSessionEscalations(tenantId: string) {
  const live = await db.session.findFirst({
    where: { tenantId, status: "live" },
  });
  if (!live) return { session: null, escalations: [] };

  const escalations = await db.escalation.findMany({
    where: { sessionId: live.id, status: "open" },
    orderBy: { createdAt: "asc" },
  });
  return { session: live, escalations };
}

export async function getCompletedSessionReport(tenantId: string) {
  const session = await db.session.findFirst({
    where: { tenantId, status: "completed" },
    include: { report: true },
    orderBy: { scheduledStart: "desc" },
  });
  if (!session) return null;

  const studentRows = await db.sessionStudent.findMany({
    where: { sessionId: session.id },
    include: { student: true },
  });

  return { session, report: session.report, studentRows };
}

// No student auth yet — resolve tenant from the student record itself
// (email is only unique per-tenant, so this picks the first match).
//
// Queries directly for a completed session THIS student was actually part
// of — not "the tenant's most recent completed session" (that indirection
// via getCompletedSessionReport was a real bug: once a tenant has more than
// one completed session, a student's report page could silently resolve to
// a *different* session they were never invited to, and 404 as "no report
// available" even though their real report existed).
export async function getStudentReportForCompletedSession(studentEmail: string, tenantId: string) {
  const row = await db.sessionStudent.findFirst({
    where: {
      student: { email: studentEmail, tenantId },
      session: { status: "completed", tenantId },
    },
    include: { student: true, session: true },
    orderBy: { session: { scheduledStart: "desc" } },
  });
  if (!row) return null;

  return { session: row.session, row };
}

export async function getOrgStats(tenantId: string) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const sessionsThisMonth = await db.session.count({
    where: { tenantId, scheduledStart: { gte: monthStart }, deletedAt: null },
  });

  const studentsReached = await db.student.count({ where: { tenantId } });

  const tenantSessions = await db.session.findMany({
    where: { tenantId },
    select: { id: true },
  });
  const sessionIds = tenantSessions.map((s) => s.id);

  const rows = await db.sessionStudent.findMany({
    where: { sessionId: { in: sessionIds } },
    select: { inviteStatus: true },
  });
  const joined = rows.filter((r) => r.inviteStatus === "joined").length;
  const avgAttendancePct = rows.length > 0 ? Math.round((joined / rows.length) * 100) : 0;

  const openEscalations = await db.escalation.count({
    where: { session: { tenantId }, status: "open" },
  });

  return { sessionsThisMonth, studentsReached, avgAttendancePct, openEscalations };
}

export async function getOrgMentors(tenantId: string) {
  const mentors = await db.user.findMany({
    where: { tenantId, role: { in: ["mentor", "institution_admin"] } },
    orderBy: { createdAt: "asc" },
  });

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const results = [];
  for (const m of mentors) {
    // All-time sessions (for "active" and attendance/score aggregation)...
    const sessions = await db.session.findMany({ where: { createdById: m.id } });
    // ...but the dashboard column is explicitly "Sessions (30d)", so count
    // only recent ones for that figure — previously this counted all-time
    // sessions under a "30d" label, which misrepresented mentor activity.
    const sessions30d = sessions.filter((s) => s.scheduledStart >= thirtyDaysAgo).length;

    const sessionIds = sessions.map((s) => s.id);
    const rows = await db.sessionStudent.findMany({
      where: { sessionId: { in: sessionIds } },
    });
    const scored = rows.filter((r) => r.participationScore !== null);
    const avgAttendance =
      rows.length > 0 ? Math.round((scored.length / rows.length) * 100) : null;
    const avgScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, r) => sum + (r.participationScore ?? 0), 0) /
              scored.length
          )
        : null;

    results.push({
      name: m.name,
      track: m.track ?? "",
      sessions30d,
      avgAttendance,
      avgCsat: avgScore !== null ? Math.round((avgScore / 20) * 10) / 10 : null,
      active: sessions.length > 0,
    });
  }
  return results;
}
