/**
 * Path C — the "killer ingest path".
 *
 * The user runs this SQL block in psql / pgAdmin / DataGrip against their
 * Postgres, then pastes the resulting JSON into our UploadDialog. The query
 * introspects `information_schema` + `pg_catalog` and emits a structured
 * payload that bypasses parsing entirely.
 *
 * Zero credentials. Zero row data. Schema metadata only.
 */

import { z } from "zod";
import type {
  Schema,
  Table,
  Column,
  FK,
  Index,
  Constraint,
  ReferentialAction,
} from "@/shared/schema/types";

/**
 * The SQL block we ask the user to run. Copy this into a textarea on the
 * UploadDialog with a "Copy" button. Keep readable — users will inspect it
 * before running it.
 */
export const INTROSPECTION_SQL = String.raw`-- Schema Studio · safe introspection query
-- Reads ONLY schema metadata. No row data. No write statements.
-- Run as a read-only user if you have one.
WITH
  target_schemas AS (
    SELECT n.nspname AS schema_name
    FROM pg_namespace n
    WHERE n.nspname NOT IN ('pg_catalog','information_schema')
      AND LEFT(n.nspname, 3) <> 'pg_'
  ),
  tbls AS (
    SELECT
      c.oid                        AS table_oid,
      n.nspname                    AS schema_name,
      c.relname                    AS table_name,
      c.reltuples::bigint          AS approx_rows,
      obj_description(c.oid)       AS comment
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r'
      AND n.nspname IN (SELECT schema_name FROM target_schemas)
  ),
  cols AS (
    SELECT
      t.schema_name,
      t.table_name,
      a.attname                                  AS column_name,
      format_type(a.atttypid, a.atttypmod)       AS data_type,
      NOT a.attnotnull                           AS nullable,
      pg_get_expr(d.adbin, d.adrelid)            AS column_default,
      a.attnum                                   AS position,
      a.attidentity IN ('a','d')                 AS is_identity,
      a.attgenerated = 's'                       AS is_generated,
      col_description(a.attrelid, a.attnum)      AS comment
    FROM pg_attribute a
    JOIN tbls t ON t.table_oid = a.attrelid
    LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE a.attnum > 0 AND NOT a.attisdropped
  ),
  pks AS (
    SELECT
      n.nspname  AS schema_name,
      c.relname  AS table_name,
      a.attname  AS column_name,
      k.ord      AS ord
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord) ON true
    JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
    WHERE con.contype = 'p'
  ),
  fks AS (
    SELECT
      con.conname                                AS name,
      sn.nspname                                 AS schema_name,
      sc.relname                                 AS table_name,
      sa.attname                                 AS column_name,
      tn.nspname                                 AS ref_schema_name,
      tc.relname                                 AS ref_table_name,
      ta.attname                                 AS ref_column_name,
      sk.ord                                     AS ord,
      con.confdeltype                            AS on_delete_code,
      con.confupdtype                            AS on_update_code
    FROM pg_constraint con
    JOIN pg_class sc ON sc.oid = con.conrelid
    JOIN pg_namespace sn ON sn.oid = sc.relnamespace
    JOIN pg_class tc ON tc.oid = con.confrelid
    JOIN pg_namespace tn ON tn.oid = tc.relnamespace
    JOIN unnest(con.conkey)   WITH ORDINALITY AS sk(attnum, ord) ON true
    JOIN unnest(con.confkey)  WITH ORDINALITY AS tk(attnum, ord) ON sk.ord = tk.ord
    JOIN pg_attribute sa ON sa.attrelid = con.conrelid  AND sa.attnum = sk.attnum
    JOIN pg_attribute ta ON ta.attrelid = con.confrelid AND ta.attnum = tk.attnum
    WHERE con.contype = 'f'
  ),
  ixs AS (
    SELECT
      i.indexrelid                               AS index_oid,
      ic.relname                                 AS index_name,
      n.nspname                                  AS schema_name,
      t.relname                                  AS table_name,
      i.indisunique                              AS is_unique,
      i.indisprimary                             AS is_primary,
      am.amname                                  AS method,
      pg_get_expr(i.indpred, i.indrelid)         AS partial_where,
      ARRAY(
        SELECT a.attname
        FROM unnest(i.indkey) WITH ORDINALITY AS k(attnum, ord)
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
        ORDER BY k.ord
      )                                          AS columns
    FROM pg_index i
    JOIN pg_class ic ON ic.oid = i.indexrelid
    JOIN pg_class t  ON t.oid  = i.indrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_am am ON am.oid = ic.relam
    WHERE n.nspname IN (SELECT schema_name FROM target_schemas)
  ),
  checks AS (
    SELECT
      con.conname                                AS name,
      n.nspname                                  AS schema_name,
      c.relname                                  AS table_name,
      pg_get_constraintdef(con.oid, true)        AS expression
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE con.contype = 'c'
  )
SELECT json_build_object(
  'pg_version', current_setting('server_version'),
  'tables',     COALESCE((SELECT json_agg(row_to_json(t)) FROM tbls   t), '[]'::json),
  'columns',    COALESCE((SELECT json_agg(row_to_json(c)) FROM cols   c), '[]'::json),
  'primary_keys', COALESCE((SELECT json_agg(row_to_json(p)) FROM pks  p), '[]'::json),
  'foreign_keys', COALESCE((SELECT json_agg(row_to_json(f)) FROM fks  f), '[]'::json),
  'indexes',    COALESCE((SELECT json_agg(row_to_json(i)) FROM ixs    i), '[]'::json),
  'checks',     COALESCE((SELECT json_agg(row_to_json(k)) FROM checks k), '[]'::json)
) AS schema_studio_payload;`;

