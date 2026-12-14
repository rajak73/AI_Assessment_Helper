/**
 * Validates a PUT /api/settings body. Unknown keys are ignored and every
 * known key is optional, but a present key must have the right type —
 * otherwise Prisma throws and the route answers with a 500.
 */
const BOOLEAN_KEYS = ["reminder24h", "reminder1h", "reminder5min", "escalationNotify"] as const;
const INT_KEYS = {
  recordingRetentionDays: [1, 3650],
  waitingRoomBaseMinutes: [0, 120],
  waitingRoomExtensionMinutes: [0, 120],
  lowTurnoutThresholdPct: [0, 100],
} as const;
const CONSENT_MODES = ["required_every_session", "blanket_consent"] as const;

export type SettingsUpdate = Partial<{
  reminder24h: boolean;
  reminder1h: boolean;
  reminder5min: boolean;
  escalationNotify: boolean;
  recordingConsentMode: string;
  dataRegion: string;
  recordingRetentionDays: number;
  waitingRoomBaseMinutes: number;
  waitingRoomExtensionMinutes: number;
  lowTurnoutThresholdPct: number;
}>;

export function parseSettingsUpdate(
  body: unknown
): { ok: true; data: SettingsUpdate } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Request body must be a JSON object" };
  }
  const input = body as Record<string, unknown>;
  const data: SettingsUpdate = {};

  for (const key of BOOLEAN_KEYS) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "boolean") return { ok: false, error: `${key} must be true or false` };
    data[key] = input[key] as boolean;
  }

  for (const [key, [min, max]] of Object.entries(INT_KEYS) as [keyof typeof INT_KEYS, readonly [number, number]][]) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      return { ok: false, error: `${key} must be a whole number between ${min} and ${max}` };
    }
    data[key] = value;
  }

  if (input.recordingConsentMode !== undefined) {
    if (!(CONSENT_MODES as readonly unknown[]).includes(input.recordingConsentMode)) {
      return { ok: false, error: `recordingConsentMode must be one of: ${CONSENT_MODES.join(", ")}` };
    }
    data.recordingConsentMode = input.recordingConsentMode as string;
  }

  if (input.dataRegion !== undefined) {
    if (typeof input.dataRegion !== "string" || !input.dataRegion.trim() || input.dataRegion.length > 100) {
      return { ok: false, error: "dataRegion must be a non-empty string" };
    }
    data.dataRegion = input.dataRegion.trim();
  }

  return { ok: true, data };
}
