"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";

type Escalation = {
  id: string;
  question: string;
  studentName: string;
  reason: string;
  createdAt: string;
};

type LiveSession = { id: string; title: string; startedAt: string; endsAt: string };

type Seat = {
  id: string;
  name: string;
  inviteStatus: "invited" | "reminded" | "joined" | "no_show";
  joinTime: string | null;
  questionsAsked: number;
};

const timeOf = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeStyle: "short" }).format(new Date(iso));

function minutesAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.round(diffMs / 60000));
}

export default function LiveSessionPage() {
  const [openEscalations, setOpenEscalations] = useState<Escalation[]>([]);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [live, setLive] = useState<LiveSession | null>(null);
  const [roster, setRoster] = useState<Seat[]>([]);
  const [ending, setEnding] = useState(false);
  const [pipeline, setPipeline] = useState({ stt: false, tts: false, liveKit: false, llm: false });

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const res = await fetch("/api/mentor/escalations");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (cancelled) return;
      setOpenEscalations(data.escalations ?? []);
      setLive(data.session ?? null);
      setRoster(data.roster ?? []);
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

  async function endSession() {
    if (!live || !window.confirm(`End "${live.title}" now? Students can't ask questions after this.`)) return;
    setEnding(true);
    try {
      const res = await fetch(`/api/sessions/${live.id}/end`, { method: "POST" });
      if (!res.ok) {
        window.alert((await res.json().catch(() => null))?.error ?? "Couldn't end the session.");
        return;
      }
      // The next poll picks up any other session that is live.
      setLive(null);
      setRoster([]);
      setOpenEscalations([]);
    } finally {
      setEnding(false);
    }
  }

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

  const joined = roster.filter((p) => p.inviteStatus === "joined").length;
  const questionsAsked = roster.reduce((sum, p) => sum + p.questionsAsked, 0);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3.5">
        <div>
          {live && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-live">
              <span className="h-[9px] w-[9px] animate-pulse rounded-full bg-live motion-reduce:animate-none" />
              Live · monitoring only
            </div>
          )}
          <div className="mt-1 font-display text-[23px]">
            {live?.title ?? "No session is live right now"}
          </div>
          <div className="mt-1.5 flex gap-3 text-[10.5px] text-ink-faint">
            <PipelineDot label="LLM" ok={pipeline.llm} />
            <PipelineDot label="STT" ok={pipeline.stt} />
            <PipelineDot label="TTS" ok={pipeline.tts} />
            <PipelineDot label="LiveKit keys (no A/V room yet)" ok={pipeline.liveKit} />
          </div>
          {live && (
            <div className="tabnum mt-0.5 font-mono text-[12.5px] text-ink-soft">
              Started {timeOf(live.startedAt)} · ends by {timeOf(live.endsAt)}
            </div>
          )}
        </div>
        {live && (
          <Button variant="danger" disabled={ending} onClick={endSession}>
            {ending ? "Ending…" : "End session"}
          </Button>
        )}
      </div>

      {!live && (
        <div className="rounded-2xl border border-border bg-paper-raised px-6 py-14 text-center text-[13.5px] text-ink-faint">
          When one of your sessions goes live, its roster and the questions the
          AI flags for you show up here.
        </div>
      )}

      {live && (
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
                {joined} joined of {roster.length} invited
              </div>
              {roster.length === 0 && (
                <div className="py-4 text-center text-[13px] text-ink-faint">
                  No students on this session&apos;s roster yet.
                </div>
              )}
              <div className="flex flex-col">
                {roster.map((p, i) => (
                  <div
                    key={p.id}
                    className={`grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 ${i > 0 ? "border-t border-border-soft" : ""}`}
                  >
                    <div className="grid h-[26px] w-[26px] place-items-center rounded-full bg-accent-soft font-display text-[11px] text-accent-ink">
                      {initialsOf(p.name)}
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold">{p.name}</div>
                      <div className="text-[11px] text-ink-faint">
                        {p.joinTime ? `joined ${timeOf(p.joinTime)}` : "not joined yet"}
                      </div>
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
              <MiniStat label="Joined vs invited" value={`${joined} / ${roster.length}`} />
              <MiniStat label="Questions asked" value={String(questionsAsked)} />
              <MiniStat label="Escalations open" value={String(openEscalations.length)} tone="critical" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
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