/* ────────────────────────────────────────────────────────────────
 * Zod schemas — the shape we expect back from the user's psql run.
 * ────────────────────────────────────────────────────────────── */

const TableRow = z.object({
  schema_name: z.string(),
  table_name: z.string(),
  approx_rows: z.union([z.number(), z.string()]).optional().nullable(),
  comment: z.string().nullable().optional(),
});

const ColumnRow = z.object({
  schema_name: z.string(),
  table_name: z.string(),
  column_name: z.string(),
  data_type: z.string(),
  nullable: z.boolean(),
  column_default: z.string().nullable().optional(),
  position: z.number(),
  is_identity: z.boolean().optional().nullable(),
  is_generated: z.boolean().optional().nullable(),
  comment: z.string().nullable().optional(),
});

const PkRow = z.object({
  schema_name: z.string(),
  table_name: z.string(),
  column_name: z.string(),
  ord: z.number().optional(),
});

const FkRow = z.object({
  name: z.string(),
  schema_name: z.string(),
  table_name: z.string(),
  column_name: z.string(),
  ref_schema_name: z.string(),
  ref_table_name: z.string(),
  ref_column_name: z.string(),
  ord: z.number().optional(),
  on_delete_code: z.string(),
  on_update_code: z.string(),
});

const IndexRow = z.object({
  index_name: z.string(),
  schema_name: z.string(),
  table_name: z.string(),
  is_unique: z.boolean(),
  is_primary: z.boolean(),
  method: z.string(),
  partial_where: z.string().nullable().optional(),
  columns: z.array(z.string()),
});

const CheckRow = z.object({
  name: z.string(),
  schema_name: z.string(),
  table_name: z.string(),
  expression: z.string(),
});

export const IntrospectionPayload = z.object({
  pg_version: z.string(),
  tables: z.array(TableRow),
  columns: z.array(ColumnRow),
  primary_keys: z.array(PkRow).default([]),
  foreign_keys: z.array(FkRow).default([]),
  indexes: z.array(IndexRow).default([]),
  checks: z.array(CheckRow).default([]),
});

export type IntrospectionPayload = z.infer<typeof IntrospectionPayload>;

/* ────────────────────────────────────────────────────────────────
 * Mappers — raw payload → internal Schema
 * ────────────────────────────────────────────────────────────── */

const REF_ACTION: Record<string, ReferentialAction> = {
  a: "NO ACTION",
  r: "RESTRICT",
  c: "CASCADE",
  n: "SET NULL",
  d: "SET DEFAULT",
};

export function parseJsonQuery(raw: unknown): Schema {
  // Accept either the raw payload or the wrapping { schema_studio_payload }
  const candidate =
    typeof raw === "object" && raw !== null && "schema_studio_payload" in raw
      ? (raw as { schema_studio_payload: unknown }).schema_studio_payload
      : raw;

  const payload = IntrospectionPayload.parse(candidate);
  return buildSchema(payload);
}

