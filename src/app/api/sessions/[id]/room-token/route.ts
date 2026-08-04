import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { createRoomAccessToken, isLiveKitConfigured, getLiveKitUrl } from "@/lib/livekit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const body = await req.json();
  const { name, role } = body as { name?: string; role?: "mentor" | "student" };

  if (!name || !role) {
    return NextResponse.json({ error: "name and role are required" }, { status: 400 });
  }

  const targetSession = await db.session.findUnique({ where: { id: sessionId } });
  if (!targetSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (role === "mentor") {
    const authSession = await auth();
    if (!authSession || authSession.user.tenantId !== targetSession.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }
  // Students aren't authenticated yet (Phase 0 auth covers mentors/admins only —
  // see design doc §25), so any name may join as a student for now.

  if (!isLiveKitConfigured()) {
    return NextResponse.json(
      { configured: false, error: "Meeting infrastructure is not connected yet." },
      { status: 200 }
    );
  }

  const identity = `${role}-${name.toLowerCase().replace(/\s+/g, "-")}-${Math.random().toString(36).slice(2, 7)}`;
  const token = await createRoomAccessToken({
    roomName: targetSession.meetingRoomId,
    identity,
    name,
    role: role === "mentor" ? "mentor" : "student",
  });

  return NextResponse.json({ configured: true, token, url: getLiveKitUrl(), roomName: targetSession.meetingRoomId });
}
