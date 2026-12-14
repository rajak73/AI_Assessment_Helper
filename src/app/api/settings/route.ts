import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { isAdminRole } from "@/lib/roles";
import { parseSettingsUpdate } from "@/lib/settings-validation";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await db.tenantSettings.upsert({
    where: { tenantId: session.user.tenantId },
    update: {},
    create: { tenantId: session.user.tenantId },
  });

  return NextResponse.json(settings);
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // These settings apply to every session in the organization (reminders,
  // recording consent, data region), so only admins may change them.
  if (!isAdminRole(session.user.role)) {
    return NextResponse.json(
      { error: "Only institution admins can change organization settings." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = parseSettingsUpdate(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const settings = await db.tenantSettings.upsert({
    where: { tenantId: session.user.tenantId },
    update: parsed.data,
    create: { tenantId: session.user.tenantId, ...parsed.data },
  });

  return NextResponse.json(settings);
}
