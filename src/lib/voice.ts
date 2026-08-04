/**
 * Voice I/O — STT (Deepgram) and TTS (ElevenLabs). This gives the AI Mentor
 * real spoken input/output on a single chat exchange (mic → transcript →
 * grounded answer → spoken reply) without depending on the full LiveKit
 * room being connected — a genuinely testable voice path, not a mock,
 * that layers under the LiveKit meeting once that's wired up too.
 */

export function isSttConfigured() {
  return Boolean(process.env.DEEPGRAM_API_KEY);
}

export function isTtsConfigured() {
  return Boolean(process.env.ELEVENLABS_API_KEY);
}

export async function transcribeAudio(audio: ArrayBuffer, mimeType: string): Promise<string> {
  if (!isSttConfigured()) {
    throw new Error("Deepgram is not configured (missing DEEPGRAM_API_KEY)");
  }

  const res = await fetch(
    "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true",
    {
      method: "POST",
      headers: {
        Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`,
        "Content-Type": mimeType,
      },
      body: audio,
    }
  );

  if (!res.ok) {
    throw new Error(`Deepgram request failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return data?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
}

// A warm, clear default voice (ElevenLabs' "Rachel"). Swap via
// ELEVENLABS_VOICE_ID if you want a different AI Mentor persona.
const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";

export async function synthesizeSpeech(text: string): Promise<ArrayBuffer> {
  if (!isTtsConfigured()) {
    throw new Error("ElevenLabs is not configured (missing ELEVENLABS_API_KEY)");
  }

  const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": process.env.ELEVENLABS_API_KEY!,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_turbo_v2_5",
        voice_settings: { stability: 0.45, similarity_boost: 0.75 },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`ElevenLabs request failed: ${res.status} ${await res.text()}`);
  }

  return res.arrayBuffer();
}
