"use client";

import { useMemo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Diamond, Fingerprint, Hash, Key } from "lucide-react";
import { cn } from "@/lib/cn";
import { Pill } from "@/features/shared/ui/Pill";
import { formatNumber } from "@/lib/format";
import { handleId } from "@/features/canvas/lib/graph";
import type { Table } from "@/shared/schema/types";

export type TableNodeData = {
  table: Table;
  flagged?: boolean;
  orphan?: boolean;
  fkColumns?: string[];
  flaggedColumns?: string[];
};

const GLYPH_SIZE = 10;
const GLYPH_STROKE = 1.25;

export function TableNode({ data, selected }: NodeProps) {
  const { table, flagged, orphan, fkColumns, flaggedColumns } =
    data as TableNodeData;

  const flaggedSet = useMemo(
    () => new Set(flaggedColumns ?? []),
    [flaggedColumns],
  );
  const fkSet = useMemo(() => new Set(fkColumns ?? []), [fkColumns]);

  const flaggedCount = table.columns.filter((c) => flaggedSet.has(c.name))
    .length;

  return (
    <div
      className={cn(
        "min-w-[240px] overflow-hidden rounded-[12px] border bg-[var(--color-surface-card)] transition-colors",
        orphan
          ? "border-dashed border-[rgba(255,32,71,0.45)]"
          : flagged
            ? "border-[rgba(255,128,31,0.45)]"
            : "border-[var(--color-hairline-strong)]",
        selected && "ring-1 ring-[var(--color-ink)]",
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-3.5 py-3">
        <span className="font-mono text-[13px] font-medium text-[var(--color-ink)]">
          {table.name}
        </span>
        {orphan ? (
          <Pill variant="red">orphan</Pill>
        ) : flagged ? (
          <Pill variant="amber">flagged</Pill>
        ) : (
          <Pill variant="neutral">{table.schema}</Pill>
        )}
      </div>

      {/* Columns */}
      <div>
        {table.columns.map((col) => {
          const isFlagged = flaggedSet.has(col.name);
          const isFk = fkSet.has(col.name);
          return (
            <div
              key={col.name}
              className={cn(
                "relative flex items-center gap-2 border-b border-[var(--color-divider-soft)] px-3.5 py-[5px] text-[12px] last:border-b-0",
                isFlagged &&
                  "border-l-2 border-l-[var(--color-accent-orange)] bg-[rgba(255,128,31,0.05)] pl-[12px]",
              )}
            >
              {/* Fixed-width gutter: PK Key / FK arrow / blank */}
              <span className="inline-flex w-3.5 shrink-0 justify-center">
                {col.is_pk ? (
                  <Key
                    size={GLYPH_SIZE}
                    strokeWidth={GLYPH_STROKE}
                    className="text-[var(--color-accent-yellow)]"
                    aria-label="primary key"
                  />
                ) : isFk ? (
                  <span
                    title="foreign key"
                    className="font-mono text-[11px] leading-none text-[var(--color-accent-blue)]"
                  >
                    →
                  </span>
                ) : null}
              </span>

              {/* Glyph cluster (Supabase order): nullability · unique · identity */}
              <span className="flex shrink-0 items-center gap-[3px] text-[var(--color-ash)]">
                <Diamond
                  size={GLYPH_SIZE}
                  strokeWidth={GLYPH_STROKE}
                  fill={col.nullable ? "none" : "currentColor"}
                  aria-label={col.nullable ? "nullable" : "non-nullable"}
                />
                {col.is_unique && !col.is_pk && (
                  <Fingerprint
                    size={GLYPH_SIZE}
                    strokeWidth={GLYPH_STROKE}
                    aria-label="unique"
                  />
                )}
                {col.is_identity && (
                  <Hash
                    size={GLYPH_SIZE}
                    strokeWidth={GLYPH_STROKE}
                    aria-label="identity"
                  />
                )}
              </span>

              <span
                className={cn(
                  "min-w-0 flex-1 truncate font-mono",
                  isFlagged
                    ? "text-[var(--color-accent-orange)]"
                    : col.is_pk
                      ? "text-[var(--color-ink)]"
                      : "text-[var(--color-body)]",
                )}
              >
                {col.name}
              </span>

              <span className="shrink-0 font-mono text-[11px] text-[var(--color-ash)]">
                {col.type}
              </span>

              <Handle
                type="target"
                position={Position.Left}
                id={handleId(col.name, "target")}
                className="!h-2 !w-2 !border-0 !bg-transparent"
                isConnectable={false}
              />
              <Handle
                type="source"
                position={Position.Right}
                id={handleId(col.name, "source")}
                className="!h-2 !w-2 !border-0 !bg-transparent"
                isConnectable={false}
              />
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-hairline)] bg-[var(--color-surface-deep)] px-3.5 py-1.5 font-mono text-[11px] text-[var(--color-ash)]">
        <span>
          {table.columns.length} cols
          {flaggedCount > 0 && (
            <span className="text-[var(--color-accent-orange)]">
              {" "}
              · {flaggedCount} flagged
            </span>
          )}
        </span>
        {table.approx_rows != null && (
          <span>~{formatNumber(table.approx_rows)}</span>
        )}
      </div>
    </div>
  );
}
