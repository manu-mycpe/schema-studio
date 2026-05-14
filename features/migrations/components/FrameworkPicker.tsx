"use client";

import { cn } from "@/lib/cn";
import type { Framework } from "@/features/migrations/lib/types";

const FRAMEWORKS: { id: Framework; label: string; subtitle: string }[] = [
  { id: "raw-sql", label: "Raw SQL", subtitle: "Universal · .sql" },
  { id: "alembic", label: "Alembic", subtitle: "Python · SQLAlchemy" },
  { id: "prisma", label: "Prisma", subtitle: "Node · prisma.schema" },
  { id: "flyway", label: "Flyway", subtitle: "JVM · V{n}__name.sql" },
  { id: "drizzle", label: "Drizzle", subtitle: "TS · drizzle-kit" },
];

export function FrameworkPicker({
  value,
  onChange,
}: {
  value: Framework;
  onChange: (next: Framework) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
      {FRAMEWORKS.map((f) => {
        const active = value === f.id;
        return (
          <button
            key={f.id}
            onClick={() => onChange(f.id)}
            className={cn(
              "rounded-[10px] border px-4 py-3 text-left transition-colors",
              active
                ? "border-[var(--color-ink)] bg-[var(--color-surface-elevated)]"
                : "border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] hover:border-[var(--color-hairline-strong)] hover:bg-[var(--color-surface-elevated)]",
            )}
          >
            <p className="font-display text-[16px] leading-none tracking-[-0.01em] text-[var(--color-ink)]">
              {f.label}
            </p>
            <p className="mt-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--color-ash)]">
              {f.subtitle}
            </p>
          </button>
        );
      })}
    </div>
  );
}
