import Anthropic from "@anthropic-ai/sdk";

type SessionContext = {
  title: string;
  description: string;
  jobDescription: string;
};

export type MentorAnswer = {
  answer: string;
  escalate: boolean;
  reason?: string;
};

export type SessionOutline = {
  opening: string;
  keyPoints: string[];
  faqs: { question: string; answer: string }[];
};

export type SkillFeedback = {
  skillGap: { skill: string; pct: number }[];
  suggestions: string[];
};

export type StudentEvaluation = {
  participationScore: number;
  communication: "strong" | "adequate" | "weak";
  engagement: "high" | "moderate" | "low";
  aiRemarks: string;
};

export type LearningRoadmap = {
  summary: string;
  milestones: {
    title: string;
    durationDays: number;
    focus: string;
    resources: string[];
    practiceTasks: string[];
  }[];
};

export type EngagementSignals = {
  name: string;
  questionsAsked: number;
  speakingSeconds: number;
  durationMinutes: number;
};

const client = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

export function isLiveAiConfigured() {
  return client !== null;
}

/**
 * AI Mentor / QA agent (see design doc Part V). Grounds every answer in the
 * session's Assignment Description + JD, and escalates to the mentor rather
 * than guessing when the question falls outside that material — this is
 * what makes BR3 ("every AI statement traceable to source") enforceable.
 */
export async function answerStudentQuestion(
  session: SessionContext,
  question: string
): Promise<MentorAnswer> {
  if (client) return answerWithClaude(session, question);
  return answerSimulated(session, question);
}

export async function generateSessionOutline(
  session: SessionContext
): Promise<SessionOutline> {
  if (client) return outlineWithClaude(session);
  return outlineSimulated(session);
}

/**
 * Skill Gap Analyzer agent (design doc Part V) — compares a student's
 * in-session performance against the JD to produce the skill-gap report
 * and improvement suggestions on their personal report.
 */
export async function generateSkillFeedback(
  session: SessionContext,
  student: { name: string; participationScore: number | null; aiRemarks: string }
): Promise<SkillFeedback> {
  if (client) return skillFeedbackWithClaude(session, student);
  return skillFeedbackSimulated(session, student);
}

/**
 * Student Evaluator agent (design doc Part V) — runs once per joined
 * student when a session completes, turning raw engagement signals
 * (questions asked, speaking time) into the participation score,
 * communication/engagement ratings, and AI remarks on their report. This
 * is deliberately NOT run live — cost is bounded to once per student per
 * session, same rationale as the design doc's model-tiering section.
 */
export async function evaluateStudentParticipation(
  session: SessionContext,
  signals: EngagementSignals
): Promise<StudentEvaluation> {
  if (client) return evaluationWithClaude(session, signals);
  return evaluationSimulated(signals);
}

/**
 * Learning Roadmap Generator agent (design doc Part V, BRD "New Features"
 * #8). Turns a student's skill-gap results into a concrete, sequenced study
 * plan — weakest skills first, since that's where a real roadmap earns its
 * keep over a generic resource list.
 */
export async function generateLearningRoadmap(
  session: SessionContext,
  student: { name: string },
  skillFeedback: SkillFeedback
): Promise<LearningRoadmap> {
  if (client) return roadmapWithClaude(session, student, skillFeedback);
  return roadmapSimulated(student, skillFeedback);
}

// ---------------------------------------------------------------------------
// Real Claude API path
// ---------------------------------------------------------------------------

const GROUNDING_RULES = `You are the AI Mentor for a live assignment guidance session. You ONLY know
what is in the Assignment Description and Job Description below — do not
invent assignment-specific or company-specific facts beyond it. If a
question can't be answered confidently from that material, do not guess:
start your reply with the literal token "ESCALATE:" followed by one honest
sentence telling the student you'll flag it for their mentor, and briefly
note why. Otherwise answer directly and helpfully in 2-4 sentences, in a
warm, encouraging tone, as if speaking out loud in a live session.`;

