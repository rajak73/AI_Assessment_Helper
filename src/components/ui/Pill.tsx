import type { ReactNode } from "react";

const tones = {
  live: "bg-live-soft text-live",
  scheduled: "bg-accent-soft text-accent-ink",
  completed: "bg-good-soft text-good",
  draft: "bg-border-soft text-ink-faint",
  good: "bg-good-soft text-good",
  warn: "bg-live-soft text-live",
  critical: "bg-critical-soft text-critical",
  neutral: "bg-border-soft text-ink-faint",
} as const;

export type PillTone = keyof typeof tones;

export function Pill({
  tone,
  children,
  dot = true,
}: {
  tone: PillTone;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={`inline-flex w-max items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${tones[tone]}`}
    >
      {dot && (
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      )}
      {children}
    </span>
  );
}
