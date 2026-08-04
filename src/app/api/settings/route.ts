import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";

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

  const body = await req.json();
  const {
    reminder24h,
    reminder1h,
    reminder5min,
    escalationNotify,
    recordingConsentMode,
    dataRegion,
    recordingRetentionDays,
    waitingRoomBaseMinutes,
    waitingRoomExtensionMinutes,
    lowTurnoutThresholdPct,
  } = body;

  const data = {
    reminder24h,
    reminder1h,
    reminder5min,
    escalationNotify,
    recordingConsentMode,
    dataRegion,
    recordingRetentionDays,
    waitingRoomBaseMinutes,
    waitingRoomExtensionMinutes,
    lowTurnoutThresholdPct,
  };

  const settings = await db.tenantSettings.upsert({
    where: { tenantId: session.user.tenantId },
    update: data,
    create: { tenantId: session.user.tenantId, ...data },
  });

  return NextResponse.json(settings);
}
