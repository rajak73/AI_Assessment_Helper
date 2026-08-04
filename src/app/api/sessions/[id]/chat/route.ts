import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { answerStudentQuestion, isLiveAiConfigured } from "@/lib/ai-mentor";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const body = await req.json();
  const { question, studentName } = body as { question?: string; studentName?: string };

  if (!question?.trim()) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }

  const session = await db.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const result = await answerStudentQuestion(
    {
      title: session.title,
      description: session.description,
      jobDescription: session.jobDescription,
    },
    question
  );

  if (result.escalate) {
    await db.escalation.create({
      data: {
        sessionId,
        studentName: studentName || "Student",
        question,
        reason: result.reason || "AI Mentor was not confident in an answer.",
      },
    });
  }

  return NextResponse.json({
    answer: result.answer,
    escalated: result.escalate,
    live: isLiveAiConfigured(),
  });
}
