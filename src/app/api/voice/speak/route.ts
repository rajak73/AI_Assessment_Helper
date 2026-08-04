import { NextResponse } from "next/server";
import { synthesizeSpeech, isTtsConfigured } from "@/lib/voice";

export async function POST(req: Request) {
  if (!isTtsConfigured()) {
    return NextResponse.json({ error: "Text-to-speech is not configured" }, { status: 503 });
  }

  const { text } = (await req.json()) as { text?: string };
  if (!text?.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  try {
    const audio = await synthesizeSpeech(text.slice(0, 1000));
    return new NextResponse(audio, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Speech synthesis failed" },
      { status: 502 }
    );
  }
}
