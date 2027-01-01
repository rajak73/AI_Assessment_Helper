import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { answerStudentQuestion, isLiveAiConfigured } from "@/lib/ai-mentor";
import { findSeat, requireJoinAccess } from "@/lib/join-access";

const MAX_QUESTION_CHARS = 2000;
const MAX_NAME_CHARS = 100;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;

  // Each question is a paid LLM call: only invited students (join-link
  // meeting code) or signed-in staff of this tenant, rate limited.
  const access = await requireJoinAccess(req, {
    sessionId,
    bucket: "chat",
    limit: 20,
    windowMs: 60_000,
  });
  if (!access.ok) return access.response;

  const body = await req.json().catch(() => null);
  const { question, student, studentName } = (body ?? {}) as {
    question?: unknown;
    student?: unknown;
    studentName?: unknown;
  };

  if (typeof question !== "string" || !question.trim()) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return NextResponse.json(
      { error: `Questions are limited to ${MAX_QUESTION_CHARS} characters.` },
      { status: 413 }
    );
  }

  const session = await db.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Students on the roster are named from their record, not from what the
  // page sends; anyone else gives the name they typed in the lobby.
  const seat = await findSeat(sessionId, student);
  const name =
    seat?.student.name ??
    (typeof studentName === "string" && studentName.trim()
      ? studentName.trim().slice(0, MAX_NAME_CHARS)
      : "Student");
  if (seat) {
    await db.sessionStudent.update({
      where: { id: seat.id },
      data: { questionsAsked: { increment: 1 } },
    });
  }

  const result = await answerStudentQuestion(
    {
      title: session.title,
      description: session.description,
      jobDescription: session.jobDescription,
      tone: session.tone,
    },
    question
  );

  // The escalation id goes back only to the student who asked: the join page
  // uses it to fetch the mentor's reply (see escalations/replies/route.ts).
  let escalationId: string | null = null;
  if (result.escalate) {
    const escalation = await db.escalation.create({
      data: {
        sessionId,
        studentName: name,
        question,
        reason: result.reason || "AI Mentor was not confident in an answer.",
      },
      select: { id: true },
    });
    escalationId = escalation.id;
  }

  return NextResponse.json({
    answer: result.answer,
    escalated: result.escalate,
    escalationId,
    live: isLiveAiConfigured(),
  });
}
