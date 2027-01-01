import type { MentorTone } from "@/generated/prisma/enums";

/**
 * The AI Mentor tone chosen in the session wizard (`Session.tone`). No
 * server imports here, so the wizard page can use the labels too.
 */
export const MENTOR_TONES: readonly MentorTone[] = ["casual", "formal"];

export const TONE_LABEL: Record<MentorTone, string> = {
  casual: "Encouraging & casual",
  formal: "Formal & direct",
};

/** The words that go into the AI Mentor's system prompt ("... in a <phrase> tone"). */
export const TONE_PROMPT: Record<MentorTone, string> = {
  casual: "warm, encouraging",
  formal: "formal, direct",
};

export function isMentorTone(value: unknown): value is MentorTone {
  return (MENTOR_TONES as readonly unknown[]).includes(value);
}
