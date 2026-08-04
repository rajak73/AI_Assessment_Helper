import { db } from "@/lib/db";
import { notifyStudent, hasBeenSent } from "@/lib/notifications";
import type { NotificationType } from "@/generated/prisma/enums";

/**
 * Scheduler (design doc Part II §21/24). Meant to be invoked periodically
 * — by /api/cron/reminders on a real deployment (Vercel Cron / any external
 * scheduler hitting that route every few minutes), or by
 * scripts/reminder-worker.ts for local testing. It's idempotent: each run
 * only sends reminders that (a) have crossed their time threshold, (b) are
 * enabled in the tenant's Settings, and (c) haven't already been logged
 * for that student — so running it every minute vs. every 10 minutes only
 * changes how promptly a reminder goes out, never whether it double-sends.
 */

const REMINDER_WINDOWS: { type: NotificationType; before: number; settingKey: "reminder24h" | "reminder1h" | "reminder5min" }[] = [
  { type: "reminder_24h", before: 24 * 60 * 60 * 1000, settingKey: "reminder24h" },
  { type: "reminder_1h", before: 60 * 60 * 1000, settingKey: "reminder1h" },
  { type: "reminder_5min", before: 5 * 60 * 1000, settingKey: "reminder5min" },
];

export async function processDueReminders() {
  const now = new Date();
  const summary = { checked: 0, sent: 0, skippedByToggle: 0 };

  const sessions = await db.session.findMany({
    where: {
      status: { in: ["scheduled", "waiting", "live"] },
      scheduledStart: { gt: new Date(now.getTime() - 60 * 60 * 1000) }, // don't chase very old sessions
    },
    include: { students: { include: { student: true } } },
  });

  const settingsByTenant = new Map<string, Awaited<ReturnType<typeof db.tenantSettings.findUnique>>>();

  for (const session of sessions) {
    for (const window of REMINDER_WINDOWS) {
      const dueFrom = new Date(session.scheduledStart.getTime() - window.before);
      const isDue = now >= dueFrom && now < session.scheduledStart;
      if (!isDue) continue;

      summary.checked++;

      if (!settingsByTenant.has(session.tenantId)) {
        settingsByTenant.set(
          session.tenantId,
          await db.tenantSettings.upsert({
            where: { tenantId: session.tenantId },
            update: {},
            create: { tenantId: session.tenantId },
          })
        );
      }
      const settings = settingsByTenant.get(session.tenantId)!;
      if (!settings[window.settingKey]) {
        summary.skippedByToggle++;
        continue;
      }

      for (const link of session.students) {
        const already = await hasBeenSent(session.id, link.studentId, window.type);
        if (already) continue;

        await notifyStudent(window.type, session, link.student);
        summary.sent++;
      }
    }
  }

  return summary;
}