export function buildSchema(p: IntrospectionPayload): Schema {
  // Sort PKs and FKs by ord so composite keys keep declaration order.
  const sortedPks = [...p.primary_keys].sort(
    (a, b) => (a.ord ?? 0) - (b.ord ?? 0),
  );
  const sortedFks = [...p.foreign_keys].sort(
    (a, b) => (a.ord ?? 0) - (b.ord ?? 0),
  );
  const pkSet = new Set(sortedPks.map(keyOf));
  const tableMap = new Map<string, Table>();

  for (const t of p.tables) {
    tableMap.set(`${t.schema_name}.${t.table_name}`, {
      schema: t.schema_name,
      name: t.table_name,
      columns: [],
      approx_rows: t.approx_rows == null ? undefined : Number(t.approx_rows),
      comment: t.comment ?? undefined,
    });
  }

  // Sort columns by position before pushing
  const colsByTable = new Map<string, typeof p.columns>();
  for (const c of p.columns) {
    const k = `${c.schema_name}.${c.table_name}`;
    const arr = colsByTable.get(k) ?? [];
    arr.push(c);
    colsByTable.set(k, arr);
  }
  for (const [k, arr] of colsByTable) {
    arr.sort((a, b) => a.position - b.position);
    const tbl = tableMap.get(k);
    if (!tbl) continue;
    tbl.columns = arr.map<Column>((c) => ({
      name: c.column_name,
      type: c.data_type,
      nullable: c.nullable,
      default: c.column_default ?? undefined,
      is_pk: pkSet.has(`${c.schema_name}.${c.table_name}.${c.column_name}`),
      is_identity: c.is_identity ?? undefined,
      is_generated: c.is_generated ?? undefined,
      comment: c.comment ?? undefined,
    }));
  }

  // Lift single-column unique indexes onto Column.is_unique.
  for (const ix of p.indexes) {
    if (!ix.is_unique || ix.is_primary || ix.columns.length !== 1) continue;
    const tbl = tableMap.get(`${ix.schema_name}.${ix.table_name}`);
    if (!tbl) continue;
    const col = tbl.columns.find((c) => c.name === ix.columns[0]);
    if (col) col.is_unique = true;
  }

  const foreignKeys: FK[] = sortedFks.map((fk) => ({
    name: fk.name,
    from: {
      schema: fk.schema_name,
      table: fk.table_name,
      column: fk.column_name,
    },
    to: {
      schema: fk.ref_schema_name,
      table: fk.ref_table_name,
      column: fk.ref_column_name,
    },
    on_delete: REF_ACTION[fk.on_delete_code] ?? "NO ACTION",
    on_update: REF_ACTION[fk.on_update_code] ?? "NO ACTION",
  }));

  const indexes: Index[] = p.indexes.map((ix) => ({
    name: ix.index_name,
    table: ix.table_name,
    columns: ix.columns,
    unique: ix.is_unique,
    primary: ix.is_primary,
    method: ix.method as Index["method"],
    partial_where: ix.partial_where ?? undefined,
  }));

  const pkByTable = new Map<string, string[]>();
  for (const pk of sortedPks) {
    const key = `${pk.schema_name}.${pk.table_name}`;
    const list = pkByTable.get(key) ?? [];
    list.push(pk.column_name);
    pkByTable.set(key, list);
  }

  const pkConstraints: Constraint[] = [...pkByTable.entries()].map(
    ([key, cols]) => {
      const tableName = key.split(".")[1];
      return {
        name: `${tableName}_pkey`,
        table: tableName,
        kind: "primary" as const,
        columns: cols,
      };
    },
  );

  const checkConstraints: Constraint[] = p.checks.map((c) => ({
    name: c.name,
    table: c.table_name,
    kind: "check" as const,
    columns: [],
    expression: c.expression,
  }));

  const constraints: Constraint[] = [...pkConstraints, ...checkConstraints];

  return {
    tables: [...tableMap.values()],
    foreignKeys,
    indexes,
    constraints,
    meta: {
      pg_version: p.pg_version,
      captured_at: new Date().toISOString(),
      hash: "", // filled in by snapshot.ts
      source: "json-query",
    },
  };
}

function keyOf(pk: { schema_name: string; table_name: string; column_name: string }) {
  return `${pk.schema_name}.${pk.table_name}.${pk.column_name}`;
}
