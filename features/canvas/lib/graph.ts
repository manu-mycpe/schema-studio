/**
 * Pure helpers that don't pull in `elkjs`. Safe to import from
 * Server Components and tests.
 */

import type { Schema, Table, FK } from "@/shared/schema/types";

export type RFNode = {
  id: string;
  type: "tableNode";
  position: { x: number; y: number };
  data: {
    table: Table;
    flagged?: boolean;
    orphan?: boolean;
    fkColumns?: string[];
    flaggedColumns?: string[];
  };
  width?: number;
  height?: number;
};

export type RFEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  type: "fkEdge";
  data: {
    fk: FK;
    inferred?: boolean;
    flagged?: boolean;
  };
};

export function tableNodeId(t: Pick<Table, "schema" | "name">): string {
  return `${t.schema}.${t.name}`;
}

/** Sanitize identifiers so they're safe as React Flow handle ids
 * (alphanumeric + underscore only). */
export function handleId(column: string, dir: "source" | "target"): string {
  return `${column.replace(/[^A-Za-z0-9_]/g, "_")}__${dir}`;
}

/** Set of qualified table ids with no FKs in or out. */
export function findOrphanTables(schema: Schema): Set<string> {
  const referenced = new Set<string>();
  for (const fk of schema.foreignKeys) {
    referenced.add(tableNodeId({ schema: fk.from.schema ?? "public", name: fk.from.table }));
    referenced.add(tableNodeId({ schema: fk.to.schema ?? "public", name: fk.to.table }));
  }
  return new Set(
    schema.tables
      .map((t) => tableNodeId(t))
      .filter((id) => !referenced.has(id)),
  );
}
