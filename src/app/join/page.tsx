"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatCountdown, lobbyProgress, secondsUntil } from "@/lib/countdown";
import { MAX_TRACKED_ESCALATIONS } from "@/lib/escalation-replies";

type ChatMessage = {
  who: string;
  mentor: boolean;
  text: string;
  escalated?: boolean;
  /** For a human mentor's reply: the question it answers. */
  inReplyTo?: string;
};

/** A question the AI Mentor escalated, waiting for the human mentor's reply. */
type PendingEscalation = { id: string; question: string };

/** How often the page asks for mentor replies while it has unanswered escalations. */
const REPLY_POLL_MS = 15_000;

type VoiceStatus = { stt: boolean; tts: boolean; liveKit: boolean; llm: boolean };

const seedMessages: ChatMessage[] = [
  { who: "AI Mentor", mentor: true, text: "Feel free to drop questions here any time — I'm reading chat live." },
];

type ResolvedSession = {
  id: string;
  title: string;
  jobDescriptionTitle: string;
  scheduledStart: string;
  durationMinutes: number;
  invitedCount: number;
  joinedCount: number;
  /** Set when the link is a student's personal invite link. */
  student: { id: string; name: string } | null;
};

const timeOf = (d: Date | string | number) =>
  new Intl.DateTimeFormat("en-IN", { timeStyle: "short" }).format(new Date(d));

