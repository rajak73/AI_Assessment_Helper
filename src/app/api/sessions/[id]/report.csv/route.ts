import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { toCsv } from "@/lib/csv";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const session = await db.session.findUnique({
    where: { id },
    include: { students: { include: { student: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!session || session.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const csv = toCsv([
    ["Student", "Email", "Attendance", "Joined at", "Questions asked", "Participation score", "Communication", "Engagement", "AI remarks"],
    ...session.students.map((r) => [
      r.student.name,
      r.student.email,
      r.inviteStatus,
      r.joinTime?.toISOString(),
      r.questionsAsked,
      r.participationScore,
      r.communication,
      r.engagement,
      r.aiRemarks,
    ]),
  ]);
  const filename = `${session.title.replace(/[^\w-]+/g, "-").toLowerCase() || "session"}-report.csv`;

  // The byte-order mark makes Excel read non-Latin names as UTF-8.
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
