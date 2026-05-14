"use client";

import { useMemo, useState } from "react";
import { useReactFlow } from "@xyflow/react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Table } from "@/shared/schema/types";
import { tableNodeId } from "@/features/canvas/lib/graph";

export function TablesSidebar({
  tables,
  open,
  onClose,
  flaggedTables,
  orphanTables,
}: {
  tables: Table[];
  open: boolean;
  onClose: () => void;
  flaggedTables?: Set<string>;
  orphanTables?: Set<string>;
}) {
  const rf = useReactFlow();
  const [q, setQ] = useState("");

  const sorted = useMemo(
    () =>
      [...tables].sort((a, b) => {
        if (a.schema === b.schema) return a.name.localeCompare(b.name);
        return a.schema.localeCompare(b.schema);
      }),
    [tables],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter(
      (t) =>
        t.name.toLowerCase().includes(needle) ||
        t.schema.toLowerCase().includes(needle),
    );
  }, [sorted, q]);

  if (!open) return null;

  function focus(table: Table) {
    const id = tableNodeId(table);
    rf.fitView({
      nodes: [{ id }],
      duration: 600,
      maxZoom: 1.2,
      minZoom: 0.6,
      padding: 0.4,
    });
  }

  return (
    <div className="absolute top-16 right-4 z-20 w-[240px] overflow-hidden rounded-[12px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)]/95 backdrop-blur">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-3 py-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[var(--color-mute)]">
          Tables · {tables.length}
        </span>
        <button
          onClick={onClose}
          aria-label="Close tables panel"
          className="grid h-5 w-5 place-items-center rounded text-[var(--color-charcoal)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-ink)]"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      <div className="relative border-b border-[var(--color-hairline)] px-3 py-2">
        <Search className="pointer-events-none absolute top-1/2 left-[14px] h-3 w-3 -translate-y-1/2 text-[var(--color-mute)]" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tables…"
          className="w-full bg-transparent pl-[18px] font-mono text-[12px] text-[var(--color-ink)] placeholder:text-[var(--color-mute)] focus:outline-none"
        />
      </div>

      <ul className="max-h-[420px] overflow-y-auto py-1">
        {filtered.length === 0 ? (
          <li className="px-3 py-2 font-mono text-[12px] text-[var(--color-mute)]">
            no matches
          </li>
        ) : (
          filtered.map((t) => {
            const id = tableNodeId(t);
            const isFlagged = flaggedTables?.has(id);
            const isOrphan = orphanTables?.has(id);
            return (
              <li key={id}>
                <button
                  onClick={() => focus(t)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left transition-colors hover:bg-[var(--color-surface-elevated)]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "inline-block h-1.5 w-1.5 shrink-0 rounded-full",
                        isOrphan
                          ? "bg-[var(--color-accent-red)]"
                          : isFlagged
                            ? "bg-[var(--color-accent-orange)]"
                            : "bg-[var(--color-ash)]",
                      )}
                    />
                    <span className="truncate font-mono text-[12px] text-[var(--color-ink)]">
                      {t.name}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--color-mute)]">
                    {t.columns.length}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
