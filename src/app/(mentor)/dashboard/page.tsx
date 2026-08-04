import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { StatTile } from "@/components/ui/StatTile";
import { Pill } from "@/components/ui/Pill";
import { getSessionsForDashboard, getLiveSessionEscalations } from "@/lib/data";
import { statusMeta } from "@/lib/format";
import { auth } from "@/auth";

export const metadata = { title: "Dashboard — Guidance OS" };
export const dynamic = "force-dynamic";

function formatSchedule(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default async function DashboardPage() {
  const session = await auth();
  const tenantId = session!.user.tenantId;
  const firstName = session!.user.name?.split(" ")[0] ?? "there";

  const [sessions, { session: live, escalations }] = await Promise.all([
    getSessionsForDashboard(tenantId),
    getLiveSessionEscalations(tenantId),
  ]);

  const totalStudents = sessions.reduce((sum, s) => sum + s.invitedCount, 0);
  const liveDashboardRow = sessions.find((s) => s.id === live?.id);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <div className="font-display text-[26px] text-balance">
            Good evening, {firstName}
          </div>
          <div className="mt-1 text-[13.5px] text-ink-soft">
            {sessions.length} sessions on the calendar
            {live ? ", 1 live right now" : ""} · live data from Postgres
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-[210px] rounded-lg border border-border bg-paper-raised px-3 py-2 text-[13px] text-ink-faint">
            Search sessions…
          </div>
          <Button variant="ghost">Upload roster</Button>
          <Link href="/sessions/new">
            <Button variant="primary">+ New session</Button>
          </Link>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <StatTile
          label="Sessions scheduled"
          value={String(sessions.length)}
          spark={[20, 17, 19, 12, 14, 7, 4]}
        />
        <StatTile
          label="Students invited"
          value={String(totalStudents)}
          spark={[18, 16, 14, 15, 10, 9, 3]}
        />
        <StatTile
          label="Live sessions"
          value={live ? "1" : "0"}
          deltaTone="up"
        />
        <StatTile
          label="Escalated questions"
          value={String(escalations.length)}
          delta={escalations.length > 0 ? "needs reply" : undefined}
          deltaTone="warn"
          alert={escalations.length > 0}
        />
      </div>

      {live && liveDashboardRow && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-live/40 bg-gradient-to-b from-live-soft to-paper-raised p-5">
          <div className="flex items-center gap-4">
            <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-live shadow-[0_0_0_4px_rgba(185,118,28,0.2)] motion-reduce:animate-none" />
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-live">
                Live now
              </div>
              <div className="font-display text-[18.5px]">{live.title}</div>
              <div className="mt-0.5 text-[12.5px] text-ink-soft">
                JD: {live.jobDescriptionTitle} ·{" "}
                <b className="tabnum font-mono text-ink">
                  {liveDashboardRow.joinedCount}
                </b>{" "}
                / {liveDashboardRow.invitedCount} joined
              </div>
            </div>
          </div>
          <Link href="/sessions/live">
            <Button variant="ghost">Monitor session</Button>
          </Link>
        </div>
      )}

      <div className="mb-3 flex items-center justify-between">
        <div className="font-display text-[18px]">
          Upcoming &amp; recent sessions
        </div>
        <Link
          href="/sessions/report"
          className="text-[12.5px] font-semibold text-accent-ink"
        >
          View all →
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-paper-raised">
        <div className="grid grid-cols-[2.3fr_1.1fr_0.9fr_0.9fr_0.9fr] gap-3 bg-border-soft px-5 py-2.5 text-[11px] font-bold uppercase tracking-wide text-ink-faint">
          <div>Session</div>
          <div>Schedule</div>
          <div>Invited / Joined</div>
          <div>Status</div>
          <div />
        </div>
        {sessions.length === 0 && (
          <div className="px-5 py-8 text-center text-[13px] text-ink-faint">
            No sessions yet — create one to get started.
          </div>
        )}
        {sessions.map((s) => {
          const meta = statusMeta(s.status);
          const action =
            s.status === "live"
              ? { href: "/sessions/live", label: "Monitor →" }
              : s.status === "completed"
                ? { href: "/sessions/report", label: "Report →" }
                : { href: "/sessions/new", label: "Continue →" };
          return (
            <div
              key={s.id}
              className="grid grid-cols-[2.3fr_1.1fr_0.9fr_0.9fr_0.9fr] items-center gap-3 border-t border-border-soft px-5 py-3.5 hover:bg-accent-soft/40"
            >
              <div>
                <div className="text-[13.5px] font-semibold">{s.title}</div>
                <div className="mt-0.5 text-[12px] text-ink-faint">
                  JD: {s.jobDescriptionTitle}
                </div>
              </div>
              <div className="tabnum font-mono text-[12.5px] text-ink-soft">
                {formatSchedule(s.scheduledStart)}
              </div>
              <div className="tabnum font-mono text-[12.5px] text-ink-soft">
                {s.invitedCount} / {s.joinedCount || "—"}
              </div>
              <div>
                <Pill tone={meta.tone}>{meta.label}</Pill>
              </div>
              <Link
                href={action.href}
                className="justify-self-end text-[12px] font-semibold text-accent-ink hover:underline"
              >
                {action.label}
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
