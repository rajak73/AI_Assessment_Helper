import type { RatingLevel, EngagementLevel } from "./types";
import type { PillTone } from "@/components/ui/Pill";

const STATUS_META: Record<string, { tone: PillTone; label: string }> = {
  live: { tone: "live", label: "Live" },
  waiting: { tone: "live", label: "Waiting room" },
  scheduled: { tone: "scheduled", label: "Scheduled" },
  pending_approval: { tone: "scheduled", label: "Pending approval" },
  completed: { tone: "completed", label: "Completed" },
  draft: { tone: "draft", label: "Draft" },
  failed: { tone: "critical", label: "Failed" },
};

export function statusMeta(status: string) {
  return STATUS_META[status] ?? { tone: "draft" as PillTone, label: status };
}

export const ratingMeta: Record<RatingLevel, { tone: PillTone; label: string }> = {
  strong: { tone: "good", label: "Strong" },
  adequate: { tone: "warn", label: "Adequate" },
  weak: { tone: "critical", label: "Weak" },
};

export const engagementMeta: Record<EngagementLevel, { tone: PillTone; label: string }> = {
  high: { tone: "good", label: "High" },
  moderate: { tone: "warn", label: "Moderate" },
  low: { tone: "critical", label: "Low" },
};
