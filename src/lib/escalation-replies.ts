import type { SessionStatus } from "@/generated/prisma/enums";
import { STUDENT_ACTIVE_STATUSES } from "@/lib/session-rules";

/**
 * Access rule for showing a mentor's reply to the student who raised the
 * escalation. Kept free of database imports so it can be unit-tested
 * (see tests/escalation-replies.test.ts).
 *
 * Students have no accounts. The chat route returns an escalation's id only
 * in the response to the question that created it, and nothing else shows
 * escalation ids to students. So a caller must send both the meeting code
 * of the session (checked by requireJoinAccess) and the ids it was given;
 * only escalations that match both are returned.
 */

/** A join page tracks at most this many unanswered escalations at once. */
export const MAX_TRACKED_ESCALATIONS = 20;

const MAX_ID_LENGTH = 64;

/**
 * Replies can still be read once the session has ended, so a reply sent just
 * before the mentor ends the session still reaches the student.
 */
export const REPLY_READABLE_STATUSES: readonly SessionStatus[] = [...STUDENT_ACTIVE_STATUSES, "completed"];

/** Validates the request body's `ids`. Returns the unique ids, or null if the body is invalid. */
export function parseEscalationIds(ids: unknown): string[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_TRACKED_ESCALATIONS) return null;
  if (!ids.every((id) => typeof id === "string" && id.length > 0 && id.length <= MAX_ID_LENGTH)) return null;
  return [...new Set(ids as string[])];
}

/** The only escalations a caller may read: the given ids, and only within its own session. */
export function participantRepliesWhere(sessionId: string, ids: string[]) {
  return { sessionId, id: { in: ids } };
}
