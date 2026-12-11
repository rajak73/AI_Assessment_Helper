import { NextResponse } from "next/server";
import { synthesizeSpeech, isTtsConfigured } from "@/lib/voice";
import { requireJoinAccess } from "@/lib/join-access";

const MAX_TEXT_CHARS = 1000;

export async function POST(req: Request) {
  if (!isTtsConfigured()) {
    return NextResponse.json({ error: "Text-to-speech is not configured" }, { status: 503 });
  }

  // Paid per character: invited students (meeting code) or signed-in staff only.
  const access = await requireJoinAccess(req, { bucket: "tts", limit: 20, windowMs: 60_000 });
  if (!access.ok) return access.response;

  const body = await req.json().catch(() => null);
  const { text } = (body ?? {}) as { text?: unknown };
  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  try {
    const audio = await synthesizeSpeech(text.slice(0, MAX_TEXT_CHARS));
    return new NextResponse(audio, {
      headers: { "Content-Type": "audio/mpeg" },
    });
  } catch (err) {
    // Log the provider's message server-side; don't echo it to the browser.
    console.error("[voice/speak] synthesis failed:", err);
    return NextResponse.json({ error: "Speech synthesis failed" }, { status: 502 });
  }
}
