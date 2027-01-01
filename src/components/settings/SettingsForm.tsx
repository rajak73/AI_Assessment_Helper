"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/Switch";

type Settings = {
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
};

export function SettingsForm({ initial, canEdit = true }: { initial: Settings; canEdit?: boolean }) {
  const [settings, setSettings] = useState<Settings>(initial);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setSavedAt(null);
    setSaveError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSavedAt(Date.now());
      } else {
        const data = await res.json().catch(() => null);
        setSaveError(data?.error || "Could not save settings. Try again.");
      }
    } catch {
      setSaveError("Could not save settings. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-4 rounded-2xl border border-border bg-paper-raised p-6">
        <div className="font-display text-base">Reminder notifications</div>
        <div className="mb-4 mt-0.5 text-xs text-ink-faint">
          Sent to students automatically before each session: by email, and
          by SMS to students with a phone number.
        </div>

        <ToggleRow
          label="24 hours before"
          sub="Email + SMS"
          checked={settings.reminder24h}
          onChange={(v) => set("reminder24h", v)}
        />
        <ToggleRow
          label="1 hour before"
          sub="Email + SMS"
          checked={settings.reminder1h}
          onChange={(v) => set("reminder1h", v)}
        />
        <ToggleRow
          label="5 minutes before"
          sub="Email + SMS"
          checked={settings.reminder5min}
          onChange={(v) => set("reminder5min", v)}
        />
        <ToggleRow
          label="Mentor notified of escalations"
          sub="Real-time, during live session"
          checked={settings.escalationNotify}
          onChange={(v) => set("escalationNotify", v)}
        />
      </div>

      <div className="mb-4 rounded-2xl border border-border bg-paper-raised p-6">
        <div className="font-display text-base">Recording &amp; compliance</div>
        <div className="mb-4 mt-0.5 text-xs text-ink-faint">
          Applies to all sessions across the organization.
        </div>

        <SelectRow label="Recording consent">
          <select
            value={settings.recordingConsentMode}
            onChange={(e) => set("recordingConsentMode", e.target.value)}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option value="required_every_session">Required every session</option>
            <option value="blanket_consent">Institutional blanket consent</option>
          </select>
        </SelectRow>
        <SelectRow label="Data region">
          <select
            value={settings.dataRegion}
            onChange={(e) => set("dataRegion", e.target.value)}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option>India (Mumbai)</option>
            <option>EU (Frankfurt)</option>
            <option>US (Virginia)</option>
          </select>
        </SelectRow>
        <SelectRow label="Recording retention">
          <select
            value={settings.recordingRetentionDays}
            onChange={(e) => set("recordingRetentionDays", Number(e.target.value))}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option value={90}>90 days</option>
            <option value={180}>180 days</option>
            <option value={365}>1 year</option>
          </select>
        </SelectRow>
      </div>

      <div className="mb-4 rounded-2xl border border-border bg-paper-raised p-6">
        <div className="font-display text-base">Waiting-room defaults</div>
        <div className="mb-4 mt-0.5 text-xs text-ink-faint">
          Applied to new sessions unless a mentor overrides them.
        </div>

        <SelectRow label="Base wait time">
          <select
            value={settings.waitingRoomBaseMinutes}
            onChange={(e) => set("waitingRoomBaseMinutes", Number(e.target.value))}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option value={3}>3 minutes</option>
            <option value={5}>5 minutes</option>
            <option value={7}>7 minutes</option>
          </select>
        </SelectRow>
        <SelectRow label="Max extension">
          <select
            value={settings.waitingRoomExtensionMinutes}
            onChange={(e) => set("waitingRoomExtensionMinutes", Number(e.target.value))}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option value={0}>None</option>
            <option value={2}>+2 minutes</option>
            <option value={5}>+5 minutes</option>
          </select>
        </SelectRow>
        <SelectRow label="Low-turnout threshold (async fallback)">
          <select
            value={settings.lowTurnoutThresholdPct}
            onChange={(e) => set("lowTurnoutThresholdPct", Number(e.target.value))}
            className="rounded-md border border-border bg-paper px-2.5 py-1.5 text-[12.5px]"
          >
            <option value={5}>5% of invited</option>
            <option value={10}>10% of invited</option>
            <option value={20}>20% of invited</option>
          </select>
        </SelectRow>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving || !canEdit}
          className="rounded-lg bg-accent px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-accent-ink disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        {savedAt && (
          <span className="text-[12.5px] text-good">Saved to database ✓</span>
        )}
        {saveError && <span className="text-[12.5px] text-critical">{saveError}</span>}
        {!canEdit && (
          <span className="text-[12.5px] text-ink-faint">
            Only institution admins can change organization settings.
          </span>
        )}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  sub,
  checked,
  onChange,
}: {
  label: string;
  sub: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-border-soft py-2.5 first:border-t-0">
      <div>
        <div className="text-[13px] font-semibold">{label}</div>
        <div className="mt-0.5 text-[11.5px] text-ink-faint">{sub}</div>
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

function SelectRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-t border-border-soft py-2.5 text-[13px] first:border-t-0">
      <span>{label}</span>
      {children}
    </div>
  );
}