function JoinPageContent() {
  const searchParams = useSearchParams();
  const room = searchParams.get("room");
  const studentId = searchParams.get("s");

  const [phase, setPhase] = useState<"lobby" | "session">("lobby");
  const [now, setNow] = useState(() => Date.now());
  const [typedName, setTypedName] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(seedMessages);
  const [draft, setDraft] = useState("");
  const [session, setSession] = useState<ResolvedSession | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>({
    stt: false,
    tts: false,
    liveKit: false,
    llm: false,
  });
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [pendingEscalations, setPendingEscalations] = useState<PendingEscalation[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const sessionId = session?.id ?? null;

  useEffect(() => {
    // The join link always carries ?room=<meetingRoomId> — that's what ties
    // a student to the ONE session they were invited to, instead of
    // guessing "whatever session happens to be live" across every
    // organization on the platform. A missing room is handled in render
    // (missingRoom below), not here, to avoid a synchronous setState.
    if (!room) return;
    const query = new URLSearchParams({ room });
    if (studentId) query.set("s", studentId);
    fetch(`/api/mentor/session-by-room?${query}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(await r.json())))
      .then((data) => setSession(data))
      .catch(() => setLinkError("This meeting link isn't valid or the session no longer exists."));

    fetch("/api/voice/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setVoiceStatus(data));
  }, [room, studentId]);

  async function speak(text: string) {
    if (!voiceStatus.tts) return;
    setSpeaking(true);
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-room-id": room ?? "" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = audioPlayerRef.current ?? new Audio();
      audioPlayerRef.current = audio;
      audio.src = url;
      audio.onended = () => setSpeaking(false);
      await audio.play();
    } catch {
      setSpeaking(false);
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const res = await fetch("/api/voice/transcribe", {
            method: "POST",
            headers: { "Content-Type": "audio/webm", "x-room-id": room ?? "" },
            body: blob,
          });
          if (res.ok) {
            const data = await res.json();
            if (data.transcript) setDraft(data.transcript);
          }
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  // Mentor replies to this student's escalated questions. Only runs while the
  // student is in the session and has questions still waiting for a reply.
  useEffect(() => {
    if (phase !== "session" || !sessionId || pendingEscalations.length === 0) return;
    let stopped = false;

    async function poll() {
      try {
        const res = await fetch(`/api/sessions/${sessionId}/escalations/replies`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-room-id": room ?? "" },
          body: JSON.stringify({
            ids: pendingEscalations.slice(0, MAX_TRACKED_ESCALATIONS).map((e) => e.id),
          }),
        });
        if (stopped) return;
        if ([403, 404, 409].includes(res.status)) {
          // The link no longer opens this session; replies can't be fetched.
          setPendingEscalations([]);
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          replies: { id: string; resolved: boolean; reply: string | null }[];
          sessionEnded: boolean;
        };
        if (stopped) return;

        const answered = new Map(
          data.replies.filter((r) => r.resolved).map((r) => [r.id, r.reply] as const)
        );
        const done = pendingEscalations.filter((e) => answered.has(e.id));
        const waiting = pendingEscalations.filter((e) => !answered.has(e.id));
        const newMessages: ChatMessage[] = done.map((e) => ({
          who: "Your mentor",
          mentor: true,
          text: answered.get(e.id) || "Your mentor marked this question as resolved without a written reply.",
          inReplyTo: e.question,
        }));
        if (data.sessionEnded && waiting.length > 0) {
          newMessages.push({
            who: "AI Mentor",
            mentor: true,
            text: "The session has ended, so replies to your other flagged questions won't show up here.",
          });
        }
        if (newMessages.length > 0) setMessages((m) => [...m, ...newMessages]);
        if (done.length > 0 || data.sessionEnded) {
          setPendingEscalations(data.sessionEnded ? [] : waiting);
        }
      } catch {
        // Network error: try again on the next tick.
      }
    }

    const t = setInterval(poll, REPLY_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [phase, sessionId, room, pendingEscalations]);

  useEffect(() => {
    if (phase !== "lobby") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const secondsLeft = session ? secondsUntil(session.scheduledStart, now) : 0;
  const circumference = 2 * Math.PI * 56;
  const studentName = session?.student?.name ?? typedName.trim();

  async function join() {
    if (!session || !studentName) return;
    if (session.student) {
      // Attendance is best effort: the chat works even if this call fails.
      await fetch(`/api/sessions/${session.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-room-id": room ?? "" },
        body: JSON.stringify({ student: session.student.id }),
      }).catch(() => {});
    }
    setPhase("session");
  }

  async function send() {
    const question = draft.trim();
    if (!question || !sessionId || thinking) return;

    setMessages((m) => [...m, { who: "You", mentor: false, text: question }]);
    setDraft("");
    setThinking(true);

    try {
      const res = await fetch(`/api/sessions/${sessionId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-room-id": room ?? "" },
        body: JSON.stringify({ question, student: session?.student?.id, studentName }),
      });
      const data = await res.json();
      if (!res.ok || typeof data.answer !== "string") {
        setMessages((m) => [
          ...m,
          {
            who: "AI Mentor",
            mentor: true,
            text: data.error || "Sorry, I couldn't process that — try again in a moment.",
          },
        ]);
        return;
      }
      setMessages((m) => [
        ...m,
        { who: "AI Mentor", mentor: true, text: data.answer, escalated: data.escalated },
      ]);
      if (data.escalated && typeof data.escalationId === "string") {
        const escalationId: string = data.escalationId;
        setPendingEscalations((list) => [...list, { id: escalationId, question }]);
      }
      speak(data.answer);
    } catch {
      setMessages((m) => [
        ...m,
        { who: "AI Mentor", mentor: true, text: "Sorry, I couldn't process that — try again in a moment." },
      ]);
    } finally {
      setThinking(false);
    }
  }

  const displayError = !room
    ? "This link is missing a meeting code — ask your mentor to resend the invite."
    : linkError;

  if (displayError) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-5 py-10">
        <div className="w-full max-w-[420px] rounded-[18px] border border-border bg-paper-raised p-10 text-center shadow-[0_4px_24px_var(--shadow-strong)]">
          <div className="mb-3 text-[11px] font-bold uppercase tracking-wide text-critical">
            Can&apos;t open this meeting
          </div>
          <p className="text-[13.5px] text-ink-soft">{displayError}</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="grid min-h-screen place-items-center bg-paper text-[13.5px] text-ink-faint">
        Loading your session…
      </div>
    );
  }

  if (phase === "lobby") {
    return (
      <div className="grid min-h-screen place-items-center bg-paper px-5 py-10">
        <div className="w-full max-w-[460px] rounded-[18px] border border-border bg-paper-raised p-10 text-center shadow-[0_4px_24px_var(--shadow-strong)]">
          <div className="mb-[18px] text-[11px] font-bold uppercase tracking-wide text-ink-faint">
            Guidance OS
          </div>
          <div className="font-display text-[21px] text-balance">
            {session.title}
          </div>
          <div className="mt-1.5 text-[13px] text-ink-soft">
            Hosted by AI Mentor · {session.jobDescriptionTitle || "assignment guidance"}
          </div>

          <div className="relative mx-auto my-7 h-32 w-32">
            <svg width="128" height="128" viewBox="0 0 128 128" className="-rotate-90">
              <circle cx="64" cy="64" r="56" fill="none" stroke="var(--border-soft)" strokeWidth="8" />
              <circle
                cx="64"
                cy="64"
                r="56"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - lobbyProgress(secondsLeft))}
                style={{ transition: "stroke-dashoffset 1s linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="tabnum font-mono text-[22px] font-semibold">
                {formatCountdown(secondsLeft)}
              </div>
              <div className="text-[10px] text-ink-faint">until start</div>
            </div>
          </div>

          <div className="mb-[22px] text-[13px] font-semibold">
            {secondsLeft > 0
              ? `Starts at ${timeOf(session.scheduledStart)}`
              : "The session has started"}
          </div>

          <div className="mb-[26px] flex justify-center gap-[22px]">
            <div>
              <b className="block font-mono text-[18px]">{session.joinedCount}</b>
              <span className="text-[11px] text-ink-faint">joined</span>
            </div>
            <div>
              <b className="block font-mono text-[18px]">{session.invitedCount}</b>
              <span className="text-[11px] text-ink-faint">invited</span>
            </div>
            <div>
              <b className="block font-mono text-[18px]">{session.durationMinutes} min</b>
              <span className="text-[11px] text-ink-faint">length</span>
            </div>
          </div>

          {session.student ? (
            <div className="mb-4 text-[12.5px] text-ink-soft">
              Joining as <b className="text-ink">{session.student.name}</b>
            </div>
          ) : (
            <label className="mb-4 block text-left text-xs font-semibold text-ink-soft">
              Your name
              <input
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && join()}
                maxLength={100}
                placeholder="So your mentor knows who is asking"
                className="mt-1.5 w-full rounded-lg border border-border bg-paper px-3 py-2 text-[13px] font-normal outline-none focus:border-accent"
              />
            </label>
          )}

          <button
            onClick={join}
            disabled={!studentName}
            className="w-full rounded-lg bg-accent py-2.5 text-[13.5px] font-semibold text-white hover:bg-accent-ink disabled:opacity-50"
          >
            Join now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper p-5">
      <div className="mx-auto grid max-w-[1180px] grid-cols-1 overflow-hidden rounded-2xl border border-border md:grid-cols-[1fr_300px]">
        <div className="flex flex-col bg-[color-mix(in_srgb,var(--ink)_92%,var(--paper))] p-[22px]">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#e3a75c]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#e3a75c] motion-reduce:animate-none" />
                Live
              </div>
              <span className="text-[10px] text-[#8a908d]">
                {voiceStatus.liveKit ? "· A/V room connected" : "· A/V room not connected (chat-only)"}
              </span>
            </div>
            <div className="tabnum font-mono text-xs text-[#cfd3d1]">
              ends by{" "}
              {timeOf(new Date(session.scheduledStart).getTime() + session.durationMinutes * 60_000)}
            </div>
          </div>

          <div className="grid flex-1 place-items-center">
            <div className="text-center">
              <div className="mx-auto grid h-[132px] w-[132px] place-items-center rounded-full bg-[linear-gradient(160deg,#2a3a3a,#1c2626)] shadow-[0_0_0_4px_rgba(82,182,174,0.35),0_0_34px_rgba(82,182,174,0.18)]">
                <span className="font-display text-[40px] text-[#cfe9e5]">AI</span>
              </div>
              <div className="mt-4 font-display text-[17px] text-[#f1f3f2]">
                {speaking ? "AI Mentor — speaking" : "AI Mentor"}
              </div>
              <div className="mt-1 text-[11px] text-[#b7bdba]">
                {session.jobDescriptionTitle || "Assignment guidance"} · {session.title}
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-center">
            <button
              onClick={() => setPhase("lobby")}
              aria-label="Leave session"
              title="Leave session"
              className="grid h-10 w-10 place-items-center rounded-full bg-critical text-[15px] text-white"
            >
              ⏹
            </button>
          </div>
        </div>

        <div className="flex flex-col bg-paper-raised">
          <div className="border-b border-border px-4 py-3 text-[12.5px] font-semibold text-accent-ink">
            Chat
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-soft px-4 py-2 text-[10px] text-ink-faint">
            <PipelineDot label="Brain" ok={voiceStatus.llm} />
            <PipelineDot label="Mic (STT)" ok={voiceStatus.stt} />
            <PipelineDot label="Voice (TTS)" ok={voiceStatus.tts} />
            <PipelineDot label="Room" ok={voiceStatus.liveKit} />
            {speaking && <span className="text-accent-ink">🔊 speaking…</span>}
          </div>
          <div aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`text-[12.5px] ${m.who === "You" ? "self-end text-right" : ""}`}
              >
                {m.inReplyTo && (
                  <div className="mb-0.5 line-clamp-2 text-[10.5px] text-ink-faint">
                    Reply to &ldquo;{m.inReplyTo}&rdquo;
                  </div>
                )}
                <b
                  className={`mb-0.5 block text-[11.5px] ${
                    m.mentor
                      ? "text-accent-ink"
                      : m.who === "You"
                        ? "text-ink-faint"
                        : ""
                  }`}
                >
                  {m.who}
                </b>
                <span
                  className={`inline-block rounded-[10px] border px-2.5 py-2 ${
                    m.who === "You"
                      ? "border-accent-soft bg-accent-soft"
                      : m.escalated
                        ? "border-live/40 bg-live-soft"
                        : "border-border-soft bg-paper"
                  }`}
                >
                  {m.text}
                </span>
                {m.escalated && (
                  <div className="mt-1 text-[10.5px] text-live">
                    flagged for your mentor; their reply will show up here
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div className="text-[12.5px] text-ink-faint">
                <b className="mb-0.5 block text-[11.5px] text-accent-ink">AI Mentor</b>
                <span className="inline-block rounded-[10px] border border-border-soft bg-paper px-2.5 py-2">
                  thinking…
                </span>
              </div>
            )}
          </div>
          <div className="flex gap-2 border-t border-border p-3.5">
            {voiceStatus.stt && (
              <button
                onClick={recording ? stopRecording : startRecording}
                disabled={transcribing}
                title={recording ? "Stop recording" : "Ask by voice"}
                className={`shrink-0 rounded-lg border px-3 py-2 text-[13px] disabled:opacity-50 ${
                  recording
                    ? "border-critical bg-critical-soft text-critical animate-pulse"
                    : "border-border text-ink-soft"
                }`}
              >
                {transcribing ? "…" : recording ? "⏺" : "🎤"}
              </button>
            )}
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder={recording ? "Listening…" : "Ask a question…"}
              disabled={!sessionId || thinking}
              className="flex-1 rounded-lg border border-border bg-paper px-3 py-2 text-[12.5px] outline-none focus:border-accent disabled:opacity-50"
            />
            <button
              onClick={send}
              disabled={!sessionId || thinking}
              className="rounded-lg border border-accent bg-accent-soft px-3 py-2 text-[13px] text-accent-ink disabled:opacity-50"
            >
              ✋
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense>
      <JoinPageContent />
    </Suspense>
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
