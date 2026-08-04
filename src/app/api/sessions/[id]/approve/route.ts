import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

export async function POST(
  _req: Request,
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

  const updated = await db.session.update({
    where: { id },
    data: { toneApproved: true, status: "scheduled" },
  });

  return NextResponse.json({ id: updated.id, status: updated.status });
}
