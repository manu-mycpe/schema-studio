"use client";

/**
 * elkjs wrapper. Schema → React Flow nodes + edges with auto-layout.
 *
 * We use ELK's `layered` algorithm (hierarchical, left-to-right) which is
 * the right call for ERDs: it minimizes edge crossings and keeps FK
 * direction visually consistent.
 *
 * NOTE: `elkjs/lib/elk.bundled.js` references `Worker` and `Blob` at import
 * time, so this module is client-only. Pure helpers that don't touch elk
 * live in `./graph.ts`.
 */

import ELK from "elkjs/lib/elk.bundled.js";
import type { Schema, Table } from "@/shared/schema/types";
import { handleId, tableNodeId, type RFNode, type RFEdge } from "./graph";

export type { RFNode, RFEdge };

const elk = new ELK();

const NODE_WIDTH = 248;
const NODE_HEADER_HEIGHT = 41;
const ROW_HEIGHT = 24;
const NODE_FOOTER_HEIGHT = 28;

function estimateNodeHeight(t: Table): number {
  return NODE_HEADER_HEIGHT + t.columns.length * ROW_HEIGHT + NODE_FOOTER_HEIGHT;
}

/** Build a React Flow graph from a Schema, with elkjs-computed positions. */
export async function buildGraph(
  schema: Schema,
  options: {
    flaggedTables?: Set<string>;
    orphanTables?: Set<string>;
    /** Set of `${schema}.${table}.${column}` keys. */
    flaggedColumns?: Set<string>;
    savedPositions?: Record<string, { x: number; y: number }>;
  } = {},
): Promise<{ nodes: RFNode[]; edges: RFEdge[] }> {
  const flagged = options.flaggedTables ?? new Set();
  const orphan = options.orphanTables ?? new Set();
  const flaggedCols = options.flaggedColumns ?? new Set();

  // Build a per-table set of FK source columns so TableNode can draw the
  // → arrow icon.
  const fkSourceCols = new Map<string, Set<string>>();
  for (const fk of schema.foreignKeys) {
    const k = `${fk.from.schema ?? "public"}.${fk.from.table}`;
    const set = fkSourceCols.get(k) ?? new Set<string>();
    set.add(fk.from.column);
    fkSourceCols.set(k, set);
  }

  const nodes: RFNode[] = schema.tables.map((t) => {
    const id = tableNodeId(t);
    const fkSet = fkSourceCols.get(id) ?? new Set();
    return {
      id,
      type: "tableNode",
      position: options.savedPositions?.[id] ?? { x: 0, y: 0 },
      data: {
        table: t,
        flagged: flagged.has(id),
        orphan: orphan.has(id),
        fkColumns: [...fkSet],
        flaggedColumns: t.columns
          .filter((c) => flaggedCols.has(`${id}.${c.name}`))
          .map((c) => c.name),
      },
      width: NODE_WIDTH,
      height: estimateNodeHeight(t),
    };
  });

  const edges: RFEdge[] = schema.foreignKeys.map((fk, i) => ({
    id: `fk-${i}-${fk.from.table}.${fk.from.column}->${fk.to.table}.${fk.to.column}`,
    source: tableNodeId({ schema: fk.from.schema ?? "public", name: fk.from.table }),
    target: tableNodeId({ schema: fk.to.schema ?? "public", name: fk.to.table }),
    sourceHandle: handleId(fk.from.column, "source"),
    targetHandle: handleId(fk.to.column, "target"),
    type: "fkEdge",
    data: {
      fk,
      flagged: flaggedCols.has(
        `${fk.from.schema ?? "public"}.${fk.from.table}.${fk.from.column}`,
      ),
    },
  }));

  if (options.savedPositions) return { nodes, edges };

  const elkGraph = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "RIGHT",
      "elk.layered.spacing.nodeNodeBetweenLayers": "96",
      "elk.spacing.nodeNode": "48",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      "elk.edgeRouting": "ORTHOGONAL",
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: n.width ?? NODE_WIDTH,
      height: n.height ?? 120,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  };

  const laidOut = await elk.layout(elkGraph);
  const positionsById = new Map<string, { x: number; y: number }>();
  for (const child of laidOut.children ?? []) {
    positionsById.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
  }

  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: positionsById.get(n.id) ?? { x: 0, y: 0 },
    })),
    edges,
  };
}
