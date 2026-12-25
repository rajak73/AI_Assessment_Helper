import type { SessionStatus } from "@/generated/prisma/enums";

/**
 * Pure business rules for session state changes, kept free of database
 * imports so they can be unit-tested (see tests/session-rules.test.ts).
 */

/** Only sessions still being set up can be approved into "scheduled". */
export const APPROVABLE_STATUSES: readonly SessionStatus[] = ["draft", "pending_approval"];

/** Sessions that haven't started yet can still be moved on the calendar. */
export const RESCHEDULABLE_STATUSES: readonly SessionStatus[] = ["draft", "pending_approval", "scheduled"];

/** A session that has started can be ended early by its mentor. */
export const ENDABLE_STATUSES: readonly SessionStatus[] = ["waiting", "live"];

/** Statuses in which students may talk to the AI Mentor through a join link. */
export const STUDENT_ACTIVE_STATUSES: readonly SessionStatus[] = ["scheduled", "waiting", "live"];

/**
 * A student may join a session's room only with the meeting code from their
 * invite link, and only while the session is open to students.
 */
export function canStudentJoin(
  session: { meetingRoomId: string; status: SessionStatus; deletedAt?: Date | null },
  meetingCode: string | null | undefined
): boolean {
  if (!meetingCode || session.deletedAt) return false;
  if (meetingCode.trim() !== session.meetingRoomId) return false;
  return STUDENT_ACTIVE_STATUSES.includes(session.status);
}

export const MAX_DURATION_MINUTES = 8 * 60;

export function canApprove(status: SessionStatus): boolean {
  return APPROVABLE_STATUSES.includes(status);
}

export function canReschedule(status: SessionStatus): boolean {
  return RESCHEDULABLE_STATUSES.includes(status);
}

export function canEnd(status: SessionStatus): boolean {
  return ENDABLE_STATUSES.includes(status);
}

/**
 * Validates a reschedule request body. Returns the parsed values, or an
 * error message suitable for a 400 response.
 */
export function parseSchedule(
  scheduledStart: unknown,
  durationMinutes: unknown
): { ok: true; start: Date; durationMinutes: number } | { ok: false; error: string } {
  if (typeof scheduledStart !== "string" || !scheduledStart) {
    return { ok: false, error: "scheduledStart is required" };
  }
  const start = new Date(scheduledStart);
  if (Number.isNaN(start.getTime())) {
    return { ok: false, error: "scheduledStart is not a valid date" };
  }
  if (
    typeof durationMinutes !== "number" ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > MAX_DURATION_MINUTES
  ) {
    return {
      ok: false,
      error: `durationMinutes must be a whole number between 1 and ${MAX_DURATION_MINUTES}`,
    };
  }
  return { ok: true, start, durationMinutes };
}
