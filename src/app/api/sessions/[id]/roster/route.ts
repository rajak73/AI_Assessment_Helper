import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { notifyStudent } from "@/lib/notifications";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s-]{6,}$/;

function parseCsv(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.trim()));
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authSession = await auth();
  if (!authSession) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: sessionId } = await params;

  const targetSession = await db.session.findUnique({ where: { id: sessionId } });
  if (!targetSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  if (targetSession.tenantId !== authSession.user.tenantId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required (multipart form field 'file')" }, { status: 400 });
  }

  const text = await file.text();
  const rows = parseCsv(text);

  // Drop a header row if present ("name" appears in the first cell).
  const dataRows =
    rows.length > 0 && /name/i.test(rows[0][0] ?? "") ? rows.slice(1) : rows;

  const tenantId = authSession.user.tenantId;

  let accepted = 0;
  let duplicates = 0;
  const rejected: { row: number; reason: string }[] = [];
  const newlyInvited: { id: string; name: string; email: string; phone: string | null }[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const [name, phone, email] = dataRows[i];
    const rowNum = i + 1;

    if (!name) {
      rejected.push({ row: rowNum, reason: "missing name" });
      continue;
    }
    if (!email || !EMAIL_RE.test(email)) {
      rejected.push({ row: rowNum, reason: "invalid email" });
      continue;
    }
    if (phone && !PHONE_RE.test(phone)) {
      rejected.push({ row: rowNum, reason: "invalid phone" });
      continue;
    }

    const student = await db.student.upsert({
      where: { tenantId_email: { tenantId, email } },
      update: { name, phone: phone || undefined },
      create: { tenantId, name, email, phone: phone || undefined },
    });

    const existingLink = await db.sessionStudent.findUnique({
      where: { sessionId_studentId: { sessionId, studentId: student.id } },
    });

    if (existingLink) {
      duplicates++;
      continue;
    }

    await db.sessionStudent.create({
      data: { sessionId, studentId: student.id, inviteStatus: "invited" },
    });
    newlyInvited.push(student);
    accepted++;
  }

  await Promise.all(
    newlyInvited.map((student) => notifyStudent("invite", targetSession, student))
  );

  return NextResponse.json({ accepted, rejected, duplicates, invited: newlyInvited.length });
}
