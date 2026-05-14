/**
 * Heuristic functional-dependency inference for schema-only mode.
 *
 * We don't have row data — true FD discovery is impossible. Instead we
 * infer *probable* FDs from naming patterns, FK constraints, and table
 * shape. The output is a list of `InferredFD` records with a 0..1
 * confidence so downstream checkers can pick high-signal hits and the
 * UI can label them honestly.
 */

import type { Schema, Table } from "@/shared/schema/types";

const realCols = (t: Table) => t.columns.filter((c) => !c.is_generated);

export type InferredFD = {
  table: string;
  /** The determinant columns — these "determine" the dependents. */
  determinant: string[];
  /** Columns whose values are determined by the determinant. */
  dependents: string[];
  /** 0..1 — how confident we are. */
  confidence: number;
  reason:
    | "fk-named-cluster"
    | "prefix-cluster"
    | "duplicate-column"
    | "composite-pk-partial";
};

/**
 * Find FK columns and the cluster of columns named with the same prefix
 * that travel with them. Example: in `orders`, FK `user_id` plus columns
 * `customer_email`, `customer_name`, `customer_phone` — those probably
 * depend on user_id, not orders.id. (3NF violation.)
 */
export function inferFkNamedClusters(schema: Schema): InferredFD[] {
  const out: InferredFD[] = [];

  for (const t of schema.tables) {
    const fkInThisTable = schema.foreignKeys.filter(
      (fk) => fk.from.table === t.name,
    );

    for (const fk of fkInThisTable) {
      // The FK column is the determinant candidate.
      const fkCol = fk.from.column;
      const stem = inferStem(fkCol, fk.to.table);
      if (!stem) continue;

      // Find columns prefixed with the same stem (e.g., customer_email, customer_name).
      const cluster = realCols(t)
        .filter((c) => c.name !== fkCol && c.name.startsWith(`${stem}_`))
        .map((c) => c.name);

      if (cluster.length < 2) continue;

      out.push({
        table: t.name,
        determinant: [fkCol],
        dependents: cluster,
        confidence: cluster.length >= 4 ? 0.95 : 0.9,
        reason: "fk-named-cluster",
      });
    }
  }

  return out;
}

function inferStem(fkColumn: string, refTableName: string): string | null {
  // `user_id` → stem `user`; `customer_id` → `customer`
  const m = fkColumn.match(/^(.+)_id$/);
  if (m) return m[1];
  // Fall back to the target table's singular form.
  if (refTableName.endsWith("s")) return refTableName.slice(0, -1);
  return refTableName;
}

/**
 * Detect prefix clusters in a table that has NO declared FK but COULD
 * have one. E.g., `orders.product_name`, `orders.product_sku` — these
 * cluster on `product_*` even though no `product_id` column exists yet.
 *
 * Lower confidence — could be intentional denormalization.
 */
export function inferPrefixClusters(schema: Schema): InferredFD[] {
  const out: InferredFD[] = [];

  for (const t of schema.tables) {
    const groups = new Map<string, string[]>();
    for (const c of realCols(t)) {
      const m = c.name.match(/^([a-z][a-z0-9]*)_[a-z]/);
      if (!m) continue;
      // Skip if this prefix matches a real FK column name (handled by
      // inferFkNamedClusters with higher confidence).
      const list = groups.get(m[1]) ?? [];
      list.push(c.name);
      groups.set(m[1], list);
    }

    for (const [prefix, cols] of groups) {
      if (cols.length < 2) continue;
      // If a FK column on this table already covers this prefix, skip.
      const fkCol = `${prefix}_id`;
      if (schema.foreignKeys.some((fk) => fk.from.table === t.name && fk.from.column === fkCol)) {
        continue;
      }
      // Skip when the prefix is the table's own singular form
      // (e.g., orders.order_total — those belong on orders).
      if (t.name === `${prefix}s` || t.name === prefix) continue;

      out.push({
        table: t.name,
        determinant: [`(implied ${fkCol})`],
        dependents: cols,
        confidence: 0.55,
        reason: "prefix-cluster",
      });
    }
  }
  return out;
}

/** Composite-PK partial-dependency heuristic: any non-PK column matching
 * one side's prefix is a 2NF candidate. */
export function inferCompositePkPartials(schema: Schema): InferredFD[] {
  const out: InferredFD[] = [];

  for (const t of schema.tables) {
    const pkCols = t.columns.filter((c) => c.is_pk).map((c) => c.name);
    if (pkCols.length < 2) continue;

    const nonPk = realCols(t).filter((c) => !c.is_pk).map((c) => c.name);

    for (const pkCol of pkCols) {
      // Only meaningful when the PK column has an _id suffix; otherwise
      // the "stem" would be the bare column name and the clustering is
      // meaningless.
      if (!/_id$/.test(pkCol)) continue;
      const stem = pkCol.replace(/_id$/, "");
      const cluster = nonPk.filter((n) => n.startsWith(`${stem}_`));
      if (cluster.length < 1) continue;
      out.push({
        table: t.name,
        determinant: [pkCol],
        dependents: cluster,
        confidence: 0.8,
        reason: "composite-pk-partial",
      });
    }
  }

  return out;
}

/** Run every heuristic. */
export function inferAll(schema: Schema): InferredFD[] {
  return [
    ...inferFkNamedClusters(schema),
    ...inferPrefixClusters(schema),
    ...inferCompositePkPartials(schema),
  ];
}
