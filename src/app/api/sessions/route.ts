import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

export async function POST(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { title, description, jobDescription, templateId, saveAsTemplate } = body as {
    title?: string;
    description?: string;
    jobDescription?: string;
    templateId?: string;
    saveAsTemplate?: boolean;
  };

  if (!title || !description || !jobDescription) {
    return NextResponse.json(
      { error: "title, description, and jobDescription are required" },
      { status: 400 }
    );
  }

  let resolvedTemplateId = templateId ?? null;

  // Reusable Assignment/JD content (design doc §5, BRD Module 5) — a mentor
  // can either link an existing template or save this session's content as
  // a new one, so the next cohort doesn't need retyping.
  if (!resolvedTemplateId && saveAsTemplate) {
    const template = await db.assignmentTemplate.create({
      data: { tenantId: session.user.tenantId, title, description, jobDescription },
    });
    resolvedTemplateId = template.id;
  } else if (resolvedTemplateId) {
    const template = await db.assignmentTemplate.findUnique({ where: { id: resolvedTemplateId } });
    if (!template || template.tenantId !== session.user.tenantId) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
  }

  const created = await db.session.create({
    data: {
      tenantId: session.user.tenantId,
      createdById: session.user.id,
      templateId: resolvedTemplateId,
      title,
      description,
      jobDescription,
      status: "draft",
      scheduledStart: new Date(Date.now() + 24 * 60 * 60 * 1000),
      durationMinutes: 60,
    },
  });

  return NextResponse.json({ id: created.id, status: created.status }, { status: 201 });
}
