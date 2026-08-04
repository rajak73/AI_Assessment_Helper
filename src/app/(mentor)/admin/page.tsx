import { getOrgMentors, getOrgStats } from "@/lib/data";
import { Button } from "@/components/ui/Button";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Admin console — Guidance OS" };
export const dynamic = "force-dynamic";

const ADMIN_NAV = [
  "Overview",
  "Mentors",
  "Cohorts",
  "All sessions",
  "Usage & billing",
  "Compliance",
  "Settings",
];

export default async function AdminConsolePage() {
  const session = await auth();
  const tenantId = session!.user.tenantId;

  const [orgMentors, tenant, stats, settings] = await Promise.all([
    getOrgMentors(tenantId),
    db.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
    getOrgStats(tenantId),
    db.tenantSettings.upsert({ where: { tenantId }, update: {}, create: { tenantId } }),
  ]);
  const activeMentors = orgMentors.filter((m) => m.active).length;

  return (
    <div className="mx-auto grid max-w-[1180px] grid-cols-1 overflow-hidden rounded-2xl border border-border md:grid-cols-[210px_1fr]">
      <aside className="border-r border-border bg-paper-raised p-5">
        <div className="px-2 pb-4 font-display text-[15.5px]">
          {tenant.name}
          <span className="mt-0.5 block text-[11px] font-sans font-semibold capitalize text-ink-faint">
            {tenant.planTier} plan
          </span>
        </div>
        {ADMIN_NAV.map((item, i) => (
          <div
            key={item}
            className={`mb-0.5 rounded-md px-2.5 py-2 text-[13px] ${
              i === 0
                ? "bg-accent-soft font-semibold text-accent-ink"
                : "text-ink-soft"
            }`}
          >
            {item}
          </div>
        ))}
      </aside>

      <div className="p-7">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-display text-[21px]">Organization overview</div>
            <div className="mt-0.5 text-[12.5px] text-ink-faint">
              {orgMentors.length} mentors · {activeMentors} active this period · region: {tenant.region}
            </div>
          </div>
          <Button variant="primary">+ Invite mentor</Button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <ATile label="Sessions this month" value={String(stats.sessionsThisMonth)} />
          <ATile label="Students reached" value={stats.studentsReached.toLocaleString("en-IN")} />
          <ATile label="Avg attendance" value={`${stats.avgAttendancePct}%`} />
          <ATile
            label="Open escalations"
            value={String(stats.openEscalations)}
            alert={stats.openEscalations > 0}
          />
        </div>

        <div className="mb-5 rounded-xl border border-border-soft bg-border-soft/40 p-[18px] text-[12px] text-ink-faint">
          Usage-based billing isn&apos;t implemented yet — deferred per the BRD&apos;s
          scope (see &quot;Out of Scope&quot;). This card will show real
          student-session quota usage once plans/billing are built.
        </div>

        <div className="mb-2.5 font-display text-[16.5px]">Mentors</div>
        <div className="mb-[22px] overflow-x-auto rounded-xl border border-border">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr] gap-2.5 bg-border-soft px-[18px] py-2.5 text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
              <div>Mentor</div>
              <div>Sessions (30d)</div>
              <div>Avg attendance</div>
              <div>Avg CSAT</div>
              <div>Status</div>
            </div>
            {orgMentors.map((m) => (
              <div
                key={m.name}
                className="grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr] items-center gap-2.5 border-t border-border-soft px-[18px] py-3 text-[13px]"
              >
                <div>
                  <div className="font-semibold">{m.name}</div>
                  <div className="text-[11px] text-ink-faint">{m.track}</div>
                </div>
                <div className="tabnum font-mono">{m.sessions30d}</div>
                <div className="tabnum font-mono">{m.avgAttendance ? `${m.avgAttendance}%` : "—"}</div>
                <div className="tabnum font-mono">{m.avgCsat ?? "—"}</div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      m.active ? "" : "text-ink-faint"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${m.active ? "bg-good" : "bg-ink-faint"}`}
                    />
                    {m.active ? "Active" : "No sessions yet"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-2.5 font-display text-[16.5px]">
          Compliance &amp; data residency
        </div>
        <div className="rounded-xl border border-border px-[18px]">
          <CRow
            label="Recording consent"
            value={settings.recordingConsentMode === "blanket_consent" ? "Institutional blanket" : "Required every session"}
          />
          <CRow label="Data region" value={settings.dataRegion} />
          <CRow label="Recording retention" value={`${settings.recordingRetentionDays} days`} />
        </div>
        <div className="mt-2 text-[11px] text-ink-faint">
          Configured in <a href="/settings" className="underline">Settings</a>.
        </div>
      </div>
    </div>
  );
}

function ATile({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className={`rounded-xl border p-3.5 ${alert ? "border-critical/40" : "border-border"}`}>
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className={`tabnum mt-1.5 font-mono text-[20px] font-semibold ${alert ? "text-critical" : ""}`}>
        {value}
      </div>
    </div>
  );
}

function CRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-t border-border-soft py-3 text-[13px] first:border-t-0">
      <span>{label}</span>
      <span className="rounded-full bg-good-soft px-2.5 py-0.5 text-[11px] font-bold text-good">
        {value}
      </span>
    </div>
  );
}
