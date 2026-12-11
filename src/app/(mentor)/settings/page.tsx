import { auth } from "@/auth";
import { db } from "@/lib/db";
import { SettingsForm } from "@/components/settings/SettingsForm";
import { isAdminRole } from "@/lib/roles";

export const metadata = { title: "Settings — Guidance OS" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await auth();
  const tenantId = session!.user.tenantId;

  const settings = await db.tenantSettings.upsert({
    where: { tenantId },
    update: {},
    create: { tenantId },
  });

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="font-display text-[22px]">Settings</div>
      <div className="mb-6 mt-1 text-[12.5px] text-ink-faint">
        Notification preferences and recording/compliance defaults for{" "}
        {session!.user.tenantName}.
      </div>

      <SettingsForm
        canEdit={isAdminRole(session!.user.role)}
        initial={{
          reminder24h: settings.reminder24h,
          reminder1h: settings.reminder1h,
          reminder5min: settings.reminder5min,
          escalationNotify: settings.escalationNotify,
          recordingConsentMode: settings.recordingConsentMode,
          dataRegion: settings.dataRegion,
          recordingRetentionDays: settings.recordingRetentionDays,
          waitingRoomBaseMinutes: settings.waitingRoomBaseMinutes,
          waitingRoomExtensionMinutes: settings.waitingRoomExtensionMinutes,
          lowTurnoutThresholdPct: settings.lowTurnoutThresholdPct,
        }}
      />
    </div>
  );
}
