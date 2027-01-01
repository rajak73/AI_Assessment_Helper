import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { PrintButton } from "@/components/ui/PrintButton";
import { Pill } from "@/components/ui/Pill";
import { getCompletedSessionReport, getNotificationSummary } from "@/lib/data";
import { ratingMeta, engagementMeta } from "@/lib/format";
import { TONE_LABEL } from "@/lib/mentor-tone";
import { auth } from "@/auth";

const TYPE_LABEL: Record<string, string> = {
  invite: "Invitations",
  reminder_24h: "24h reminders",
  reminder_1h: "1h reminders",
  reminder_5min: "5min reminders",
};

export const metadata = { title: "Session report — Guidance OS" };
export const dynamic = "force-dynamic";

const attendanceMeta = {
  joined: { tone: "good" as const, label: "Present" },
  reminded: { tone: "warn" as const, label: "Partial" },
  invited: { tone: "neutral" as const, label: "Absent" },
  no_show: { tone: "neutral" as const, label: "Absent" },
};

export default async function SessionReportPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const authSession = await auth();
  const { id } = await searchParams;
  // `?id=<sessionId>` picks one session's report; without it, the newest.
  const sessionId = typeof id === "string" && id ? id : undefined;
  const data = await getCompletedSessionReport(authSession!.user.tenantId, sessionId);

  if (!data && sessionId) {
    return (
      <div className="py-16 text-center text-[13.5px] text-ink-faint">
        No completed session in your organization matches this link.{" "}
        <Link href="/sessions/report" className="font-semibold text-accent-ink underline">
          Open the latest report
        </Link>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-[13.5px] text-ink-faint">
        No completed sessions yet — reports appear here once a session ends.
      </div>
    );
  }

  const { session, report, studentRows } = data;
  const sorted = [...studentRows].sort(
    (a, b) => (b.participationScore ?? -1) - (a.participationScore ?? -1)
  );
  const notifications = await getNotificationSummary(session.id);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <div className="mb-1.5 text-xs text-ink-faint">
            Reports / {session.title}
          </div>
          <div className="font-display text-[24px]">Session report</div>
          <div className="mt-1 text-[12.5px] text-ink-soft">
            Completed{" "}
            {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
              session.actualStart ?? session.scheduledStart
            )}{" "}
            · AI Mentor tone: {TONE_LABEL[session.tone]}
          </div>
        </div>
        <div className="flex gap-2.5 print:hidden">
          <a href={`/api/sessions/${session.id}/report.csv`} download className={buttonClass("ghost")}>
            Export CSV
          </a>
          <PrintButton>Print or save as PDF</PrintButton>
        </div>
      </div>

      {report && (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3.5 sm:grid-cols-5">
            <RStat label="Invited" value={String(report.invitedCount)} />
            <RStat label="Joined" value={String(report.joinedCount)} />
            <RStat label="Attendance" value={`${report.attendancePct}%`} />
            <RStat label="Questions asked" value={String(report.questionsAsked)} />
            <RStat
              label="Avg. participation"
              value={String(
                Math.round(
                  studentRows
                    .filter((r) => r.participationScore !== null)
                    .reduce((sum, r) => sum + (r.participationScore ?? 0), 0) /
                    Math.max(1, studentRows.filter((r) => r.participationScore !== null).length)
                )
              )}
            />
          </div>

          <div className="mb-[22px] rounded-xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
            <div className="font-display text-[16.5px]">Key discussion topics</div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {report.keyTopics.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-accent-soft px-2.5 py-1.5 text-[11.5px] font-semibold text-accent-ink"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="mb-[22px] rounded-xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
        <div className="font-display text-[16.5px]">Invitations &amp; reminders sent</div>
        {notifications.total === 0 ? (
          <p className="mt-1.5 text-[12.5px] text-ink-faint">
            Nothing sent yet for this session.
          </p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-4">
            {Object.entries(notifications.byType).map(([type, counts]) => (
              <div key={type} className="text-[12.5px]">
                <div className="font-semibold">{TYPE_LABEL[type] ?? type}</div>
                <div className="mt-0.5 text-ink-faint">
                  {counts.sent > 0 && <span className="text-good">{counts.sent} sent</span>}
                  {counts.sent > 0 && (counts.simulated > 0 || counts.failed > 0) && " · "}
                  {counts.simulated > 0 && <span>{counts.simulated} simulated</span>}
                  {counts.simulated > 0 && counts.failed > 0 && " · "}
                  {counts.failed > 0 && <span className="text-critical">{counts.failed} failed</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mb-0.5 font-display text-[16.5px]">
        Individual student reports
      </div>
      <div className="mb-2.5 text-xs text-ink-faint">
        {studentRows.length} students · sorted by participation score
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-paper-raised">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-[1.6fr_1fr_0.9fr_0.9fr_0.9fr_1.6fr] gap-3 bg-border-soft px-[18px] py-2.5 text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
            <div>Student</div>
            <div>Attendance</div>
            <div>Score</div>
            <div>Communication</div>
            <div>Engagement</div>
            <div>AI remarks</div>
          </div>
          {sorted.map((s) => {
            const att = attendanceMeta[s.inviteStatus];
            return (
              <div
                key={s.id}
                className="grid grid-cols-[1.6fr_1fr_0.9fr_0.9fr_0.9fr_1.6fr] items-center gap-3 border-t border-border-soft px-[18px] py-3.5 hover:bg-accent-soft/30"
              >
                <div className="text-[13px] font-semibold">{s.student.name}</div>
                <div>
                  <Pill tone={att.tone}>{att.label}</Pill>
                </div>
                <div className="tabnum font-mono font-semibold">
                  {s.participationScore ?? "—"}
                </div>
                <div>
                  {s.communication ? (
                    <Pill tone={ratingMeta[s.communication].tone}>
                      {ratingMeta[s.communication].label}
                    </Pill>
                  ) : (
                    <span className="text-ink-faint">—</span>
                  )}
                </div>
                <div>
                  {s.engagement ? (
                    <Pill tone={engagementMeta[s.engagement].tone}>
                      {engagementMeta[s.engagement].label}
                    </Pill>
                  ) : (
                    <span className="text-ink-faint">—</span>
                  )}
                </div>
                <div className="text-[12px] leading-relaxed text-ink-soft">
                  {s.aiRemarks}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function RStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-paper-raised px-4 py-3.5">
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="tabnum mt-1.5 font-mono text-[21px] font-semibold">
        {value}
      </div>
    </div>
  );
}
