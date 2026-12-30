import { test } from "node:test";
import assert from "node:assert/strict";
import { canApprove, canEnd, canReschedule, canStudentJoin, parseSchedule, MAX_DURATION_MINUTES } from "../src/lib/session-rules";

test("only draft and pending_approval sessions can be approved", () => {
  assert.equal(canApprove("draft"), true);
  assert.equal(canApprove("pending_approval"), true);
  for (const status of ["scheduled", "waiting", "live", "completed", "failed"] as const) {
    assert.equal(canApprove(status), false, status);
  }
});

test("started or finished sessions cannot be rescheduled", () => {
  assert.equal(canReschedule("scheduled"), true);
  assert.equal(canReschedule("draft"), true);
  for (const status of ["waiting", "live", "completed", "failed"] as const) {
    assert.equal(canReschedule(status), false, status);
  }
});

test("only a session that has started can be ended", () => {
  assert.equal(canEnd("waiting"), true);
  assert.equal(canEnd("live"), true);
  for (const status of ["draft", "pending_approval", "scheduled", "completed", "failed"] as const) {
    assert.equal(canEnd(status), false, status);
  }
});

test("parseSchedule accepts a valid date and duration", () => {
  const result = parseSchedule("2026-12-15T10:00:00.000Z", 60);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.start.toISOString(), "2026-12-15T10:00:00.000Z");
    assert.equal(result.durationMinutes, 60);
  }
});

test("parseSchedule rejects bad input", () => {
  assert.equal(parseSchedule(undefined, 60).ok, false);
  assert.equal(parseSchedule("not a date", 60).ok, false);
  assert.equal(parseSchedule("2026-12-15T10:00:00Z", 0).ok, false);
  assert.equal(parseSchedule("2026-12-15T10:00:00Z", -30).ok, false);
  assert.equal(parseSchedule("2026-12-15T10:00:00Z", 12.5).ok, false);
  assert.equal(parseSchedule("2026-12-15T10:00:00Z", "60").ok, false);
  assert.equal(parseSchedule("2026-12-15T10:00:00Z", MAX_DURATION_MINUTES + 1).ok, false);
});

test("students join a room only with its meeting code while it is open", () => {
  const session = { meetingRoomId: "room-abc", status: "live" as const, deletedAt: null };
  assert.equal(canStudentJoin(session, "room-abc"), true);
  assert.equal(canStudentJoin(session, " room-abc "), true);
  assert.equal(canStudentJoin(session, "room-xyz"), false);
  assert.equal(canStudentJoin(session, null), false);
  assert.equal(canStudentJoin(session, ""), false);
  assert.equal(canStudentJoin({ ...session, deletedAt: new Date() }, "room-abc"), false);
  for (const status of ["draft", "pending_approval", "completed", "failed"] as const) {
    assert.equal(canStudentJoin({ ...session, status }, "room-abc"), false, status);
  }
});
