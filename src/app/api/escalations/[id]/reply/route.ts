import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const { reply } = (await req.json()) as { reply?: string };

  const escalation = await db.escalation.findUnique({
    where: { id },
    include: { session: true },
  });
  if (!escalation || escalation.session.tenantId !== session.user.tenantId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await db.escalation.update({
    where: { id },
    data: { status: "resolved", reply: reply || null },
  });

  return NextResponse.json({ id: updated.id, status: updated.status });
}
