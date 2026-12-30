const DAY_MS = 24 * 60 * 60 * 1000;

function groupBy<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

/** The admin dashboard's row per mentor. Attendance and score cover all time; only sessions30d is recent. */
export function mentorStats(
  mentors: { id: string; name: string; track: string | null }[],
  sessions: { createdById: string; scheduledStart: Date }[],
  attendance: { createdById: string; score: number | null }[],
  now = Date.now()
) {
  const since = new Date(now - 30 * DAY_MS);
  const sessionsOf = groupBy(sessions, (s) => s.createdById);
  const attendanceOf = groupBy(attendance, (a) => a.createdById);

  return mentors.map((m) => {
    const own = sessionsOf.get(m.id) ?? [];
    const rows = attendanceOf.get(m.id) ?? [];
    const scores = rows.flatMap((r) => (r.score === null ? [] : [r.score]));
    const avgScore =
      scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

    return {
      name: m.name,
      track: m.track ?? "",
      sessions30d: own.filter((s) => s.scheduledStart >= since).length,
      avgAttendance: rows.length > 0 ? Math.round((scores.length / rows.length) * 100) : null,
      avgCsat: avgScore !== null ? Math.round((avgScore / 20) * 10) / 10 : null,
      active: own.length > 0,
    };
  });
}
