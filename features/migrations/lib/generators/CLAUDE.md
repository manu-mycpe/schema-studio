# features/migrations/lib/generators/

## Purpose
One file per migration-framework export target. Each exports a single `generate(migration, opts)` function that returns a `FileBundle` (files + commit message + PR body).

## What lives here
- `index.ts` — registry: `{ alembic, flyway, prisma, drizzle, rawSql }`
- `alembic.ts` — Python revision file, `op.execute()` + `op.alter_column` mix, populated `revision`/`down_revision`
- `flyway.ts` — `V<n>__<slug>.sql` raw SQL
- `prisma.ts` — `prisma/migrations/<timestamp>_<slug>/migration.sql` folder layout
- `drizzle.ts` — `<NNNN>_<slug>.sql` + `meta/_journal.json` patch
- `raw-sql.ts` — Universal `.sql` with `-- UP` / `-- DOWN` / `-- VERIFY` sections
- `types.ts` — `FileBundle`, generator opts types

## Common interface
```ts
export type FileBundle = {
  files: { path: string; content: string }[];
  commit_message: string;
  pr_body_md: string;
  pitfalls: string[];   // tool-specific warnings to display
};

export function generate(migration: Migration, opts: AlembicOpts): FileBundle;
```

## What does NOT live here
- ❌ The `Migration` type itself (one level up, in `features/migrations/lib/types.ts`)
- ❌ Sequencing logic — these generators take an already-sequenced migration as input
- ❌ Pitfall *detection* (that's in `pitfalls.ts`) — generators just declare which pitfalls apply to their output

## How to add a new framework
1. Create `<framework>.ts` exporting a `generate` function with the common signature.
2. Register it in `index.ts`.
3. Add `<framework>` as an option in `features/migrations/components/FrameworkPicker.tsx`.
4. Add tool-specific pitfalls to `../pitfalls.ts`.
5. Add a test in `tests/migrations/<framework>.test.ts` with the canonical "Normalize orders to 3NF" migration as input.

## Tier 1 (v1) generators
Raw SQL · Alembic · Prisma · Flyway · Drizzle

## Tier 2 (v2)
Django · Rails · Goose · dbmate · Atlas · Liquibase · TypeORM · Knex

## Key research
See `PLAN.md` §7.2 for the detailed naming conventions, file structures, and pitfalls per tool.

## Dependencies
- Reads from: `../types.ts`, `shared/schema`
- Read by: `features/migrations/components/ExportDrawer.tsx`
