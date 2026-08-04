"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { participants } from "@/lib/mock-data";

const transcript = [
  { time: "2:17", who: "AI Mentor", text: "Good question — let's look at how you'd handle a failed payment optimistically...", mentor: true },
  { time: "2:16", who: "Karan V.", text: "what happens if the API call times out mid-checkout?", mentor: false },
  { time: "2:14", who: "AI Mentor", text: "Now, on the evaluation side — clarity of error states matters as much as happy-path code.", mentor: true },
  { time: "2:12", who: "Rohit S.", text: "is TypeScript required for this?", mentor: false },
  { time: "2:09", who: "AI Mentor", text: "Let's talk about the Job Description — this role expects strong state management fundamentals...", mentor: true },
];

type Escalation = {
  id: string;
  question: string;
  studentName: string;
  reason: string;
  createdAt: string;
};

function minutesAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.round(diffMs / 60000));
}

export default function LiveSessionPage() {
  const [openEscalations, setOpenEscalations] = useState<Escalation[]>([]);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [liveTitle, setLiveTitle] = useState<string | null>(null);
  const [pipeline, setPipeline] = useState({ stt: false, tts: false, liveKit: false, llm: false });

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const res = await fetch("/api/mentor/escalations");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (cancelled) return;
      setOpenEscalations(data.escalations ?? []);
      setLiveTitle(data.session?.title ?? null);
    }

    refresh();
    const t = setInterval(refresh, 8000);

    fetch("/api/voice/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => !cancelled && data && setPipeline(data));

    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, []);

  async function resolve(id: string) {
    setOpenEscalations((list) => list.filter((e) => e.id !== id));
    setReplyingTo(null);
    setReply("");
    await fetch(`/api/escalations/${id}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply }),
    });
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3.5">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-live">
            <span className="h-[9px] w-[9px] animate-pulse rounded-full bg-live motion-reduce:animate-none" />
            Live · monitoring only
          </div>
          <div className="mt-1 font-display text-[23px]">
            {liveTitle ?? "No session is live right now"}
          </div>
          <div className="mt-1.5 flex gap-3 text-[10.5px] text-ink-faint">
            <PipelineDot label="LLM" ok={pipeline.llm} />
            <PipelineDot label="STT" ok={pipeline.stt} />
            <PipelineDot label="TTS" ok={pipeline.tts} />
            <PipelineDot label="A/V room" ok={pipeline.liveKit} />
          </div>
          <div className="tabnum mt-0.5 font-mono text-[12.5px] text-ink-soft">
            Started 2:00 PM · running 18:24 · ends by 3:00 PM
          </div>
        </div>
        <div className="flex gap-2.5">
          <Button variant="ghost">Message AI Mentor</Button>
          <Button variant="danger">End session</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-critical/35 bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
            <div className="font-display text-[16.5px]">Needs your attention</div>
            <div className="mb-3.5 mt-1 text-xs text-ink-faint">
              The AI flagged these instead of guessing — reply and it&apos;ll
              relay your answer to the student.
            </div>

            {openEscalations.length === 0 && (
              <div className="py-4 text-center text-[13px] text-ink-faint">
                All caught up — nothing pending.
              </div>
            )}

            {openEscalations.map((e, i) => (
              <div
                key={e.id}
                className={`flex flex-col gap-2.5 py-3 ${i > 0 ? "border-t border-border-soft" : ""}`}
              >
                <div className="flex items-start justify-between gap-3.5">
                  <div>
                    <div className="text-[13.5px] font-semibold">
                      &quot;{e.question}&quot;
                    </div>
                    <div className="mt-0.5 text-xs text-ink-faint">
                      {e.studentName} · asked in session
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-critical">
                      flagged {minutesAgo(e.createdAt)} min ago · {e.reason}
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    className="shrink-0"
                    onClick={() =>
                      setReplyingTo(replyingTo === e.id ? null : e.id)
                    }
                  >
                    Reply
                  </Button>
                </div>
                {replyingTo === e.id && (
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      value={reply}
                      onChange={(ev) => setReply(ev.target.value)}
                      placeholder="Type an answer to relay to the student…"
                      className="flex-1 rounded-lg border border-border bg-paper px-3 py-2 text-[12.5px] outline-none focus:border-accent"
                    />
                    <Button variant="primary" onClick={() => resolve(e.id)}>
                      Send
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
            <div className="font-display text-[16.5px]">Participants</div>
            <div className="mb-3.5 mt-1 text-xs text-ink-faint">
              47 joined · 3 currently speaking or unmuted
            </div>
            <div className="flex flex-col">
              {participants.map((p, i) => (
                <div
                  key={p.id}
                  className={`grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 py-2.5 ${i > 0 ? "border-t border-border-soft" : ""}`}
                >
                  <div className="grid h-[26px] w-[26px] place-items-center rounded-full bg-accent-soft font-display text-[11px] text-accent-ink">
                    {p.initials}
                  </div>
                  <div>
                    <div className="text-[13px] font-semibold">{p.name}</div>
                    <div className="text-[11px] text-ink-faint">
                      joined {p.joinedAt}
                      {p.note && ` · ${p.note}`}
                    </div>
                  </div>
                  <div className="flex h-4 w-[34px] items-end gap-[2px]">
                    {p.speaking
                      ? [10, 16, 6, 13].map((h, idx) => (
                          <span
                            key={idx}
                            style={{ height: h }}
                            className="w-[3px] rounded-sm bg-good opacity-85"
                          />
                        ))
                      : [3, 3, 3, 3].map((h, idx) => (
                          <span
                            key={idx}
                            style={{ height: h }}
                            className="w-[3px] rounded-sm bg-border"
                          />
                        ))}
                  </div>
                  <div className="tabnum font-mono text-[11.5px] text-ink-soft">
                    {p.questionsAsked} Q asked
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
            <div className="font-display text-[16.5px]">Session pulse</div>
            <MiniStat label="Joined vs invited" value="47 / 60" />
            <MiniStat label="Avg engagement" value="81%" />
            <MiniStat label="Questions asked" value="19" />
            <MiniStat label="Escalations open" value={String(openEscalations.length)} tone="critical" />
            <MiniStat label="Reconnect events" value="1" />
          </div>

          <div className="rounded-2xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)]">
            <div className="font-display text-[16.5px]">Live transcript</div>
            <div className="mb-3.5 mt-1 text-xs text-ink-faint">
              Auto-scrolling, searchable after session ends
            </div>
            <div className="flex max-h-[220px] flex-col gap-2.5 overflow-y-auto">
              {transcript.map((t, i) => (
                <div key={i} className="text-[12.5px]">
                  <span className="mr-1.5 font-mono text-[10.5px] text-ink-faint">
                    {t.time}
                  </span>
                  <b className={t.mentor ? "text-accent-ink" : "text-ink-soft"}>
                    {t.who}:
                  </b>{" "}
                  {t.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "critical";
}) {
  return (
    <div className="flex justify-between border-t border-border-soft py-2.5 text-[13px] first:border-t-0">
      <span>{label}</span>
      <b
        className={`tabnum font-mono ${tone === "critical" ? "text-critical" : ""}`}
      >
        {value}
      </b>
    </div>
  );
}

function PipelineDot({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className="flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-good" : "bg-border"}`} />
      {label}
    </span>
  );
}
