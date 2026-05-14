import { cn } from "@/lib/cn";

type Status = "live" | "stale" | "offline";

/** The `.status-text` + dot from mockup-v4.html nav. */
export function ConnectionStatus({
  status = "live",
  label,
}: {
  status?: Status;
  label?: string;
}) {
  const dotColor = {
    live: "bg-[var(--color-accent-green)] shadow-[0_0_8px_var(--color-accent-green-glow)]",
    stale: "bg-[var(--color-accent-yellow)]",
    offline: "bg-[var(--color-stone)]",
  }[status];

  const text = label ?? { live: "Live", stale: "Stale", offline: "Offline" }[status];

  return (
    <span className="inline-flex items-center gap-2 text-[12px] text-[var(--color-charcoal)] font-mono">
      <span className={cn("h-2 w-2 rounded-full", dotColor)} />
      {text}
    </span>
  );
}
