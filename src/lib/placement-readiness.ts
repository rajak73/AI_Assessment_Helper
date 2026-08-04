import type { SkillFeedback } from "@/lib/ai-mentor";

/**
 * Placement Readiness Analyzer (BRD "New Features" #6). Deterministic
 * aggregation, not an LLM call — it's a weighted combination of signals
 * that already exist (skill-gap %, participation score, communication/
 * engagement ratings) rather than something that needs generation. Keeping
 * it a pure function makes the score reproducible and auditable, which
 * matters more here than for open-ended text like remarks.
 */

export type PlacementReadiness = {
  score: number;
  label: "Placement Ready" | "Nearly Ready" | "Developing" | "Needs Foundational Work";
  breakdown: {
    skillMatch: number;
    participation: number;
    communicationAdjustment: number;
    engagementAdjustment: number;
  };
};

export function computePlacementReadiness(input: {
  skillGap: SkillFeedback["skillGap"];
  participationScore: number | null;
  communication: "strong" | "adequate" | "weak" | null;
  engagement: "high" | "moderate" | "low" | null;
}): PlacementReadiness {
  const skillMatch =
    input.skillGap.length > 0
      ? Math.round(input.skillGap.reduce((sum, s) => sum + s.pct, 0) / input.skillGap.length)
      : 0;
  const participation = input.participationScore ?? 0;

  const communicationAdjustment =
    input.communication === "strong" ? 5 : input.communication === "weak" ? -5 : 0;
  const engagementAdjustment =
    input.engagement === "high" ? 5 : input.engagement === "low" ? -5 : 0;

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        skillMatch * 0.6 + participation * 0.4 + communicationAdjustment + engagementAdjustment
      )
    )
  );

  const label: PlacementReadiness["label"] =
    score >= 80
      ? "Placement Ready"
      : score >= 60
        ? "Nearly Ready"
        : score >= 40
          ? "Developing"
          : "Needs Foundational Work";

  return {
    score,
    label,
    breakdown: { skillMatch, participation, communicationAdjustment, engagementAdjustment },
  };
}
