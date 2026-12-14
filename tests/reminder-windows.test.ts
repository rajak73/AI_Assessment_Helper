import { test } from "node:test";
import assert from "node:assert/strict";
import { currentReminderWindow } from "../src/lib/reminder-windows";

const MIN = 60_000;
const start = new Date("2026-12-15T10:00:00Z");
const at = (minutesBefore: number) => new Date(start.getTime() - minutesBefore * MIN);

test("no reminder more than 24h before start", () => {
  assert.equal(currentReminderWindow(start, at(24 * 60 + 1)), null);
});

test("24h reminder between 24h and 1h before start", () => {
  assert.equal(currentReminderWindow(start, at(24 * 60))?.type, "reminder_24h");
  assert.equal(currentReminderWindow(start, at(61))?.type, "reminder_24h");
});

test("1h reminder between 1h and 5 minutes before start", () => {
  assert.equal(currentReminderWindow(start, at(60))?.type, "reminder_1h");
  assert.equal(currentReminderWindow(start, at(6))?.type, "reminder_1h");
});

test("a session booked 30 minutes out only gets the 1h reminder, not 24h too", () => {
  // Before the fix, this moment was inside the 24h AND 1h windows and both
  // reminders went out together.
  assert.equal(currentReminderWindow(start, at(30))?.type, "reminder_1h");
});

test("a late cron tick 3 minutes before start sends only the 5-minute reminder", () => {
  assert.equal(currentReminderWindow(start, at(3))?.type, "reminder_5min");
});

test("no reminder at or after the start time", () => {
  assert.equal(currentReminderWindow(start, start), null);
  assert.equal(currentReminderWindow(start, new Date(start.getTime() + MIN)), null);
});
