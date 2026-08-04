import { NextResponse } from "next/server";
import { transcribeAudio, isSttConfigured } from "@/lib/voice";

export async function POST(req: Request) {
  if (!isSttConfigured()) {
    return NextResponse.json({ error: "Speech-to-text is not configured" }, { status: 503 });
  }

  const contentType = req.headers.get("content-type") || "audio/webm";
  const audio = await req.arrayBuffer();

  if (audio.byteLength === 0) {
    return NextResponse.json({ error: "No audio received" }, { status: 400 });
  }

  try {
    const transcript = await transcribeAudio(audio, contentType);
    return NextResponse.json({ transcript });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Transcription failed" },
      { status: 502 }
    );
  }
}
