# shared/schema/

## Purpose
The internal `Schema` model — the single canonical representation of a user's Postgres schema. Every feature reads from this shape.

## What lives here
- `types.ts` — `Schema`, `Table`, `Column`, `ForeignKey`, `Index`, `Constraint`. The whole shape.
- `hash.ts` — `hashSchema(schema): string` — content-hash a schema for dedup + change detection. Uses canonical JSON ordering so trivially equivalent schemas hash the same.
- `snapshot.ts` — Save/load Schema to/from Neon (`snapshots` table). Each save creates an immutable snapshot row with the hash as part of the key.
- `diff.ts` — `diffSchemas(a, b): SchemaDiff` — used for the before/after view on Migrations page and for "what changed since last snapshot."

## What does NOT live here
- ❌ Parsing — that's `features/ingest/lib/parser.ts`
- ❌ Visualization — that's `features/canvas/lib/`
- ❌ Migration generation — that's `features/migrations/lib/generators/`

## The shape
```ts
export type Schema = {
  tables: Table[];
  foreignKeys: FK[];
  indexes: Index[];
  constraints: Constraint[];
  meta: { pg_version: string; captured_at: string; hash: string };
};

export type Table = {
  schema: string;
  name: string;
  columns: Column[];
  approx_rows?: number;
};

export type Column = {
  name: string;
  type: string;
  nullable: boolean;
  default?: string;
  is_pk: boolean;
  is_generated?: boolean;
};
```

See `types.ts` for the full type tree.

## Change policy
Adding fields is safe. Removing or renaming fields requires touching every feature. Coordinate via an ADR in `docs/adr/`.

## Dependencies
- Reads from: nothing
- Read by: every feature
