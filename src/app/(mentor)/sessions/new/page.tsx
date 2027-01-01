"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/Button";
import { MENTOR_TONES, TONE_LABEL } from "@/lib/mentor-tone";
import type { MentorTone } from "@/generated/prisma/enums";

type Template = {
  id: string;
  title: string;
  description: string;
  jobDescription: string;
};

const STEPS = [
  { label: "Assignment & JD", desc: "What the AI will teach" },
  { label: "Roster", desc: "Who gets invited" },
  { label: "Schedule", desc: "Date, time, duration" },
  { label: "AI Preview", desc: "Approve before it goes live" },
];

const DURATIONS: { label: string; minutes: number | null }[] = [
  { label: "30 minutes", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "Custom", minutes: null },
];

type RosterResult = {
  accepted: number;
  duplicates: number;
  rejected: { row: number; reason: string }[];
};

type Outline = {
  opening: string;
  keyPoints: string[];
  faqs: { question: string; answer: string }[];
  live: boolean;
};

function tomorrowDateString() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function NewSessionPage() {
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [durationLabel, setDurationLabel] = useState("1 hour");
  const [customMinutes, setCustomMinutes] = useState(90);
  const [sessionDate, setSessionDate] = useState(tomorrowDateString());
  const [startTime, setStartTime] = useState("14:00");
  const [fileName, setFileName] = useState<string | null>(null);
  const [tone, setTone] = useState<MentorTone>("casual");
  const [approved, setApproved] = useState(false);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [rosterResult, setRosterResult] = useState<RosterResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outline, setOutline] = useState<Outline | null>(null);
  const [outlineLoading, setOutlineLoading] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : []))
      .then(setTemplates)
      .catch(() => {});
  }, []);

  function applyTemplate(id: string) {
    setSelectedTemplateId(id);
    const t = templates.find((tpl) => tpl.id === id);
    if (t) {
      setTitle(t.title);
      setDescription(t.description);
      setJobDescription(t.jobDescription);
    }
  }

  const durationMinutes =
    DURATIONS.find((d) => d.label === durationLabel)?.minutes ?? customMinutes;

  async function saveScheduleAndPreview() {
    if (!sessionId) return;
    setError(null);
    setSavingSchedule(true);
    try {
      const scheduledStart = new Date(`${sessionDate}T${startTime}:00`).toISOString();
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduledStart, durationMinutes }),
      });
      if (res.status === 409 || res.status === 400) {
        const data = await res.json();
        if (!data.conflictingSession) {
          setError(data.error || "Could not save the schedule. Try again.");
          return;
        }
        setError(
          `Schedule conflict: you already have "${data.conflictingSession?.title}" at ${new Intl.DateTimeFormat(
            "en-IN",
            { dateStyle: "medium", timeStyle: "short" }
          ).format(new Date(data.conflictingSession?.scheduledStart))}. Pick a different time.`
        );
        return;
      }
      if (!res.ok) throw new Error("Could not save the schedule");
      await goToPreview();
    } catch {
      setError("Could not save the schedule. Try again.");
    } finally {
      setSavingSchedule(false);
    }
  }

  async function goToPreview() {
    setStep(3);
    if (!sessionId) return;
    setOutlineLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/outline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, jobDescription }),
      });
      if (!res.ok) throw new Error("Outline generation failed");
      const data: Outline = await res.json();
      setOutline(data);
    } catch {
      setError("Could not generate the AI preview. Try again.");
    } finally {
      setOutlineLoading(false);
    }
  }

  async function createSessionAndAdvance() {
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          jobDescription,
          templateId: selectedTemplateId || undefined,
          saveAsTemplate: !selectedTemplateId && saveAsTemplate,
        }),
      });
      if (!res.ok) throw new Error("Could not create session");
      const data = await res.json();
      setSessionId(data.id);
      setStep(1);
    } catch {
      setError("Something went wrong creating the session. Try again.");
    } finally {
      setCreating(false);
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f || !sessionId) return;
    setFileName(f.name);
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", f);
      const res = await fetch(`/api/sessions/${sessionId}/roster`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      const data: RosterResult = await res.json();
      setRosterResult(data);
    } catch {
      setError("Roster upload failed — check the file and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function approveAndSchedule() {
    if (!sessionId) return;
    setApproving(true);
    setError(null);
    try {
      // The chosen tone is saved with the approval and used by the AI Mentor's answers.
      const res = await fetch(`/api/sessions/${sessionId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tone }),
      });
      if (!res.ok) throw new Error("Approve failed");
      setApproved(true);
    } catch {
      setError("Could not approve the session. Try again.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[980px]">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1.5 text-xs text-ink-faint">
            Sessions / New session
          </div>
          <div className="font-display text-[25px]">{title || "Untitled session"}</div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-critical-soft px-4 py-2.5 text-[12.5px] text-critical">
          {error}
        </div>
      )}

      <div className="grid grid-cols-[220px_1fr] items-start gap-9">
        <div className="flex flex-col">
          {STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <div key={s.label} className="relative flex gap-3 pb-8 last:pb-0">
                {i !== STEPS.length - 1 && (
                  <span
                    className={`absolute left-3 top-[26px] bottom-0 w-px ${
                      done ? "bg-good" : "bg-border"
                    }`}
                  />
                )}
                <span
                  className={`z-10 grid h-[25px] w-[25px] shrink-0 place-items-center rounded-full border-[1.5px] font-mono text-[11.5px] font-bold ${
                    done
                      ? "border-good bg-good text-white"
                      : active
                        ? "border-accent bg-accent text-white"
                        : "border-border bg-paper-raised text-ink-faint"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span>
                  <div
                    className={`text-[13.5px] font-semibold ${active ? "text-accent-ink" : ""}`}
                  >
                    {s.label}
                  </div>
                  <div className="mt-0.5 max-w-[150px] text-xs text-ink-faint">
                    {s.desc}
                  </div>
                </span>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-border bg-paper-raised p-7 shadow-[0_1px_2px_var(--shadow)]">
          {step === 0 && (
            <div>
              <div className="font-display text-[19px]">Assignment &amp; Job Description</div>
              <div className="mb-5 mt-1 text-xs text-ink-faint">
                This is the source material the AI Mentor will teach from and stay grounded to.
              </div>

              {templates.length > 0 && (
                <Field label="Use a saved template" hint="optional — prefills the fields below">
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => applyTemplate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
                  >
                    <option value="">Start from scratch</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label="Assignment title">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Checkout Flow Assignment Briefing"
                  className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
                />
              </Field>
              <Field label="Assignment description" hint="what students are building">
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what students will build and what's expected…"
                  className="min-h-[90px] w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus:border-accent"
                />
              </Field>
              <Field label="Job description (JD)" hint="what skills to connect it to">
                <textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description this assignment prepares students for…"
                  className="min-h-[90px] w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus:border-accent"
                />
              </Field>

              {!selectedTemplateId && (
                <label className="mb-[18px] flex items-center gap-2 text-[12.5px] text-ink-soft">
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => setSaveAsTemplate(e.target.checked)}
                    className="h-3.5 w-3.5 accent-accent"
                  />
                  Save this assignment as a reusable template for future cohorts
                </label>
              )}

              <div className="mt-[22px] flex justify-between">
                <span />
                <Button
                  variant="primary"
                  disabled={creating || !title.trim() || !description.trim() || !jobDescription.trim()}
                  onClick={createSessionAndAdvance}
                >
                  {creating ? "Creating session…" : "Continue to Roster →"}
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <div className="font-display text-[19px]">Upload students</div>
              <div className="mb-5 mt-1 text-xs text-ink-faint">
                Bulk-upload a CSV — columns: Name, Mobile Number, Email Address.
                Rows are validated and written straight to the database.{" "}
                <a href="/sample-roster.csv" download className="font-semibold text-accent-ink underline">
                  Download a sample file
                </a>{" "}
                to try it (it includes a couple of intentionally bad rows).
              </div>

              <label className="mb-[18px] block cursor-pointer rounded-xl border-[1.5px] border-dashed border-border bg-paper px-8 py-8 text-center text-[13px] text-ink-faint">
                <input type="file" accept=".csv" className="hidden" onChange={onFile} />
                {uploading ? (
                  "Uploading and validating…"
                ) : fileName ? (
                  <>
                    <b className="text-accent-ink">{fileName}</b> uploaded
                  </>
                ) : (
                  <>
                    Click to choose a CSV file, or drag one here
                    <br />
                    <span className="text-[11.5px]">
                      Columns expected: Name, Mobile Number, Email Address
                    </span>
                  </>
                )}
              </label>

              {rosterResult && (
                <>
                  <div className="mb-3.5 flex gap-6 rounded-[10px] bg-good-soft px-4 py-3.5">
                    <Stat value={String(rosterResult.accepted)} label="rows accepted" />
                    <Stat value={String(rosterResult.rejected.length)} label="rows flagged" />
                    <Stat value={String(rosterResult.duplicates)} label="duplicates" />
                  </div>

                  {rosterResult.rejected.length > 0 && (
                    <div className="mb-5 flex flex-col gap-1.5 rounded-[10px] bg-critical-soft px-3.5 py-3 text-[12.5px] text-critical">
                      <div>
                        ⚠ {rosterResult.rejected.length} row(s) were skipped —
                        the rest of the file was still imported.
                      </div>
                      {rosterResult.rejected.slice(0, 5).map((r) => (
                        <div key={r.row} className="text-[11.5px] opacity-90">
                          Row {r.row}: {r.reason}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="mt-[22px] flex justify-between">
                <Button variant="ghost" onClick={() => setStep(0)}>
                  ← Back
                </Button>
                <Button
                  variant="primary"
                  disabled={!rosterResult}
                  onClick={() => setStep(2)}
                >
                  Continue to Schedule →
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="font-display text-[19px]">Schedule the session</div>
              <div className="mb-5 mt-1 text-xs text-ink-faint">
                Reminders go out automatically at 24h, 1h, and 5min before start.
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Session date">
                  <input
                    type="date"
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
                  />
                </Field>
                <Field label="Start time">
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
                  />
                </Field>
              </div>

              <Field label="Duration">
                <div className="flex flex-wrap items-center gap-2">
                  {DURATIONS.map((d) => (
                    <button
                      key={d.label}
                      onClick={() => setDurationLabel(d.label)}
                      className={`rounded-full border px-3.5 py-2 text-[13px] font-semibold ${
                        durationLabel === d.label
                          ? "border-accent bg-accent-soft text-accent-ink"
                          : "border-border bg-paper text-ink-soft"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                  {durationLabel === "Custom" && (
                    <input
                      type="number"
                      min={5}
                      step={5}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(Number(e.target.value))}
                      className="w-20 rounded-lg border border-border bg-paper px-2.5 py-2 text-[13px] outline-none focus:border-accent"
                    />
                  )}
                  {durationLabel === "Custom" && (
                    <span className="text-[12.5px] text-ink-faint">minutes</span>
                  )}
                </div>
              </Field>

              <div className="mt-[22px] flex justify-between">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  ← Back
                </Button>
                <Button variant="primary" disabled={savingSchedule} onClick={saveScheduleAndPreview}>
                  {savingSchedule ? "Saving…" : "Continue to AI Preview →"}
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <div className="font-display text-[19px]">
                Approve what the AI Mentor will say
              </div>
              <div className="mb-5 mt-1 text-xs text-ink-faint">
                Generated from your Assignment Description and Job Description.
                Nothing goes live until you approve it.
              </div>

              <div className="mb-4 overflow-hidden rounded-xl border border-accent">
                <div className="flex items-center justify-between bg-accent-soft px-4 py-3">
                  <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-accent-ink">
                    🎙 AI-generated session outline
                  </div>
                  <span className="text-[11.5px] text-ink-faint">
                    {outline
                      ? outline.live
                        ? "generated live via Claude API"
                        : "simulated — add ANTHROPIC_API_KEY to go live"
                      : "grounded in your assignment + JD text"}
                  </span>
                </div>
                <div className="space-y-3.5 px-5 py-[18px]">
                  {outlineLoading && (
                    <p className="text-[13px] text-ink-faint">Generating outline…</p>
                  )}

                  {!outlineLoading && outline && (
                    <>
                      <div>
                        <h4 className="font-display text-[15px]">Opening</h4>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                          &quot;{outline.opening}&quot;
                        </p>
                      </div>
                      <div>
                        <h4 className="font-display text-[15px]">Key points to cover</h4>
                        <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                          {outline.keyPoints.join(" · ")}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-display text-[15px]">Anticipated questions</h4>
                        <div className="mt-1 space-y-2">
                          {outline.faqs.map((f) => (
                            <div key={f.question}>
                              <p className="text-[13px] font-semibold">&quot;{f.question}&quot;</p>
                              <p className="text-[12.5px] text-ink-soft">{f.answer}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <div>
                    <h4 className="font-display text-[15px]">Tone</h4>
                    <div className="mt-1.5 flex gap-2">
                      {MENTOR_TONES.map((t) => (
                        <button
                          key={t}
                          onClick={() => setTone(t)}
                          disabled={approved || approving}
                          aria-pressed={tone === t}
                          className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold disabled:cursor-not-allowed ${
                            tone === t
                              ? "border-accent bg-accent-soft text-accent-ink"
                              : "border-border text-ink-soft disabled:opacity-50"
                          }`}
                        >
                          {TONE_LABEL[t]}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11.5px] text-ink-faint">
                      {approved ? "Saved with the approval." : "Saved when you approve."} The
                      AI Mentor uses it for its answers to students when the Claude API is
                      connected; the simulated mentor ignores it.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  ← Back
                </Button>
                <Button variant="primary" disabled={approving} onClick={approveAndSchedule}>
                  {approved
                    ? "✓ Approved — session scheduled"
                    : approving
                      ? "Saving…"
                      : "Approve & schedule session →"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-[18px]">
      <label className="mb-1.5 block text-[12.5px] font-semibold">
        {label}
        {hint && <span className="ml-1.5 font-normal text-ink-faint">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <b className="block font-mono text-[17px] text-good">{value}</b>
      <span className="text-[11px] text-ink-soft">{label}</span>
    </div>
  );
}
