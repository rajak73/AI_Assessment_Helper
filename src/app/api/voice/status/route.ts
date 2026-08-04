import { NextResponse } from "next/server";
import { isSttConfigured, isTtsConfigured } from "@/lib/voice";
import { isLiveKitConfigured } from "@/lib/livekit";
import { isLiveAiConfigured } from "@/lib/ai-mentor";

export async function GET() {
  return NextResponse.json({
    stt: isSttConfigured(),
    tts: isTtsConfigured(),
    liveKit: isLiveKitConfigured(),
    llm: isLiveAiConfigured(),
  });
}
