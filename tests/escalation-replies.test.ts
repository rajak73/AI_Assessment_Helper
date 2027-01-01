import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_TRACKED_ESCALATIONS,
  REPLY_READABLE_STATUSES,
  parseEscalationIds,
  participantRepliesWhere,
} from "../src/lib/escalation-replies";

test("parseEscalationIds accepts a list of ids and drops duplicates", () => {
  assert.deepEqual(parseEscalationIds(["a", "b", "a"]), ["a", "b"]);
});

test("parseEscalationIds rejects anything but a non-empty list of short strings", () => {
  for (const bad of [undefined, null, "a", 1, {}, [], [1], [""], ["a", null], ["x".repeat(65)]]) {
    assert.equal(parseEscalationIds(bad), null, JSON.stringify(bad));
  }
});

test("parseEscalationIds caps how many ids one request may ask about", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);
  assert.equal(parseEscalationIds(ids(MAX_TRACKED_ESCALATIONS))?.length, MAX_TRACKED_ESCALATIONS);
  assert.equal(parseEscalationIds(ids(MAX_TRACKED_ESCALATIONS + 1)), null);
});

test("a caller only reads the escalations it names, and only in its own session", () => {
  assert.deepEqual(participantRepliesWhere("session-1", ["e1", "e2"]), {
    sessionId: "session-1",
    id: { in: ["e1", "e2"] },
  });
});

test("replies stay readable after the session ends, but not for drafts or failed sessions", () => {
  for (const status of ["scheduled", "waiting", "live", "completed"] as const) {
    assert.equal(REPLY_READABLE_STATUSES.includes(status), true, status);
  }
  for (const status of ["draft", "pending_approval", "failed"] as const) {
    assert.equal(REPLY_READABLE_STATUSES.includes(status), false, status);
  }
});
