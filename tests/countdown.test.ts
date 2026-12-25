import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCountdown, lobbyProgress, secondsUntil, LOBBY_WINDOW_SECONDS } from "../src/lib/countdown";

const start = "2026-12-26T09:30:00.000Z";
const at = (iso: string) => new Date(iso).getTime();

test("secondsUntil counts down to the scheduled start and stops at zero", () => {
  assert.equal(secondsUntil(start, at("2026-12-26T09:25:30.000Z")), 270);
  assert.equal(secondsUntil(start, at("2026-12-26T09:29:59.400Z")), 1);
  assert.equal(secondsUntil(start, at("2026-12-26T09:30:00.000Z")), 0);
  assert.equal(secondsUntil(start, at("2026-12-26T10:00:00.000Z")), 0);
});

test("the lobby ring fills over the last ten minutes", () => {
  assert.equal(lobbyProgress(3 * LOBBY_WINDOW_SECONDS), 0);
  assert.equal(lobbyProgress(LOBBY_WINDOW_SECONDS), 0);
  assert.equal(lobbyProgress(LOBBY_WINDOW_SECONDS / 2), 0.5);
  assert.equal(lobbyProgress(0), 1);
});

test("formatCountdown fits the distance to the start", () => {
  assert.equal(formatCountdown(0), "00:00");
  assert.equal(formatCountdown(249), "04:09");
  assert.equal(formatCountdown(3909), "1:05:09");
  assert.equal(formatCountdown(2 * 86_400 + 3 * 3600 + 59), "2d 3h");
});
