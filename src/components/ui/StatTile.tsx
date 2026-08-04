import { Sparkline } from "./Sparkline";

export function StatTile({
  label,
  value,
  suffix,
  delta,
  deltaTone = "up",
  spark,
  alert = false,
}: {
  label: string;
  value: string;
  suffix?: string;
  delta?: string;
  deltaTone?: "up" | "warn";
  spark?: number[];
  alert?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border bg-paper-raised p-4 shadow-[0_1px_2px_var(--shadow)] ${
        alert ? "border-critical/40" : "border-border"
      }`}
    >
      <div className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">
        {label}
      </div>
      <div className="mt-2 flex items-baseline justify-between">
        <span
          className={`tabnum font-mono text-[25px] font-semibold ${
            alert ? "text-critical" : ""
          }`}
        >
          {value}
          {suffix && (
            <span className="ml-0.5 text-sm text-ink-faint">{suffix}</span>
          )}
        </span>
        {delta && (
          <span
            className={`text-xs font-semibold ${
              deltaTone === "up" ? "text-good" : "text-critical"
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      {spark && <Sparkline points={spark} />}
    </div>
  );
}
