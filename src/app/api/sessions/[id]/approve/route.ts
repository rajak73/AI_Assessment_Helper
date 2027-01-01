import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { isAdminRole } from "@/lib/roles";
import { canApprove } from "@/lib/session-rules";
import { isMentorTone } from "@/lib/mentor-tone";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // The wizard sends the AI Mentor tone picked on the preview step; it is
  // saved with the approval. Without a body the stored tone is kept.
  const body = await req.json().catch(() => null);
  const { tone } = (body ?? {}) as { tone?: unknown };
  if (tone !== undefined && !isMentorTone(tone)) {
    return NextResponse.json({ error: "tone must be casual or formal" }, { status: 400 });
  }

  const targetSession = await db.session.findUnique({ where: { id } });
  if (!targetSession || targetSession.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Only the mentor who owns the session, or an admin, may approve it.
  const isOwner = targetSession.createdById === authSession.user.id;
  if (!isOwner && !isAdminRole(authSession.user.role)) {
    return NextResponse.json({ error: "Only the session's mentor or an admin can approve it." }, { status: 403 });
  }

  // Approving again is a no-op rather than an error (double-click safe).
  if (targetSession.status === "scheduled" && targetSession.toneApproved) {
    return NextResponse.json({ id: targetSession.id, status: targetSession.status, tone: targetSession.tone });
  }

  // Never move a live, completed or failed session back to "scheduled".
  if (!canApprove(targetSession.status)) {
    return NextResponse.json(
      { error: `A session that is ${targetSession.status} can't be approved.` },
      { status: 409 }
    );
  }

  // Conditional update so two concurrent requests can't race past the check.
  const result = await db.session.updateMany({
    where: { id, status: { in: ["draft", "pending_approval"] } },
    data: { toneApproved: true, status: "scheduled", ...(tone ? { tone } : {}) },
  });
  if (result.count === 0) {
    return NextResponse.json({ error: "Session status changed; reload and try again." }, { status: 409 });
  }

  return NextResponse.json({ id, status: "scheduled", tone: tone ?? targetSession.tone });
}