async function answerWithClaude(
  session: SessionContext,
  question: string
): Promise<MentorAnswer> {
  const msg = await client!.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 300,
    system: `${GROUNDING_RULES}\n\nAssignment: ${session.title}\nAssignment Description: ${session.description}\nJob Description: ${session.jobDescription}`,
    messages: [{ role: "user", content: question }],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  if (text.startsWith("ESCALATE:")) {
    const reason = text.replace("ESCALATE:", "").trim();
    return {
      answer: reason || "I'll flag this for your mentor to follow up on.",
      escalate: true,
      reason,
    };
  }

  return { answer: text, escalate: false };
}

async function outlineWithClaude(session: SessionContext): Promise<SessionOutline> {
  const msg = await client!.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 700,
    system:
      "You generate a session outline for an AI Mentor about to run a live assignment briefing. Respond with ONLY valid JSON matching this shape, no prose, no markdown fences: " +
      `{"opening": string, "keyPoints": string[3-6], "faqs": [{"question": string, "answer": string}, ...2-3 items]}. ` +
      "The opening is a first-person spoken greeting the AI Mentor will say out loud. Ground everything in the assignment/JD text given.",
    messages: [
      {
        role: "user",
        content: `Assignment: ${session.title}\nAssignment Description: ${session.description}\nJob Description: ${session.jobDescription}`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  try {
    return JSON.parse(text) as SessionOutline;
  } catch {
    return outlineSimulated(session);
  }
}

async function skillFeedbackWithClaude(
  session: SessionContext,
  student: { name: string; participationScore: number | null; aiRemarks: string }
): Promise<SkillFeedback> {
  const msg = await client!.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 600,
    system:
      "You are a Skill Gap Analyzer for an assignment guidance platform. Respond with ONLY valid JSON, no prose, no markdown fences: " +
      `{"skillGap": [{"skill": string, "pct": 0-100}, ...3-5 items], "suggestions": string[2-4]}. ` +
      "Derive skill names from the Job Description. Base percentages and suggestions on the student's session performance notes below — be specific and encouraging, not generic.",
    messages: [
      {
        role: "user",
        content: `Job Description: ${session.jobDescription}\nAssignment: ${session.description}\nStudent: ${student.name}\nParticipation score: ${student.participationScore ?? "n/a"}\nMentor/AI notes from the session: ${student.aiRemarks}`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  try {
    return JSON.parse(text) as SkillFeedback;
  } catch {
    return skillFeedbackSimulated(session, student);
  }
}

async function evaluationWithClaude(
  session: SessionContext,
  signals: EngagementSignals
): Promise<StudentEvaluation> {
  const msg = await client!.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 400,
    system:
      "You are a Student Evaluator for an assignment guidance session. Respond with ONLY valid JSON, no prose, no markdown fences: " +
      `{"participationScore": 0-100, "communication": "strong"|"adequate"|"weak", "engagement": "high"|"moderate"|"low", "aiRemarks": string}. ` +
      "Base the evaluation strictly on the engagement signals given — questions asked and speaking time relative to session length. Write aiRemarks as one or two specific, encouraging sentences a mentor could paste into a report.",
    messages: [
      {
        role: "user",
        content: `Assignment: ${session.title}\nStudent: ${signals.name}\nSession length: ${signals.durationMinutes} minutes\nQuestions asked: ${signals.questionsAsked}\nSpeaking time: ${signals.speakingSeconds} seconds`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  try {
    return JSON.parse(text) as StudentEvaluation;
  } catch {
    return evaluationSimulated(signals);
  }
}

async function roadmapWithClaude(
  session: SessionContext,
  student: { name: string },
  skillFeedback: SkillFeedback
): Promise<LearningRoadmap> {
  const msg = await client!.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 800,
    system:
      "You are a Learning Roadmap Generator for an assignment guidance platform. Respond with ONLY valid JSON, no prose, no markdown fences: " +
      `{"summary": string, "milestones": [{"title": string, "durationDays": number, "focus": string, "resources": string[2-3], "practiceTasks": string[1-3]}, ...3-5 items]}. ` +
      "Order milestones by the student's weakest skills first. Keep resources generic-but-real (doc types, practice patterns) since you don't have live links. Be specific to the actual skill names given, not generic advice.",
    messages: [
      {
        role: "user",
        content: `Job Description: ${session.jobDescription}\nStudent: ${student.name}\nSkill gap results (skill: score out of 100): ${skillFeedback.skillGap.map((s) => `${s.skill}: ${s.pct}`).join(", ")}\nExisting suggestions: ${skillFeedback.suggestions.join(" | ")}`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  try {
    return JSON.parse(text) as LearningRoadmap;
  } catch {
    return roadmapSimulated(student, skillFeedback);
  }
}

// ---------------------------------------------------------------------------
// Simulated fallback (no ANTHROPIC_API_KEY set) — deterministic, but still
// grounded in the actual assignment/JD text and still demonstrates the
// escalate-when-out-of-scope behavior, so the rest of the app is fully
// exercisable without a live API key.
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "this","that","with","from","have","does","doing","what","when","where",
  "which","about","your","will","would","could","should","there","their",
  "assignment","the","and","for","are","you","how","can","not",
]);

function keywordsOf(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 3 && !STOPWORDS.has(w))
    )
  );
}

function answerSimulated(session: SessionContext, question: string): MentorAnswer {
  const haystack = `${session.description} ${session.jobDescription}`;
  const haystackWords = new Set(keywordsOf(haystack));
  const questionWords = keywordsOf(question);
  const matches = questionWords.filter((w) => haystackWords.has(w));

  if (matches.length === 0) {
    return {
      answer:
        "I'm not fully certain that's covered in this assignment's material — let me flag it for your mentor to follow up on directly.",
      escalate: true,
      reason: "No matching terms found in the assignment/JD text.",
    };
  }

  const sentences = session.description
    .split(/(?<=[.!?])\s+/)
    .filter((s) => matches.some((m) => s.toLowerCase().includes(m)));
  const grounding = sentences[0] ?? session.description.split(/(?<=[.!?])\s+/)[0];

  return {
    answer: `Good question — that connects to "${matches[0]}" here. ${grounding} That's also relevant to the role: ${session.jobDescription.split(/(?<=[.!?])\s+/)[0]}`,
    escalate: false,
  };
}

function outlineSimulated(session: SessionContext): SessionOutline {
  const descKeywords = keywordsOf(session.description).slice(0, 5);
  const jdKeywords = keywordsOf(session.jobDescription).slice(0, 4);

  return {
    opening: `Hi everyone, I'm your AI guide for today's ${session.title || "assignment"}. Over the next hour I'll walk you through what you're building, why it matters for this role, and answer anything you're stuck on.`,
    keyPoints:
      descKeywords.length > 0
        ? descKeywords.map((k) => k[0].toUpperCase() + k.slice(1))
        : ["Assignment walkthrough", "Evaluation criteria", "Live Q&A"],
    faqs: [
      {
        question: `Is ${jdKeywords[0] ?? "this skill"} required, or just preferred?`,
        answer: `Based on the JD, ${jdKeywords[0] ?? "this"} is emphasized — I'll clarify how strictly it's graded during the session.`,
      },
      {
        question: "What does a strong submission look like?",
        answer: `Focus on ${descKeywords[0] ?? "the core requirements"} and clear handling of edge cases — that's usually what separates a strong submission.`,
      },
    ],
  };
}

function skillFeedbackSimulated(
  session: SessionContext,
  student: { name: string; participationScore: number | null; aiRemarks: string }
): SkillFeedback {
  const jdKeywords = keywordsOf(session.jobDescription).slice(0, 5);
  const base = student.participationScore ?? 60;
  const remarksWords = new Set(keywordsOf(student.aiRemarks));

  const skillGap = (jdKeywords.length > 0 ? jdKeywords : ["core skills"]).map(
    (skill, i) => {
      // Skills the AI's session remarks actually mentioned score higher —
      // a crude but real signal, not random noise.
      const mentioned = remarksWords.has(skill);
      const pct = Math.max(
        15,
        Math.min(97, base + (mentioned ? 12 : -18) - i * 6)
      );
      return { skill: skill[0].toUpperCase() + skill.slice(1), pct };
    }
  );

  const weakest = [...skillGap].sort((a, b) => a.pct - b.pct)[0];
  const strongest = [...skillGap].sort((a, b) => b.pct - a.pct)[0];

  const suggestions = [
    `Spend more time on ${weakest?.skill.toLowerCase() ?? "the weaker areas above"} — it's the biggest gap against this JD right now.`,
    `Keep leaning into ${strongest?.skill.toLowerCase() ?? "your strengths"} — the session notes show it's already a strength.`,
    student.aiRemarks,
  ].filter(Boolean);

  return { skillGap, suggestions };
}

function evaluationSimulated(signals: EngagementSignals): StudentEvaluation {
  const speakingRatio = signals.speakingSeconds / (signals.durationMinutes * 60);
  // Deterministic scoring from real signals, not a random number — questions
  // asked and speaking-time ratio are the only engagement data this session
  // actually has without live meeting infra, so the score is bounded by them.
  const score = Math.round(
    Math.min(97, 35 + signals.questionsAsked * 12 + speakingRatio * 200)
  );

  const communication: StudentEvaluation["communication"] =
    score >= 80 ? "strong" : score >= 55 ? "adequate" : "weak";
  const engagement: StudentEvaluation["engagement"] =
    score >= 80 ? "high" : score >= 55 ? "moderate" : "low";

  const aiRemarks =
    signals.questionsAsked > 0
      ? `Asked ${signals.questionsAsked} question${signals.questionsAsked === 1 ? "" : "s"} during the session and spoke for about ${Math.round(signals.speakingSeconds / 60)} minute(s) — ${engagement} engagement overall.`
      : `Attended for the session but didn't ask questions or speak much — worth a quick follow-up to check understanding.`;

  return { participationScore: score, communication, engagement, aiRemarks };
}

function roadmapSimulated(
  student: { name: string },
  skillFeedback: SkillFeedback
): LearningRoadmap {
  const ordered = [...skillFeedback.skillGap].sort((a, b) => a.pct - b.pct);
  const weakest = ordered.slice(0, Math.min(4, ordered.length));

  const milestones = weakest.map((s, i) => ({
    title: `Strengthen ${s.skill}`,
    durationDays: s.pct < 40 ? 7 : s.pct < 70 ? 5 : 3,
    focus:
      s.pct < 40
        ? `Currently the biggest gap (${s.pct}/100) — start from fundamentals.`
        : `Solid base (${s.pct}/100) — focus on applying it under real constraints.`,
    resources: [
      `Official documentation / reference material for ${s.skill}`,
      `A worked-example project that uses ${s.skill} end-to-end`,
    ],
    practiceTasks: [
      `Rebuild one part of the assignment focused only on ${s.skill}`,
      i === 0 ? `Explain ${s.skill} out loud in under a minute — tests real understanding, not recall.` : `Get feedback from a peer or mentor specifically on ${s.skill}`,
    ],
  }));

  const summary =
    milestones.length > 0
      ? `${student.name}'s roadmap prioritizes ${milestones[0].title.replace("Strengthen ", "")} first, since it's the largest gap against this role — then works through the rest in order of impact.`
      : `${student.name} is well-matched to this role's requirements already — focus on breadth and speed rather than filling gaps.`;

  return { summary, milestones };
}
