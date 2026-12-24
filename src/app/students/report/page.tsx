import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getStudentReportForCompletedSession } from "@/lib/data";
import { generateSkillFeedback } from "@/lib/ai-mentor";
import { computePlacementReadiness } from "@/lib/placement-readiness";

export const metadata = { title: "Your session report — Guidance OS" };
export const dynamic = "force-dynamic";

// Demo student — swap for the authenticated student once auth lands.
const DEMO_STUDENT_EMAIL = "karan@students.dev";

export default async function StudentReportPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const authSession = await auth();
  if (!authSession) redirect("/login");
  const { email } = await searchParams;
  const data = await getStudentReportForCompletedSession(email || DEMO_STUDENT_EMAIL, authSession.user.tenantId);

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center text-[13.5px] text-ink-faint">
        No report available for this student yet.
      </div>
    );
  }

  const { session, row } = data;
  const firstName = row.student.name.split(" ")[0];

  const { skillGap, suggestions } = await generateSkillFeedback(
    {
      title: session.title,
      description: session.description,
      jobDescription: session.jobDescription,
    },
    {
      name: row.student.name,
      participationScore: row.participationScore,
      aiRemarks: row.aiRemarks ?? "",
    }
  );

  const readiness = computePlacementReadiness({
    skillGap,
    participationScore: row.participationScore,
    communication: row.communication,
    engagement: row.engagement,
  });

  return (
    <div className="mx-auto max-w-[760px] px-6 py-9 pb-20">
      <div className="mb-[30px] text-center">
        <div className="text-[11.5px] font-bold uppercase tracking-wide text-ink-faint">
          Session report · {session.title}
        </div>
        <div className="mt-2 font-display text-[25px] text-balance">
          Nice work today, {firstName}
        </div>
        <div className="mt-1.5 text-[13px] text-ink-soft">
          Here&apos;s how your session went, and where to focus next.
        </div>
      </div>

      <div className="mb-[26px] grid grid-cols-3 gap-3">
        <ScoreTile
          label="Participation"
          value={String(row.participationScore ?? "—")}
          suffix={row.participationScore ? "/100" : undefined}
          tag={row.participationScore && row.participationScore >= 80 ? "Strong" : "Adequate"}
        />
        <ScoreTile
          label="Communication"
          value={row.communication ?? "—"}
          tag={row.communication === "strong" ? "Clear & on-topic" : "Noted"}
        />
        <ScoreTile
          label="Engagement"
          value={row.engagement ?? "—"}
          tag={`Asked ${row.questionsAsked} question${row.questionsAsked === 1 ? "" : "s"}`}
        />
      </div>

      <div className="mb-4 flex items-center justify-between rounded-2xl border border-accent bg-accent-soft px-6 py-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wide text-accent-ink">
            Placement readiness
          </div>
          <div className="mt-0.5 text-[13px] text-ink-soft">
            Skill match, participation, and communication combined into one score.
          </div>
        </div>
        <div className="text-right">
          <div className="tabnum font-mono text-[28px] font-semibold text-accent-ink">
            {readiness.score}
          </div>
          <div className="text-[11.5px] font-semibold text-accent-ink">{readiness.label}</div>
        </div>
      </div>

      <Card title="🎙 AI Mentor's remarks">
        <p className="border-l-[3px] border-accent pl-3.5 text-[13.5px] italic leading-relaxed text-ink">
          &quot;{row.aiRemarks}&quot;
        </p>
      </Card>

      <Card title="🎯 Skill match vs. Job Description">
        <p className="-mt-1 mb-3.5 text-[13px] text-ink-soft">
          {session.jobDescriptionTitle} — AI-generated from your session
          performance, based on what you demonstrated today.
        </p>
        <div className="flex flex-col">
          {skillGap.map((s, i) => (
            <div
              key={s.skill}
              className={`flex items-center gap-3 py-2.5 ${i > 0 ? "border-t border-border-soft" : ""}`}
            >
              <div className="w-[150px] shrink-0 text-[13px] font-semibold">
                {s.skill}
              </div>
              <div className="h-[7px] flex-1 overflow-hidden rounded-full bg-border-soft">
                <span
                  className="block h-full rounded-full bg-accent"
                  style={{ width: `${s.pct}%` }}
                />
              </div>
              <div className="tabnum w-[34px] shrink-0 text-right font-mono text-xs text-ink-faint">
                {s.pct}%
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="📈 Suggestions to improve">
        <ul className="flex flex-col gap-2.5">
          {suggestions.map((s) => (
            <li key={s} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-soft">
              <span className="shrink-0 font-bold text-accent">→</span>
              {s}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="🕒 Attendance">
        <AttendRow
          label="Joined"
          value={row.joinTime ? new Intl.DateTimeFormat("en-IN", { timeStyle: "short" }).format(row.joinTime) : "—"}
        />
        <AttendRow
          label="Left"
          value={row.leaveTime ? new Intl.DateTimeFormat("en-IN", { timeStyle: "short" }).format(row.leaveTime) : "—"}
        />
        <AttendRow label="Speaking time" value={`${Math.floor(row.speakingSeconds / 60)}m ${row.speakingSeconds % 60}s`} />
        <AttendRow label="Questions asked" value={String(row.questionsAsked)} />
      </Card>

      <div className="mt-6 flex justify-center gap-2.5">
        <button className="rounded-lg border border-border bg-paper-raised px-4 py-2.5 text-[13.5px] font-semibold">
          Download PDF
        </button>
        <Link
          href={`/students/roadmap?email=${encodeURIComponent(row.student.email)}`}
          className="rounded-lg bg-accent px-4 py-2.5 text-[13.5px] font-semibold text-white hover:bg-accent-ink"
        >
          View your learning roadmap →
        </Link>
      </div>
    </div>
  );
}

function ScoreTile({
  label,
  value,
  suffix,
  tag,
}: {
  label: string;
  value: string;
  suffix?: string;
  tag: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-paper-raised p-4 text-center">
      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="tabnum mt-1.5 font-mono text-[26px] font-semibold capitalize">
        {value}
        {suffix && <small className="text-[13px] text-ink-faint">{suffix}</small>}
      </div>
      <span className="mt-1.5 inline-block rounded-full bg-good-soft px-2.5 py-0.5 text-[11px] font-bold text-good">
        {tag}
      </span>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 rounded-2xl border border-border bg-paper-raised p-6">
      <div className="mb-2.5 flex items-center gap-2 font-display text-[16.5px]">
        {title}
      </div>
      {children}
    </div>
  );
}

function AttendRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-t border-border-soft py-2 text-[13px] first:border-t-0">
      <span>{label}</span>
      <b className="tabnum font-mono">{value}</b>
    </div>
  );
}
