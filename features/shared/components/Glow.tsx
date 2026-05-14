import { cn } from "@/lib/cn";

type Color = "orange" | "blue" | "green" | "red";

/**
 * Atmospheric radial wash anchored at the top of a section.
 * Used per DESIGN.md — never as a solid surface.
 */
export function Glow({
  color = "blue",
  className,
}: {
  color?: Color;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 h-[420px]",
        {
          orange: "glow-orange",
          blue: "glow-blue",
          green: "glow-green",
          red: "glow-red",
        }[color],
        className,
      )}
    />
  );
}
