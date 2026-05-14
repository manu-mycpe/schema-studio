/**
 * Internal Schema model — the single shape every analyzer reads from.
 * Built once during Phase 1 (Ingest). Stable per snapshot.
 */

export type Schema = {
  tables: Table[];
  foreignKeys: FK[];
  indexes: Index[];
  constraints: Constraint[];
  meta: SchemaMeta;
};

export type SchemaMeta = {
  pg_version: string;
  captured_at: string; // ISO 8601
  hash: string; // sha-256 of canonical JSON
  source: "ddl-paste" | "pg-dump" | "json-query";
};

export type Table = {
  schema: string; // 'public' | 'auth' | …
  name: string;
  columns: Column[];
  approx_rows?: number; // from pg_class.reltuples
  comment?: string;
};

export type Column = {
  name: string;
  type: string; // 'varchar(255)', 'uuid', …
  nullable: boolean;
  default?: string;
  is_pk: boolean;
  is_unique?: boolean; // single-column UNIQUE constraint or unique index
  is_identity?: boolean; // GENERATED { ALWAYS | BY DEFAULT } AS IDENTITY
  is_generated?: boolean;
  comment?: string;
};

export type FK = {
  name?: string;
  from: ColumnRef;
  to: ColumnRef;
  on_delete?: ReferentialAction;
  on_update?: ReferentialAction;
};

export type ColumnRef = {
  schema?: string;
  table: string;
  column: string;
};

export type ReferentialAction =
  | "CASCADE"
  | "RESTRICT"
  | "SET NULL"
  | "SET DEFAULT"
  | "NO ACTION";

export type Index = {
  name: string;
  table: string;
  columns: string[];
  unique: boolean;
  primary: boolean;
  method?: "btree" | "hash" | "gin" | "gist" | "spgist" | "brin";
  partial_where?: string;
};

export type Constraint = {
  name: string;
  table: string;
  kind: "primary" | "unique" | "check" | "exclude" | "not-null";
  columns: string[];
  expression?: string; // for CHECK / EXCLUDE
};

/** Helper: fully-qualified table name */
export function tableId(t: Pick<Table, "schema" | "name">): string {
  return t.schema === "public" ? t.name : `${t.schema}.${t.name}`;
}
