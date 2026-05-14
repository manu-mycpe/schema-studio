"use client";

import { cn } from "@/lib/cn";
import type { Finding } from "@/shared/findings/types";

export type SolutionFilters = {
  source: "all" | "linter" | "normalizer" | "ai";
};

export function FilterBar({
  filters,
  onChange,
  counts,
}: {
  filters: SolutionFilters;
  onChange: (next: SolutionFilters) => void;
  counts: Record<"all" | Finding["source"], number>;
}) {
  const items = [
    { id: "all" as const, label: "All" },
    { id: "normalizer" as const, label: "Normalization" },
    { id: "linter" as const, label: "Linter" },
    { id: "ai" as const, label: "AI" },
  ];
  return (
    <div className="mt-10 flex flex-wrap items-center gap-2 border-b border-[var(--color-hairline)] pb-4">
      {items.map((it) => {
        const active = filters.source === it.id;
        return (
          <button
            key={it.id}
            onClick={() => onChange({ ...filters, source: it.id })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-medium transition-colors",
              active
                ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-primary-on)]"
                : "border-[var(--color-hairline-strong)] text-[var(--color-charcoal)] hover:text-[var(--color-ink)]",
            )}
          >
            {it.label}
            <span
              className={cn(
                "font-mono text-[10.5px]",
                active ? "text-[var(--color-primary-on)]" : "text-[var(--color-ash)]",
              )}
            >
              {counts[it.id]}
            </span>
          </button>
        );
      })}
      <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
        sort: severity ↓
      </span>
    </div>
  );
}
