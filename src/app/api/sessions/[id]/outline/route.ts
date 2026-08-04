import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { generateSessionOutline, isLiveAiConfigured } from "@/lib/ai-mentor";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const targetSession = await db.session.findUnique({ where: { id } });
  if (!targetSession || targetSession.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const body = await req.json();
  const { title, description, jobDescription } = body as {
    title?: string;
    description?: string;
    jobDescription?: string;
  };

  const outline = await generateSessionOutline({
    title: title || targetSession.title,
    description: description || targetSession.description,
    jobDescription: jobDescription || targetSession.jobDescription,
  });

  return NextResponse.json({ ...outline, live: isLiveAiConfigured() });
}
