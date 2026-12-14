import type { NotificationType } from "@/generated/prisma/enums";

export type ReminderSettingKey = "reminder24h" | "reminder1h" | "reminder5min";

export type ReminderWindow = {
  type: NotificationType;
  before: number;
  settingKey: ReminderSettingKey;
};

/** Ordered from widest to narrowest. */
export const REMINDER_WINDOWS: readonly ReminderWindow[] = [
  { type: "reminder_24h", before: 24 * 60 * 60 * 1000, settingKey: "reminder24h" },
  { type: "reminder_1h", before: 60 * 60 * 1000, settingKey: "reminder1h" },
  { type: "reminder_5min", before: 5 * 60 * 1000, settingKey: "reminder5min" },
];

/**
 * Returns the one reminder that is due right now for a session starting at
 * `start`, or null if none is.
 *
 * Every window is "open" for the whole period before the start time, so a
 * session booked 30 minutes ahead (or a cron tick that runs late) is inside
 * the 24h, 1h and 5-minute windows at once. Sending all of them would mail
 * the student three reminders in the same minute, two of them with wrong
 * wording ("tomorrow", "in an hour"). Only the narrowest open window is
 * current; the wider ones are stale and are skipped for good.
 */
export function currentReminderWindow(start: Date, now: Date): ReminderWindow | null {
  if (now >= start) return null;
  let current: ReminderWindow | null = null;
  for (const window of REMINDER_WINDOWS) {
    if (now.getTime() >= start.getTime() - window.before) {
      if (!current || window.before < current.before) current = window;
    }
  }
  return current;
}
