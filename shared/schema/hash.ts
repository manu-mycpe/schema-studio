import { createHash } from "node:crypto";
import type { Schema } from "./types";

/**
 * Content-addressed hash of a Schema.
 * Canonicalize by sorting tables/columns/FKs/indexes before hashing, so
 * semantically-identical schemas dedupe to the same snapshot row.
 */
export function hashSchema(schema: Schema): string {
  const canonical = canonicalize(schema);
  return createHash("sha256").update(canonical).digest("hex");
}

function canonicalize(schema: Schema): string {
  const sorted = {
    tables: [...schema.tables]
      .sort((a, b) => `${a.schema}.${a.name}`.localeCompare(`${b.schema}.${b.name}`))
      .map((t) => ({
        schema: t.schema,
        name: t.name,
        columns: [...t.columns]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((c) => ({
            name: c.name,
            type: c.type,
            nullable: c.nullable,
            default: c.default ?? null,
            is_pk: c.is_pk,
            is_generated: c.is_generated ?? false,
          })),
      })),
    foreignKeys: [...schema.foreignKeys]
      .map((fk) => ({
        from: `${fk.from.schema ?? "public"}.${fk.from.table}.${fk.from.column}`,
        to: `${fk.to.schema ?? "public"}.${fk.to.table}.${fk.to.column}`,
        on_delete: fk.on_delete ?? "NO ACTION",
        on_update: fk.on_update ?? "NO ACTION",
      }))
      .sort((a, b) => `${a.from}>${a.to}`.localeCompare(`${b.from}>${b.to}`)),
    indexes: [...schema.indexes]
      .map((i) => ({
        table: i.table,
        columns: [...i.columns].sort(),
        unique: i.unique,
        primary: i.primary,
        method: i.method ?? "btree",
        partial_where: i.partial_where
          ? i.partial_where.trim().replace(/\s+/g, " ")
          : null,
      }))
      .sort((a, b) =>
        `${a.table}.${a.columns.join(",")}`.localeCompare(
          `${b.table}.${b.columns.join(",")}`,
        ),
      ),
    constraints: [...schema.constraints]
      .map((c) => ({
        table: c.table,
        kind: c.kind,
        columns: [...c.columns].sort(),
        expression: c.expression
          ? c.expression.trim().replace(/\s+/g, " ")
          : null,
      }))
      .sort((a, b) =>
        `${a.table}.${a.kind}.${a.columns.join(",")}`.localeCompare(
          `${b.table}.${b.kind}.${b.columns.join(",")}`,
        ),
      ),
  };
  return JSON.stringify(sorted);
}
