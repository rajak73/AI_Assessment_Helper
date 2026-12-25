import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-ink",
  ghost:
    "bg-paper-raised border border-border text-ink hover:border-ink-faint",
  danger:
    "bg-critical-soft text-critical border border-critical/30 hover:bg-critical-soft/80",
};

/** Button styling for links and other elements that act as buttons. */
export function buttonClass(variant: Variant = "primary", className = "") {
  return `inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}
