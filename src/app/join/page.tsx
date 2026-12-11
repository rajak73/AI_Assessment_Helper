"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

const TOTAL_WAIT = 7 * 60; // 7 minute cap

type ChatMessage = {
  who: string;
  mentor: boolean;
  text: string;
  escalated?: boolean;
};

type VoiceStatus = { stt: boolean; tts: boolean; liveKit: boolean; llm: boolean };

const seedMessages: ChatMessage[] = [
  { who: "AI Mentor", mentor: true, text: "Feel free to drop questions here any time — I'm reading chat live." },
];

type ResolvedSession = {
  id: string;
  title: string;
  jobDescriptionTitle: string;
};

function JoinPageContent() {
  const room = useSearchParams().get("room");

  const [phase, setPhase] = useState<"lobby" | "session">("lobby");
  const [secondsLeft, setSecondsLeft] = useState(134);
  const [messages, setMessages] = useState<ChatMessage[]>(seedMessages);
  const [draft, setDraft] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "captions" | "participants">("chat");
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
    fetch(`/api/mentor/session-by-room?room=${encodeURIComponent(room)}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(await r.json())))
      .then((data) => setSession(data))
      .catch(() => setLinkError("This meeting link isn't valid or the session no longer exists."));

    fetch("/api/voice/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setVoiceStatus(data));
  }, [room]);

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

  useEffect(() => {
    if (phase !== "lobby" || secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [phase, secondsLeft]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const progress = 1 - secondsLeft / TOTAL_WAIT;
  const circumference = 2 * Math.PI * 56;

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
        body: JSON.stringify({ question, studentName: "You" }),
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
                strokeDashoffset={circumference * (1 - progress)}
                style={{ transition: "stroke-dashoffset 1s linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="tabnum font-mono text-[22px] font-semibold">
                {mm}:{ss}
              </div>
              <div className="text-[10px] text-ink-faint">until start</div>
            </div>
          </div>

          <div className="mb-1 text-[13px] font-semibold">
            {secondsLeft > 0
              ? "Waiting for more students to join"
              : "Starting now…"}
          </div>
          <div className="mx-auto mb-[22px] max-w-[340px] text-xs leading-relaxed text-ink-faint">
            We wait up to 7 minutes so more of your classmates can join before
            starting — if attendance is strong early, we may start sooner.
          </div>

          <div className="mb-[26px] flex justify-center gap-[22px]">
            <div>
              <b className="block font-mono text-[18px]">38</b>
              <span className="text-[11px] text-ink-faint">joined</span>
            </div>
            <div>
              <b className="block font-mono text-[18px]">60</b>
              <span className="text-[11px] text-ink-faint">invited</span>
            </div>
            <div>
              <b className="block font-mono text-[18px]">7 min</b>
              <span className="text-[11px] text-ink-faint">max wait</span>
            </div>
          </div>

          <div className="mb-5 flex flex-col gap-2 rounded-[10px] border border-border-soft bg-paper p-3.5 text-left text-xs">
            <div className="flex items-center gap-2 text-ink-soft">
              <span className="font-bold text-good">✓</span> Microphone ready
            </div>
            <div className="flex items-center gap-2 text-ink-soft">
              <span className="font-bold text-good">✓</span> Camera ready (optional)
            </div>
            <div className="flex items-center gap-2 text-ink-soft">
              <span className="font-bold text-good">✓</span> Connection stable
            </div>
          </div>

          <button
            onClick={() => setPhase("session")}
            className="w-full rounded-lg bg-accent py-2.5 text-[13.5px] font-semibold text-white hover:bg-accent-ink"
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
              18:24 elapsed · ends by 3:00 PM
            </div>
          </div>

          <div className="grid flex-1 place-items-center">
            <div className="text-center">
              <div className="mx-auto grid h-[132px] w-[132px] place-items-center rounded-full bg-[linear-gradient(160deg,#2a3a3a,#1c2626)] shadow-[0_0_0_4px_rgba(82,182,174,0.35),0_0_34px_rgba(82,182,174,0.18)]">
                <span className="font-display text-[40px] text-[#cfe9e5]">AI</span>
              </div>
              <div className="mt-4 font-display text-[17px] text-[#f1f3f2]">
                AI Mentor — speaking
              </div>
              <div className="mt-1 text-[11px] text-[#b7bdba]">
                {session.jobDescriptionTitle || "Assignment guidance"} · {session.title}
              </div>
            </div>
          </div>

          <div className="mt-3.5 rounded-[10px] bg-white/[0.06] px-4 py-3 text-[13px] leading-relaxed text-[#eef1f0]">
            <b className="text-[#7fd2c9]">AI Mentor:</b> &quot;...so when the
            payment call fails, you want to preserve the cart state and show a
            retry option — not reset the form.&quot;
          </div>

          <div className="mt-3.5 flex gap-2">
            {[
              { i: "RS", n: "Rohit" },
              { i: "AI", n: "Ananya" },
              { i: "KV", n: "Karan" },
              { i: "+44", n: "others" },
            ].map((s) => (
              <div
                key={s.n}
                className="flex flex-1 items-center gap-2 rounded-lg bg-white/5 px-2.5 py-2"
              >
                <div className="grid h-[22px] w-[22px] place-items-center rounded-full bg-white/10 text-[9.5px] text-[#eef1f0]">
                  {s.i}
                </div>
                <span className="text-[11px] text-[#d5d8d6]">{s.n}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-center gap-2.5">
            {["🎤", "📹", "👋"].map((ic) => (
              <button
                key={ic}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] text-[15px] text-[#eef1f0]"
              >
                {ic}
              </button>
            ))}
            <button
              onClick={() => setPhase("lobby")}
              className="grid h-10 w-10 place-items-center rounded-full bg-critical text-[15px] text-white"
            >
              ⏹
            </button>
          </div>
        </div>

        <div className="flex flex-col bg-paper-raised">
          <div className="flex border-b border-border">
            {(["chat", "captions", "participants"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 border-b-2 px-3 py-3 text-center text-[12.5px] font-semibold capitalize ${
                  activeTab === tab
                    ? "border-accent text-accent-ink"
                    : "border-transparent text-ink-faint"
                }`}
              >
                {tab === "participants" ? "Participants (47)" : tab}
              </button>
            ))}
          </div>

          {activeTab === "chat" && (
            <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-soft px-4 py-2 text-[10px] text-ink-faint">
                <PipelineDot label="Brain" ok={voiceStatus.llm} />
                <PipelineDot label="Mic (STT)" ok={voiceStatus.stt} />
                <PipelineDot label="Voice (TTS)" ok={voiceStatus.tts} />
                <PipelineDot label="Room" ok={voiceStatus.liveKit} />
                {speaking && <span className="text-accent-ink">🔊 speaking…</span>}
              </div>
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`text-[12.5px] ${m.who === "You" ? "self-end text-right" : ""}`}
                  >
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
                        flagged for your mentor to follow up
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
            </>
          )}

          {activeTab === "captions" && (
            <div className="flex-1 p-4 text-[12.5px] leading-relaxed text-ink-soft">
              &quot;...so when the payment call fails, you want to preserve the
              cart state and show a retry option — not reset the form. This
              connects directly to the error-handling criterion in your
              evaluation rubric...&quot;
            </div>
          )}

          {activeTab === "participants" && (
            <div className="flex-1 space-y-2.5 p-4 text-[13px] text-ink-soft">
              <div>Rohit Sharma</div>
              <div>Ananya Iyer</div>
              <div>Karan Verma</div>
              <div>Sneha Desai</div>
              <div className="text-ink-faint">+43 more</div>
            </div>
          )}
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
