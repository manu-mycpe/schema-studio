/**
 * Extract a small subgraph from a Schema for the per-finding mini-canvas
 * on the Solutions page. ≤4 tables, sized for a 380×240 SVG.
 */

import type { Schema, Table, FK } from "@/shared/schema/types";

export type MiniGraph = {
  tables: Table[];
  fks: FK[];
  /** Suggested 2D positions per table, scaled to fit width×height. */
  positions: Record<string, { x: number; y: number }>;
};

const MINI_W = 380;
const MINI_H = 240;
const MAX_TABLES = 4;

export function extractSubgraph(
  schema: Schema,
  affected: { tables: string[]; columns?: string[] },
): MiniGraph {
  const wanted = new Set(affected.tables);

  // Include immediate FK neighbors up to MAX_TABLES total.
  const neighbors = new Set<string>();
  for (const fk of schema.foreignKeys) {
    if (wanted.has(fk.from.table) && !wanted.has(fk.to.table)) {
      neighbors.add(fk.to.table);
    }
    if (wanted.has(fk.to.table) && !wanted.has(fk.from.table)) {
      neighbors.add(fk.from.table);
    }
  }
  const ordered = [
    ...wanted,
    ...[...neighbors].slice(0, Math.max(0, MAX_TABLES - wanted.size)),
  ];

  const tables = ordered
    .map((name) => schema.tables.find((t) => t.name === name))
    .filter((t): t is Table => t != null);

  const fks = schema.foreignKeys.filter(
    (fk) => ordered.includes(fk.from.table) && ordered.includes(fk.to.table),
  );

  // Simple grid layout — 2 columns max, vertically centered.
  const positions: Record<string, { x: number; y: number }> = {};
  const cols = tables.length <= 2 ? 1 : 2;
  const rows = Math.ceil(tables.length / cols);
  const xStep = MINI_W / (cols + 1);
  const yStep = MINI_H / (rows + 1);
  tables.forEach((t, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    positions[t.name] = {
      x: xStep * (col + 1),
      y: yStep * (row + 1),
    };
  });

  return { tables, fks, positions };
}
