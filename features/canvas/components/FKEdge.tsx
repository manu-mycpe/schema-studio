"use client";

import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from "@xyflow/react";
import type { FK } from "@/shared/schema/types";

export type FKEdgeData = {
  fk: FK;
  inferred?: boolean;
};

export function FKEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });
  const { fk, inferred } = (data ?? {}) as FKEdgeData;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        style={{
          stroke: selected
            ? "var(--color-ink)"
            : inferred
              ? "rgba(255,197,61,0.55)"
              : "rgba(255,255,255,0.28)",
          strokeWidth: 1.25,
          strokeDasharray: inferred ? "4 4" : undefined,
        }}
      />
      {selected && fk && (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            }}
            className="pointer-events-none rounded-[6px] border border-[var(--color-hairline-strong)] bg-[var(--color-surface-card)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--color-charcoal)] shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
          >
            {fk.from.table}.{fk.from.column} → {fk.to.table}.{fk.to.column}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
