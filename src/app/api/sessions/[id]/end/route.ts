import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { isAdminRole } from "@/lib/roles";
import { ENDABLE_STATUSES } from "@/lib/session-rules";
import { generateSessionReport } from "@/lib/session-lifecycle";

/** Ends a running session now instead of at its scheduled end, and writes the report. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const target = await db.session.findUnique({ where: { id } });
  if (!target || target.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (target.createdById !== authSession.user.id && !isAdminRole(authSession.user.role)) {
    return NextResponse.json({ error: "Only the session's mentor or an admin can end it." }, { status: 403 });
  }

  // Conditional on status, so a second click or the lifecycle cron can't end it twice.
  const { count } = await db.session.updateMany({
    where: { id, status: { in: [...ENDABLE_STATUSES] } },
    data: { status: "completed", actualEnd: new Date() },
  });
  if (count === 0) {
    return NextResponse.json({ error: `A session that is ${target.status} can't be ended.` }, { status: 409 });
  }

  await generateSessionReport(id);
  return NextResponse.json({ id, status: "completed" });
}
