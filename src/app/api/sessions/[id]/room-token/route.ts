import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { canStudentJoin } from "@/lib/session-rules";
import { ROOM_HEADER } from "@/lib/join-access";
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

  if (role !== "mentor" && role !== "student") {
    return NextResponse.json({ error: "role must be mentor or student" }, { status: 400 });
  }

  if (role === "mentor") {
    const authSession = await auth();
    if (!authSession || authSession.user.tenantId !== targetSession.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (!canStudentJoin(targetSession, req.headers.get(ROOM_HEADER))) {
    // Students have no accounts; they prove they were invited with the
    // meeting code from their join link, as the AI Mentor endpoints do.
    return NextResponse.json({ error: "This meeting link isn't valid for this session." }, { status: 403 });
  }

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
