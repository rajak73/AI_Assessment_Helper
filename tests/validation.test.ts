import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeEmail } from "../src/lib/email";
import { isAdminRole } from "../src/lib/roles";
import { parseSettingsUpdate } from "../src/lib/settings-validation";
import { rateLimit, resetRateLimits } from "../src/lib/rate-limit";

test("normalizeEmail trims and lower-cases", () => {
  assert.equal(normalizeEmail("  Ana@Example.COM "), "ana@example.com");
});

test("only institution and platform admins are admins", () => {
  assert.equal(isAdminRole("institution_admin"), true);
  assert.equal(isAdminRole("platform_admin"), true);
  assert.equal(isAdminRole("mentor"), false);
  assert.equal(isAdminRole(undefined), false);
});

test("parseSettingsUpdate keeps valid fields and ignores unknown ones", () => {
  const result = parseSettingsUpdate({ reminder24h: false, lowTurnoutThresholdPct: 20, tenantId: "other" });
  assert.deepEqual(result, { ok: true, data: { reminder24h: false, lowTurnoutThresholdPct: 20 } });
});

test("parseSettingsUpdate rejects wrong types and out-of-range values", () => {
  assert.equal(parseSettingsUpdate(null).ok, false);
  assert.equal(parseSettingsUpdate({ reminder1h: "yes" }).ok, false);
  assert.equal(parseSettingsUpdate({ recordingRetentionDays: -1 }).ok, false);
  assert.equal(parseSettingsUpdate({ lowTurnoutThresholdPct: 101 }).ok, false);
  assert.equal(parseSettingsUpdate({ recordingConsentMode: "never" }).ok, false);
});

test("rateLimit allows up to the limit, then blocks until the window resets", () => {
  resetRateLimits();
  const now = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(rateLimit("k", 3, 60_000, now).ok, true);
  const blocked = rateLimit("k", 3, 60_000, now + 1000);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.retryAfterSeconds, 59);
  assert.equal(rateLimit("k", 3, 60_000, now + 60_000).ok, true);
});
