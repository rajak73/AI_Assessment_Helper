import { test } from "node:test";
import assert from "node:assert/strict";
import { mentorStats } from "../src/lib/mentor-stats";

const now = Date.parse("2026-12-24T00:00:00Z");
const daysAgo = (n: number) => new Date(now - n * 24 * 60 * 60 * 1000);
const mentors = [
  { id: "a", name: "Asha", track: "Backend" },
  { id: "b", name: "Bilal", track: null },
];

test("each mentor gets only their own sessions and attendance", () => {
  const rows = mentorStats(
    mentors,
    [
      { createdById: "a", scheduledStart: daysAgo(2) },
      { createdById: "a", scheduledStart: daysAgo(90) },
      { createdById: "b", scheduledStart: daysAgo(31) },
    ],
    [
      { createdById: "a", score: 80 },
      { createdById: "a", score: 65 },
      { createdById: "a", score: null },
      { createdById: "b", score: null },
    ],
    now
  );
  assert.deepEqual(rows, [
    { name: "Asha", track: "Backend", sessions30d: 1, avgAttendance: 67, avgCsat: 3.7, active: true },
    { name: "Bilal", track: "", sessions30d: 0, avgAttendance: 0, avgCsat: null, active: true },
  ]);
});

test("a mentor with no sessions has no figures and is not active", () => {
  assert.deepEqual(mentorStats([mentors[0]], [], [], now), [
    { name: "Asha", track: "Backend", sessions30d: 0, avgAttendance: null, avgCsat: null, active: false },
  ]);
});

test("a score of 0 counts as attended", () => {
  const [row] = mentorStats([mentors[0]], [], [{ createdById: "a", score: 0 }], now);
  assert.equal(row.avgAttendance, 100);
  assert.equal(row.avgCsat, 0);
});
