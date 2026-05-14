"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { Schema, Table } from "@/shared/schema/types";
import { extractSubgraph } from "@/features/canvas/lib/mini-extract";
import { cn } from "@/lib/cn";

/**
 * HTML/CSS mini schema visualisation per finding. 380 × 240, radial-dot
 * background, FK edges drawn as an SVG overlay with arrow markers.
 *
 * Two-stage render:
 *   1) On mount, render only the dotted placeholder shell. Cheap — no
 *      `extractSubgraph` call, no SVG markup.
 *   2) When the shell first enters the viewport (or 600px before), render
 *      the real subgraph. Memoized so it never recomputes after that.
 *
 * Without this, mounting 150+ cards at once triggers 150 × extractSubgraph
 * calls and 150 SVG trees inside one synchronous render — the dominant
 * cause of "black screen, then hang" on big schemas.
 */
function MiniCanvasInner({
  schema,
  affectedTables,
  affectedColumns,
  tag,
}: {
  schema: Schema;
  affectedTables: string[];
  affectedColumns: string[];
  tag?: string;
}) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = shellRef.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      // Old browsers — just render eagerly.
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            obs.disconnect();
            break;
          }
        }
      },
      { rootMargin: "600px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  const subgraph = useMemo(
    () =>
      visible
        ? extractSubgraph(schema, {
            tables: affectedTables,
            columns: affectedColumns,
          })
        : null,
    [visible, schema, affectedTables, affectedColumns],
  );
  const flaggedSet = useMemo(() => new Set(affectedColumns), [affectedColumns]);
  const primarySet = useMemo(() => new Set(affectedTables), [affectedTables]);

  const W = 380;
  const H = 240;
  const TABLE_W = 132;
  const ROW_H = 18;

  return (
    <div
      ref={shellRef}
      className="relative h-[240px] w-full overflow-hidden rounded-[10px] border border-[var(--color-hairline)] bg-[var(--color-surface-deep)]"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)",
        backgroundSize: "16px 16px",
      }}
    >
      {visible && subgraph && (
        <>
      {/* Edges */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <marker
            id="mini-arrow-blue"
            viewBox="0 0 6 6"
            refX="5"
            refY="3"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M0 0 L6 3 L0 6 z" fill="rgba(59,158,255,0.55)" />
          </marker>
          <marker
            id="mini-arrow-orange"
            viewBox="0 0 6 6"
            refX="5"
            refY="3"
            markerWidth="5"
            markerHeight="5"
            orient="auto"
          >
            <path d="M0 0 L6 3 L0 6 z" fill="rgba(255,128,31,0.65)" />
          </marker>
        </defs>
        {subgraph.fks.map((fk, i) => {
          const from = subgraph.positions[fk.from.table];
          const to = subgraph.positions[fk.to.table];
          if (!from || !to) return null;
          const flagged = flaggedSet.has(`${fk.from.table}.${fk.from.column}`);
          const cx = (from.x + to.x) / 2;
          const path = `M ${from.x} ${from.y} C ${cx} ${from.y}, ${cx} ${to.y}, ${to.x} ${to.y}`;
          return (
            <path
              key={`fk-${i}`}
              d={path}
              stroke={flagged ? "rgba(255,128,31,0.65)" : "rgba(59,158,255,0.4)"}
              strokeWidth={1.25}
              fill="none"
              strokeDasharray={flagged ? "4 3" : undefined}
              markerEnd={flagged ? "url(#mini-arrow-orange)" : "url(#mini-arrow-blue)"}
            />
          );
        })}
      </svg>

      {/* Tables */}
      {subgraph.tables.map((t) => {
        const pos = subgraph.positions[t.name];
        if (!pos) return null;
        const isPrimary = primarySet.has(t.name);
        const flaggedCols = t.columns.filter((c) =>
          flaggedSet.has(`${t.name}.${c.name}`),
        );
        const visibleCols = pickVisibleCols(t, flaggedCols.length);
        const height = 24 + visibleCols.length * ROW_H + 4;
        return (
          <div
            key={t.name}
            className={cn(
              "absolute rounded-[8px] border bg-[var(--color-surface-card)] font-mono text-[10.5px] leading-none",
              isPrimary
                ? "border-[rgba(255,128,31,0.55)]"
                : "border-[var(--color-hairline-strong)]",
            )}
            style={{
              width: TABLE_W,
              left: pos.x - TABLE_W / 2,
              top: pos.y - height / 2,
              height,
            }}
          >
            <div className="border-b border-[var(--color-hairline)] px-2 py-1.5 text-[var(--color-ink)]">
              {t.name}
            </div>
            <div className="py-1">
              {visibleCols.map((c) => {
                const isFlagged = flaggedSet.has(`${t.name}.${c.name}`);
                return (
                  <div
                    key={c.name}
                    className={cn(
                      "flex items-center gap-1 px-2 py-[2px]",
                      isFlagged && "text-[var(--color-accent-orange)]",
                    )}
                  >
                    <span className="w-2 shrink-0 text-[9px]">
                      {c.is_pk ? (
                        <span className="text-[var(--color-accent-yellow)]">
                          ◆
                        </span>
                      ) : isFlagged ? (
                        <span className="text-[var(--color-accent-orange)]">
                          ⚠
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "truncate",
                        !isFlagged && "text-[var(--color-charcoal)]",
                      )}
                    >
                      {c.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
        </>
      )}

      {/* Corner tag */}
      {tag && (
        <span className="absolute bottom-2 right-2 rounded-full border border-[rgba(255,128,31,0.35)] bg-[rgba(255,128,31,0.08)] px-2 py-0.5 font-mono text-[10px] text-[var(--color-accent-orange)]">
          {tag}
        </span>
      )}
    </div>
  );
}

export const MiniCanvas = memo(MiniCanvasInner);

function pickVisibleCols(t: Table, flaggedCount: number) {
  // Show flagged columns + PK first, cap at 5 rows.
  const flagged = t.columns.filter((c) => c.is_pk).slice(0, 1);
  const others = t.columns.filter((c) => !c.is_pk);
  const all = [...flagged, ...others];
  return all.slice(0, Math.max(3, Math.min(5, flaggedCount + 2)));
}
