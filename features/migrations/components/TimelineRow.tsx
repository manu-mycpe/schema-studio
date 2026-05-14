"use client";

import { cn } from "@/lib/cn";
import { Pill } from "@/features/shared/ui/Pill";
import { formatMs, formatNumber } from "@/lib/format";
import type { Migration } from "@/features/migrations/lib/types";

const CLASS_LABEL: Record<string, { label: string; variant: "neutral" | "amber" | "blue" | "green" | "red" }> = {
  destructive: { label: "destructive", variant: "red" },
  irreversible: { label: "irreversible", variant: "amber" },
  locking: { label: "locking", variant: "amber" },
  concurrent: { label: "concurrent", variant: "green" },
  additive: { label: "additive", variant: "neutral" },
};

export function TimelineRow({
  migration,
  onPreview,
  selected,
}: {
  migration: Migration;
  onPreview?: (m: Migration) => void;
  selected?: boolean;
}) {
  return (
    <article
      className={cn(
        "group relative ml-8 rounded-[12px] border bg-[var(--color-surface-card)] p-5 transition-colors",
        selected
          ? "border-[var(--color-ink)]"
          : "border-[var(--color-hairline-strong)] hover:border-[var(--color-hairline-strong)]",
      )}
    >
      {/* Timeline marker */}
      <span
        className={cn(
          "absolute top-6 -left-[35px] grid h-6 w-6 place-items-center rounded-full border-2 bg-[var(--color-canvas)] font-mono text-[10px]",
          migration.classification.includes("destructive")
            ? "border-[var(--color-accent-orange)] text-[var(--color-accent-orange)]"
            : "border-[var(--color-hairline-strong)] text-[var(--color-charcoal)]",
        )}
      >
        {String(migration.sequence).padStart(2, "0")}
      </span>

      <header className="mb-3 flex flex-wrap items-center gap-2">
        <code className="font-mono text-[11px] text-[var(--color-ash)]">
          {migration.id}
        </code>
        {migration.classification.map((c) => {
          const meta = CLASS_LABEL[c];
          if (!meta) return null;
          return (
            <Pill key={c} variant={meta.variant}>
              {meta.label}
            </Pill>
          );
        })}
      </header>

      <h3 className="font-display text-[20px] leading-[1.15] tracking-[-0.015em] text-[var(--color-ink)]">
        {migration.title}
      </h3>

      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] text-[var(--color-ash)]">
        {migration.affected_rows != null && (
          <Datum label="rows" value={formatNumber(migration.affected_rows)} />
        )}
        {migration.est_time_ms != null && (
          <Datum label="runtime" value={formatMs(migration.est_time_ms)} />
        )}
        {migration.est_lock_ms != null && migration.est_lock_ms > 0 && (
          <Datum label="lock" value={formatMs(migration.est_lock_ms)} />
        )}
      </dl>

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={() => onPreview?.(migration)}
          className="text-[13px] font-medium text-[var(--color-ink)] hover:underline"
        >
          Preview →
        </button>
        <span className="font-mono text-[11px] text-[var(--color-ash)]">
          {migration.status}
        </span>
      </div>
    </article>
  );
}

function Datum({ label, value }: { label: string; value: string }) {
  return (
    <span>
      <strong className="font-medium text-[var(--color-ink)]">{value}</strong>{" "}
      {label}
    </span>
  );
}
