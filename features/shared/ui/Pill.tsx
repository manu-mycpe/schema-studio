import * as React from "react";
import { cn } from "@/lib/cn";

type Variant = "neutral" | "amber" | "blue" | "green" | "red";

const variants: Record<Variant, string> = {
  neutral:
    "bg-[var(--color-surface-elevated)] text-[var(--color-body)] border border-[var(--color-hairline)]",
  amber:
    "bg-[rgba(255,197,61,0.08)] text-[var(--color-accent-yellow)] border border-[rgba(255,197,61,0.25)]",
  blue:
    "bg-[rgba(59,158,255,0.08)] text-[var(--color-accent-blue)] border border-[rgba(59,158,255,0.25)]",
  green:
    "bg-[rgba(17,255,153,0.07)] text-[var(--color-accent-green)] border border-[rgba(17,255,153,0.25)]",
  red:
    "bg-[rgba(255,32,71,0.08)] text-[var(--color-accent-red)] border border-[rgba(255,32,71,0.3)]",
};

export type PillProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: Variant;
};

export function Pill({
  className,
  variant = "neutral",
  children,
  ...props
}: PillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-none tracking-tight",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
