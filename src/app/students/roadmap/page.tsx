import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getStudentReportForCompletedSession } from "@/lib/data";
import { generateSkillFeedback, generateLearningRoadmap } from "@/lib/ai-mentor";

export const metadata = { title: "Your learning roadmap — Guidance OS" };
export const dynamic = "force-dynamic";

const DEMO_STUDENT_EMAIL = "karan@students.dev";

export default async function LearningRoadmapPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const authSession = await auth();
  if (!authSession) redirect("/login");
  const { email } = await searchParams;
  const studentEmail = email || DEMO_STUDENT_EMAIL;

  const data = await getStudentReportForCompletedSession(studentEmail, authSession.user.tenantId);
  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center text-[13.5px] text-ink-faint">
        No roadmap available yet — this is generated from a completed session report.
      </div>
    );
  }

  const { session, row } = data;
  const firstName = row.student.name.split(" ")[0];

  const sessionContext = {
    title: session.title,
    description: session.description,
    jobDescription: session.jobDescription,
  };

  const skillFeedback = await generateSkillFeedback(sessionContext, {
    name: row.student.name,
    participationScore: row.participationScore,
    aiRemarks: row.aiRemarks ?? "",
  });

  const roadmap = await generateLearningRoadmap(
    sessionContext,
    { name: row.student.name },
    skillFeedback
  );

  const totalDays = roadmap.milestones.reduce((sum, m) => sum + m.durationDays, 0);

  return (
    <div className="mx-auto max-w-[760px] px-6 py-9 pb-20">
      <Link
        href={`/students/report?email=${encodeURIComponent(row.student.email)}`}
        className="text-[12.5px] font-semibold text-accent-ink"
      >
        ← Back to session report
      </Link>

      <div className="mb-[26px] mt-4 text-center">
        <div className="text-[11.5px] font-bold uppercase tracking-wide text-ink-faint">
          Learning roadmap · {session.jobDescriptionTitle || session.title}
        </div>
        <div className="mt-2 font-display text-[25px] text-balance">
          {firstName}&apos;s path forward
        </div>
        <div className="mt-1.5 text-[13px] text-ink-soft">
          {roadmap.summary}
        </div>
        <div className="mt-3 inline-block rounded-full bg-accent-soft px-3 py-1 text-[11.5px] font-bold text-accent-ink">
          ~{totalDays} days, {roadmap.milestones.length} milestones
        </div>
      </div>

      <div className="flex flex-col">
        {roadmap.milestones.map((m, i) => (
          <div key={m.title} className="relative flex gap-4 pb-8 last:pb-0">
            {i !== roadmap.milestones.length - 1 && (
              <span className="absolute left-[15px] top-8 bottom-0 w-px bg-border" />
            )}
            <div className="z-10 grid h-[32px] w-[32px] shrink-0 place-items-center rounded-full border-2 border-accent bg-paper-raised font-mono text-[13px] font-bold text-accent-ink">
              {i + 1}
            </div>
            <div className="flex-1 rounded-2xl border border-border bg-paper-raised p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="font-display text-[16px]">{m.title}</div>
                <span className="shrink-0 rounded-full bg-border-soft px-2.5 py-0.5 text-[11px] font-bold text-ink-faint">
                  ~{m.durationDays} days
                </span>
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{m.focus}</p>

              <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
                    Resources
                  </div>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {m.resources.map((r) => (
                      <li key={r} className="text-[12.5px] text-ink-soft">
                        · {r}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wide text-ink-faint">
                    Practice
                  </div>
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {m.practiceTasks.map((t) => (
                      <li key={t} className="text-[12.5px] text-ink-soft">
                        · {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
