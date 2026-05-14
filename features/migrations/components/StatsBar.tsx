import { formatMs } from "@/lib/format";
import type { Migration } from "@/features/migrations/lib/types";

export function StatsBar({ migrations }: { migrations: Migration[] }) {
  const totalRows = migrations.reduce(
    (n, m) => n + (m.affected_rows ?? 0),
    0,
  );
  const totalTime = migrations.reduce(
    (n, m) => n + (m.est_time_ms ?? 0),
    0,
  );
  const totalLock = migrations.reduce(
    (n, m) => n + (m.est_lock_ms ?? 0),
    0,
  );
  const destructive = migrations.filter((m) =>
    m.classification.includes("destructive"),
  ).length;

  return (
    <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-[var(--color-hairline-strong)] bg-[var(--color-hairline)] md:grid-cols-4">
      <Stat label="Migrations" value={migrations.length.toString()} />
      <Stat label="Rows touched" value={totalRows.toLocaleString()} />
      <Stat label="Estimated runtime" value={formatMs(totalTime)} />
      <Stat
        label="Destructive"
        value={destructive.toString()}
        accent={destructive > 0 ? "amber" : undefined}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "amber" | "red";
}) {
  return (
    <div className="bg-[var(--color-surface-card)] px-5 py-4">
      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
        {label}
      </p>
      <p
        className="mt-2 font-display text-[28px] leading-none tracking-[-0.015em]"
        style={{
          color:
            accent === "amber"
              ? "var(--color-accent-orange)"
              : accent === "red"
                ? "var(--color-accent-red)"
                : "var(--color-ink)",
        }}
      >
        {value}
      </p>
    </div>
  );
}
