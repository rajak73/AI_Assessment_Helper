import Link from "next/link";

const SCREENS = [
  {
    group: "Mentor",
    items: [
      { href: "/dashboard", title: "Mentor Dashboard", desc: "Sessions overview, live status, quick-create" },
      { href: "/sessions/new", title: "Session Creation Wizard", desc: "Assignment/JD, roster upload, AI preview & approval" },
      { href: "/sessions/live", title: "Live Session Monitor", desc: "Escalated questions, participants, end the session" },
      { href: "/sessions/report", title: "Session Report", desc: "Session summary + per-student reports" },
    ],
  },
  {
    group: "Student",
    items: [
      { href: "/join", title: "Lobby & In-Session", desc: "Waiting room countdown → live AI Mentor session" },
      { href: "/students/report", title: "Personal Report", desc: "Scores, AI remarks, skill-gap vs JD" },
    ],
  },
  {
    group: "Institution",
    items: [
      { href: "/admin", title: "Admin Console", desc: "Mentors, usage, compliance" },
      { href: "/settings", title: "Settings", desc: "Notifications, recording & waiting-room defaults" },
    ],
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-paper px-6 py-14">
      <div className="mx-auto max-w-[820px]">
        <div className="text-[11px] font-bold uppercase tracking-wide text-ink-faint">
          Guidance OS
        </div>
        <h1 className="mt-2 font-display text-[28px] text-balance">
          AI-Powered Assignment Guidance Meeting Platform
        </h1>
        <p className="mt-2 max-w-[540px] text-[13.5px] leading-relaxed text-ink-soft">
          Every screen below is real, running Next.js and reads its data from
          the PostgreSQL database. Mentor, admin and report screens need a staff
          sign-in. Students have no accounts: they open a session from their
          invite link and chat with the AI Mentor. There is no audio/video room.
        </p>

        {SCREENS.map((g) => (
          <div key={g.group} className="mt-9">
            <div className="mb-3 text-[12px] font-bold uppercase tracking-wide text-accent-ink">
              {g.group}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.items.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className="rounded-xl border border-border bg-paper-raised p-4 transition-colors hover:border-accent"
                >
                  <div className="font-display text-[15.5px]">{s.title}</div>
                  <div className="mt-1 text-[12.5px] text-ink-faint">
                    {s.desc}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
