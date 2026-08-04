import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-xl border border-border bg-paper-raised p-5 shadow-[0_1px_2px_var(--shadow)] ${className}`}
      {...props}
    />
  );
}

export function CardTitle({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`font-display text-[17px] leading-tight ${className}`}
      {...props}
    />
  );
}

export function CardSub({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`mt-1 text-[12px] text-ink-faint ${className}`}
      {...props}
    />
  );
}
