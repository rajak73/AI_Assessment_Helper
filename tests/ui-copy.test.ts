import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "../src/app/page";
import LiveSessionPage from "../src/app/(mentor)/sessions/live/page";
import { SettingsForm } from "../src/components/settings/SettingsForm";

/*
 * Screen text has to match what the app does (README, "Optional
 * integrations"): reminders go by email and SMS, never WhatsApp; LiveKit only
 * issues tokens, so there is no audio/video room; and the screens read the
 * database, not mock fixtures.
 */

const settings = {
  reminder24h: true,
  reminder1h: true,
  reminder5min: true,
  escalationNotify: true,
  recordingConsentMode: "required_every_session",
  dataRegion: "India (Mumbai)",
  recordingRetentionDays: 90,
  waitingRoomBaseMinutes: 5,
  waitingRoomExtensionMinutes: 5,
  lowTurnoutThresholdPct: 40,
};

test("the reminder settings name email and SMS, the channels notifyStudent uses", () => {
  const html = renderToStaticMarkup(createElement(SettingsForm, { initial: settings }));
  assert.equal(html.split("Email + SMS").length - 1, 3);
  assert.doesNotMatch(html, /whatsapp/i);
});

test("the home page does not call the app a prototype on mock data", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.doesNotMatch(html, /prototype|mock fixtures|wiring to a backend/i);
  assert.doesNotMatch(html, /live transcript/i);
  assert.match(html, /PostgreSQL database/);
});

test("the live monitor labels the LiveKit dot as keys, not as an A/V room", () => {
  const html = renderToStaticMarkup(createElement(LiveSessionPage));
  assert.match(html, /LiveKit keys \(no A\/V room yet\)/);
  assert.doesNotMatch(html, />A\/V room</);
});

test("the join page does not report an A/V room connection", () => {
  // The in-session header only renders after "Join now", so this checks the source.
  const source = readFileSync("src/app/join/page.tsx", "utf8");
  assert.doesNotMatch(source, /A\/V room connected/);
  assert.doesNotMatch(source, /label="Room"/);
  assert.match(source, /chat only, no audio\/video room/);
});
