import { NextResponse } from "next/server";
import { transcribeAudio, isSttConfigured } from "@/lib/voice";
import { requireJoinAccess } from "@/lib/join-access";

// ~2 minutes of compressed webm/opus speech is well under 2 MB.
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  if (!isSttConfigured()) {
    return NextResponse.json({ error: "Speech-to-text is not configured" }, { status: 503 });
  }

  // Paid per audio minute: invited students (meeting code) or signed-in staff only.
  const access = await requireJoinAccess(req, { bucket: "stt", limit: 20, windowMs: 60_000 });
  if (!access.ok) return access.response;

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Audio clip is too large" }, { status: 413 });
  }

  const contentType = req.headers.get("content-type") || "audio/webm";
  const audio = await req.arrayBuffer();

  if (audio.byteLength === 0) {
    return NextResponse.json({ error: "No audio received" }, { status: 400 });
  }
  if (audio.byteLength > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Audio clip is too large" }, { status: 413 });
  }

  try {
    const transcript = await transcribeAudio(audio, contentType);
    return NextResponse.json({ transcript });
  } catch (err) {
    console.error("[voice/transcribe] transcription failed:", err);
    return NextResponse.json({ error: "Transcription failed" }, { status: 502 });
  }
}
