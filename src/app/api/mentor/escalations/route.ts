import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const live = await db.session.findFirst({
    where: { tenantId: session.user.tenantId, status: "live" },
  });
  if (!live) {
    return NextResponse.json({ session: null, escalations: [] });
  }

  const escalations = await db.escalation.findMany({
    where: { sessionId: live.id, status: "open" },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    session: { id: live.id, title: live.title },
    escalations,
  });
}
